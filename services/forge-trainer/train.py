"""Run explicitly on a user-owned/authorized CUDA machine. No cloud provisioning."""
import argparse
import json
import pathlib
import re


def validate(job):
    if job.get("schema") != 1:
        raise ValueError("Unsupported schema")
    if not re.fullmatch(r"[\w.-]+/[\w.-]+", job.get("checkpoint", "")):
        raise ValueError("Invalid checkpoint")
    if not re.fullmatch(r"[a-fA-F0-9]{40}", job.get("revision", "")):
        raise ValueError("Pin an exact checkpoint commit")
    if len(job["train"]) < 2 or not job["evaluation"]:
        raise ValueError("Training and held-out evaluation required")
    seen = set()
    for split in ("train", "evaluation"):
        for row in job[split]:
            key = row["prompt"].strip().casefold()
            if not key or not row["answer"].strip() or key in seen:
                raise ValueError("Empty or duplicate prompt")
            if max(len(row["prompt"]), len(row["answer"])) > 8000:
                raise ValueError("Example exceeds size limit")
            seen.add(key)
    return job


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("job", type=pathlib.Path)
    parser.add_argument("--output", type=pathlib.Path, required=True)
    parser.add_argument("--approved", action="store_true",
                        help="Confirm data rights, checkpoint license and GPU cost")
    parser.add_argument("--max-steps", type=int, default=50)
    parser.add_argument("--max-length", type=int, default=1024)
    parser.add_argument("--validate-only", action="store_true")
    args = parser.parse_args()
    job = validate(json.loads(args.job.read_text(encoding="utf8")))
    if args.validate_only:
        print("Job validated; no model downloaded or trained.")
        return
    if not args.approved or not 1 <= args.max_steps <= 5000 or not 128 <= args.max_length <= 4096:
        parser.error("Explicit approval and bounded training settings are required")
    if args.output.exists():
        parser.error("Choose a new output directory")
    import torch
    from datasets import Dataset
    from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig, TrainingArguments, Trainer, DataCollatorForSeq2Seq
    from peft import LoraConfig, get_peft_model, prepare_model_for_kbit_training
    if not torch.cuda.is_available():
        raise RuntimeError("A compatible CUDA GPU is required")
    args.output.mkdir(parents=True)
    source = job["checkpoint"]
    revision = job["revision"]
    bf16 = torch.cuda.is_bf16_supported()
    tokenizer = AutoTokenizer.from_pretrained(source, revision=revision, trust_remote_code=False)
    if not tokenizer.chat_template:
        raise RuntimeError("A supported instruction-tuned chat template is required")
    if tokenizer.pad_token_id is None:
        tokenizer.pad_token = tokenizer.eos_token
    quant = BitsAndBytesConfig(load_in_4bit=True, bnb_4bit_quant_type="nf4",
                              bnb_4bit_use_double_quant=True,
                              bnb_4bit_compute_dtype=torch.bfloat16 if bf16 else torch.float16)
    model = AutoModelForCausalLM.from_pretrained(source, revision=revision,
             quantization_config=quant, device_map={"": 0}, trust_remote_code=False)
    model.config.use_cache = False
    model = prepare_model_for_kbit_training(model)
    model = get_peft_model(model, LoraConfig(r=16, lora_alpha=32,
         lora_dropout=0.05, target_modules="all-linear", task_type="CAUSAL_LM"))

    def encode(row):
        user = [{"role": "user", "content": row["prompt"]}]
        prefix = tokenizer.apply_chat_template(user, tokenize=True, add_generation_prompt=True)
        full = tokenizer.apply_chat_template(user + [{"role":"assistant","content":row["answer"]}], tokenize=True)
        if not isinstance(full, list) or full[:len(prefix)] != prefix or len(full) > args.max_length or len(full) <= len(prefix):
            raise ValueError("Unsupported chat template or example too long; shorten it")
        return {"input_ids": full, "attention_mask": [1]*len(full),
                "labels": [-100]*len(prefix) + full[len(prefix):]}
    train = Dataset.from_list([encode(r) for r in job["train"]])
    evaluation = Dataset.from_list([encode(r) for r in job["evaluation"]])
    trainer = Trainer(model=model, train_dataset=train, eval_dataset=evaluation,
        data_collator=DataCollatorForSeq2Seq(tokenizer, padding=True, label_pad_token_id=-100),
        args=TrainingArguments(output_dir=str(args.output / "checkpoints"),
            max_steps=args.max_steps, per_device_train_batch_size=1, per_device_eval_batch_size=1,
            gradient_accumulation_steps=4, learning_rate=2e-4, logging_steps=5,
            save_steps=25, save_total_limit=2, report_to=[], fp16=not bf16, bf16=bf16,
            seed=42, remove_unused_columns=False))
    with model.disable_adapter():
        before = trainer.evaluate()
    trainer.train()
    after = trainer.evaluate()
    model.save_pretrained(str(args.output / "adapter"), safe_serialization=True)
    tokenizer.save_pretrained(str(args.output / "adapter"))
    report = {"checkpoint": source, "revision": revision, "before": before, "after": after,
              "status": "candidate_only", "note": "Loss is not proof of quality. Review held-out responses and license before distribution."}
    (args.output / "evaluation.json").write_text(json.dumps(report, indent=2))
    print(json.dumps(report, indent=2))

if __name__ == "__main__":
    main()
