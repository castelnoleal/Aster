# Aster AI independence roadmap

## Release blockers
- Replace Android application ID and iOS bundle ID with independently registered identifiers; keep React Native module and JNI names stable until coordinated migration.
- Replace upstream launcher icons, splash artwork, in-app logos, translations, URLs and store metadata.
- Audit Firebase, Supabase, marketplace, OAuth, leaderboard, feedback, remote compatibility rules, purchases, deep links and CI release workflows. Disable upstream-operated integrations in distributable builds until Aster-owned or explicitly authorized replacements are configured. Never reuse upstream credentials, signing keys or store product IDs.
- Register Aster signing identities and publish an accurate privacy policy after network-flow verification.
- Retain MIT copyright and dependency/model notices.

## Product development
1. Model manager: device-aware memory estimates, quantization recommendations, resumable downloads and integrity checks.
2. Chat workspace: full-text search, folders, prompt library, local document retrieval and user-controlled memory; export and deletion controls.
3. Hybrid inference: explicit per-chat local/remote routing, OpenAI-compatible endpoints, encrypted credential storage, no silent cloud fallback.
4. Agent tools: bounded iterations, tool permissions, confirmation for side effects, cancellation and trace history.
5. Performance: context profiles, thermal and memory diagnostics, measured inference benchmarks, model unload and graceful recovery.
6. Accessibility and localization: native design, adaptive layout, screen-reader labels, all supported locales.

## Verification
Run typecheck, lint, localization validation, unit tests, native Android/iOS builds and physical-device tests. Test airplane-mode chat, denied permissions, interrupted downloads, low memory, upgrades, and network isolation. Do not publish until independent identifiers, service isolation and signing are verified.
