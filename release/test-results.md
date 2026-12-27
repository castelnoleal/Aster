# Aster 0.5.0 (code 8): test results, 27 December 2026

Build tested: commit `1f0f77d4db9466fc034906e0b0f9abb832000f13`, run 52077364659. Later commits change only the test script, screenshots and documents.

| File | SHA-256 |
| --- | --- |
| Signed Play AAB `Aster-0.5.0-8-1f0f77d4.aab` | `7fff8a4f0d13a86bfe0945d1789d400c48365a63a1b31347bf42065d50c25bfb` |
| `Aster-0.5.0-8-1f0f77d4-TEST-ONLY.apk` | `5d9b3422fbbf0930729a526a84a2cad58473fbdef3b8af092eb742d4227e68c4` |

Unit tests, types, translations, lint and bundle inspection pass.

On an Android 16 emulator, all pass: update from 0.3.1 keeps the chat, pin, settings and theme; offline reply in airplane mode; dictation and voice sheets open and close with Back; handoff to Cinder; every page opens with no old wording or repository link; a project folder opens from its menu; clean install and launch.

## Not tested

- A physical phone, and an update over a copy installed from Play.
- Real sign-ins to ChatGPT, Claude, GitHub and instApped.
- Recording speech, the live camera and full model downloads.
