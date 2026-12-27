# Aster 0.6.0 (code 9): test results, 28 December 2026

Build tested: commit `57887ff38cc380f99bba1e021008063d3ee31901`, run 52164405695. Later commits change only screenshots and documents.

| File | SHA-256 |
| --- | --- |
| Signed Play AAB `Aster-0.6.0-9-57887ff3.aab` | `890a4f7042a75e7a169a2a5b03b23b99db7155d922a6d0605f7329945b511527` |
| Unsigned bundle | `02bd31e1c937646db69af18e36bb9b4acc29b9d5ec2175ebf0e7c3382091f67b` |
| `Aster-0.6.0-9-57887ff3-TEST-ONLY.apk` | `ec4ae8cda7ebcd7746421bcfb6a57c6a7ad84f6cf60d379d1a5d46ec83762c5a` |

Unit tests, types, translations, lint and bundle inspection pass.

On an Android 16 emulator, all pass:

- Update from the first `com.aster.ai` version (code 6) keeps the chat, pin, settings and theme.
- Offline reply in airplane mode.
- A PDF picked from the phone is read on the phone and goes with the question.
- A reply goes on after Aster leaves the screen, and its notice appears. The evening note appears at its time.
- Dictation and voice sheets open and close with Back. Handoff to Cinder.
- Every page opens with no old wording or repository link. Clean install and launch.

The document reader was also tried in Chrome on PDF (Japanese, locked, 400 pages, scanned), Word, Excel, PowerPoint, OpenDocument, EPUB, RTF, web pages and Shift-JIS CSV, with no network requests.

## Not tested

- A physical phone, and an update over a copy installed from Play.
- Updates inside Aster. They need a copy installed from Google Play and a newer version there.
- Real sign-ins to ChatGPT, Claude, GitHub and instApped.
- Recording speech, the live camera and full model downloads.
