# Aster 0.3.0 (code 4): test results, 26 December 2026

Build tested: commit `25ce7a003cfac11f31de2a77b58f2f000e875131`, [run 51882798838](https://github.com/castelnoleal/Aster/actions/runs/51882798838). Later commits on this branch change only the test script and documents.

| File | SHA-256 |
| --- | --- |
| Unsigned AAB (not for upload) | `8616f67f7504de5507a94798ddcfef4eb122354cbd513b091490a924bf5215ae` |
| `Aster-0.3.0-4-25ce7a00-TEST-ONLY.apk` | `ffa3ec33c1590ae07c6f6ede6cb1ddd57a505d6be5e5851891d0b549cd5b5dbc` |
| Signed Play AAB | Not built yet: needs the upload key |

## Code and bundle

- Unit tests, types, translations and lint: [pass](https://github.com/castelnoleal/Aster/actions/runs/51887858886).
- Bundle inspection: no problems. Checks for secrets, internal addresses, debug screens, source maps and PocketPal services; 16 KB alignment; API 36; the patched AI engine.
- Estimated download from Play: 55 to 80 MB, before any model.

## Android 16 emulator ([run 51887858898](https://github.com/castelnoleal/Aster/actions/runs/51887858898))

| Check | Result |
| --- | --- |
| Upgrade from 0.2.0 (code 3) keeps the chat, pin, generation settings and theme | Pass |
| Offline reply in airplane mode, small 135M model | Pass |
| Dictation setup and voice list open; Back closes the sheet | Pass |
| Projects, Familiars, Models, Benchmark and Settings open | Pass |
| Clean install and cold launch | Pass, 0.8 s |

The first device job in the build run stopped before installing Aster because the emulator dropped its connection. The checks were repeated on the same build files.

The upgrade check used two builds signed with the same public test key. It does not prove an update over a copy installed from Play.

## Not tested

- **Infinix GT 30 Pro: nothing yet.** No physical phone was available.
- Recording and hearing speech, the live camera, and real model downloads.
- The signed AAB, Play's own checks, and an update over a Play-installed copy.
- A live report to `api.instapped.com/feedback`.
- Sign-in: this build has none.
