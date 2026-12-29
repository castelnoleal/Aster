# Forge + Studio development preview

Base: Aster 0.6.0, branch aster, commit 815e224fca410746299d2145227d22ea7efdf6d2. Existing application identifiers, model store, inference path, and familiar configuration are unchanged. This is a development milestone, not a verified commercial release.

## Forge
Open Forge in the drawer. Save a named profile, choose a downloaded local model, review its stored metadata and use the Android share sheet to export the existing artifact. The model passport reports local metadata only; it does not establish legal redistribution permission. GGUF is an inference format. Identify the exact trainable instruction checkpoint and license separately, then paste its repository and immutable revision. Export may require substantial disk space or fail if the OS share target cannot handle large files.

Profiles, pasted text, and teaching examples are stored locally in AsyncStorage (not independently encrypted; device/backup protections apply). Do not paste secrets or sensitive customer records into this preview. Explicit export shares unencrypted content. The knowledge search selects up to three matching entries and creates an ordinary Aster project with bounded pinned notes; the selected chat model is still controlled by Aster. Remote models can receive those notes. No automatic training of private chat transcripts.

Teaching examples can be saved as training or held-out evaluation, removed, and exported as JSONL. Duplicate prompts are rejected. Export a validated training-job JSON file.

### Real GPU training (manual remote worker)
Transfer the job to a trusted GPU computer over an approved secure channel. Create a Python virtual environment, install the dependencies in services/forge-trainer/requirements.txt (choose compatible CUDA/PyTorch versions), then:
```
python services/forge-trainer/train.py forge-job.json --output run-001 --validate-only
python services/forge-trainer/train.py forge-job.json --output run-001 --approved --max-steps 50
```
The second command can consume GPU time and download the pinned checkpoint. Only run after approving the cost and rights to the dataset. It trains a 4-bit QLoRA adapter for compatible text causal models, masks user tokens, measures baseline/adapter eval loss, saves adapter/tokenizer and evaluation.json. The CUDA/Transformers combination and checkpoint chat template must be validated individually. Gemma multimodal models may require a different trainer; no compatibility promise. No GPU jobs were started during development.

Return artifacts to a trusted computer. Aster currently uses llama.rn GGUF inference: the adapter is **not** directly importable as a trained mobile model. Merge against the matching base checkpoint in a compatible PEFT environment and convert/quantize with a version of llama.cpp supporting the architecture; use Aster's existing model import. Verify quality, provenance, base notices and rollback before distributing. Future: authenticated outbound worker pairing, live status, cancellation, artifact download and runtime-specific conversion.

## Studio
Create a static starter HTML, edit it, use the offline non-JS preview or export HTML. Open an ordinary Aster project to ask the active model for richer code and paste the reviewed result back. No generated code executes with app privileges. Preview deliberately disables scripts, file access and network resources; complex applications need an external isolated preview.

Use existing GitHub token connection. Create a private repository or choose an existing writable one. Before proposing HTML the service checks current privacy and push permission, then uses the existing new-branch/pull-request workflow. No merge or Pages activation. Repository visibility can later change outside Aster. Existing repository workflows may trigger on branches or pull requests; review those yourself first.

Export the Caddyfile and HTML. Put index.html in a site subfolder beside the Caddyfile and run `caddy run --config Caddyfile --adapter caddyfile` locally. This binds only to 127.0.0.1:8080. For remote access, configure a customer-owned authenticated tunnel/gateway and verify unauthenticated access is blocked before sharing. No hosting provider is provisioned or configured automatically. instApped is available through existing Connections; export HTML for packaging. Synapse integration remains optional: connect a compatible existing remote model or extend the Synapse gateway to expose OpenAI-compatible chat completions (v0.2 provides /v1/chat, not that protocol). No credentials are bundled.

## Verification
Pure TypeScript core tests and Python validation tests can run without dependencies. Full React Native lint, typecheck, Jest, Android build and physical-device validation require the complete repository and supported dependency environment. Run yarn install --frozen-lockfile, yarn lint, yarn typecheck, yarn test and yarn build:android before release; verify model sharing, WebView sandbox, offline privacy, and GitHub PR creation against a disposable private repository.

### Optional remote job queue
Run `FORGE_WORKER_TOKEN=<your-long-random-secret> python services/forge-trainer/worker.py --directory private-jobs` on a trusted GPU host (set the token securely rather than committing it). It listens only on loopback port 8877. Put it behind your own HTTPS reverse proxy with request timeouts and access restrictions. Configure the root HTTPS URL and token in Forge; credentials are stored via Aster's Keychain service. Submit only approved examples; the app returns a job ID. On the GPU host review `private-jobs/JOB_ID/job.json`, then run `python services/forge-trainer/worker.py --directory private-jobs --run JOB_ID --approved`. The worker updates job status; the app can refresh it with the ID. Output adapters and reports stay on the GPU host. The queue does not rent GPUs, run commands from HTTP, or automatically start training. This is a single-owner development worker; add authorization per tenant, quotas, TLS gateway, retention, and monitoring before commercial use.
