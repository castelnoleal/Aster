# Forge v0.4 — Phone-only knowledge training

## What actually learns

The installed Aster mobile inference runtime is llama.rn 0.13.0-rc.11. The current integration runs downloaded GGUF models and does not expose a transformer backward pass/optimizer. This milestone **does not modify Gemma, GGUF files, or LLM weights**. The trained artifact is an independent 132-parameter residual relevance model, not a LoRA file. It trains entirely in the React Native JavaScript runtime on the phone CPU without loading the LLM, using pairwise logistic stochastic gradient descent, regularization and bounded parameters. It reranks passages that already have a lexical match before feeding them to the existing local inference engine. No service, GPU worker, API key, or network is required. Nothing is uploaded by the trainer.

## User workflow

1. Open Forge, name the private AI and select a downloaded model.
2. Import permitted documents or approved teaching examples. The pre-existing GitHub import is optional and only contacts GitHub during the explicit import.
3. Select **Train on this phone**. The app derives up to 96 unique usable nonoverlapping passage blocks and synthetic queries from the local knowledge and training examples. At least six usable, distinct blocks/examples are required. Explicit evaluation examples are excluded.
4. Training runs eight epochs and saves a checkpoint in the existing profile store after each epoch. Pause/resume is supported, including foreground exit; a crash can lose the current unsaved epoch, not earlier completed checkpoints. No background training is started.
5. Review the train loss and original vs candidate rank metrics. The held-out check uses disjoint sampled passage blocks and synthetic queries; it is not independent business-task accuracy or a measure of model intelligence. Near-duplicate documents can still bias results. A candidate with worse MRR or top-1 is not eligible for activation. Equality is not evidence of improvement.
6. Optionally compare actual answers from the same downloaded local model with original and candidate ranking, using one user-entered question. The user must judge accuracy; the model may still hallucinate or return different answers due to decoding.
7. Activate the candidate, undo to the prior compatible adapter or original ranking, or export an unencrypted JSON adapter.

A SHA-256 corpus fingerprint binds the adapter to the current profile ID, downloaded model ID and ordered knowledge/training examples (not the binary model file hash). A changed corpus/model makes prior candidates, checkpoints and active ranking ineligible. The app falls back to original ranking. The JSON import is strictly for a matching profile/model/corpus and re-evaluates imported numerical weights locally; reports are not trusted. It does not attest where the weights were trained, nor establish cross-device model compatibility. Exported weights and metadata may reveal training signals, even though document text and model weights are not embedded. Profile and artifact storage are not separately encrypted. No full model merge, signed distribution, or cross-device profile migration is included.

## Device safety and validation

- Foreground-only execution, a single Forge operation at a time, and a pause check before each bounded epoch.
- Pause while the existing inference engine is busy, if available memory is under 128 MiB, or if battery is below 20% and not charging. The thresholds are conservative starting policies, not a measured device fit guarantee.
- Native HardwareInfo reports Android API 29+ PowerManager thermal severity and iOS ProcessInfo thermal state; serious/severe temperatures pause the job. An unavailable thermal signal on older devices is allowed for this tiny bounded job, so users should pause if the phone feels hot.
- A checkpoint is persisted before progress is reported. Existing model inference paths and data names are unchanged.
- No Android SDK/native dependency installation or physical phone was available in this workspace. TypeScript syntax, pure behavior tests (including weights/loss, checkpoint resume, compatibility, import and safety policies), and localization validation were exercised with the available TypeScript/Node tools. Full React Native lint/typecheck/Jest suite, native build and phone device validation are still required.

## Path to real LLM fine-tuning

A separate experimental native training backend is still needed. Begin with an architecture and checkpoint with a documented differentiable mobile backend and a small reproducible training fixture. Validate gradient correctness, adapter serialization and loading, RAM/peak activation usage, thermal behavior, battery, quality and licensing before enabling it for users. A Gemma 4 E4B inference GGUF file is not sufficient evidence of trainability; find an exact compatible original checkpoint and determine whether a supported mobile backend and device can train it. Test on a real device before exposing any base-weight training UI. Do not claim or label the knowledge ranker as LLM fine-tuning. Maintain the no-remote requirement by default.
