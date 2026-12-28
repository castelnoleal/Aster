# Aster Android release guide

The Android package is `com.aster.ai`. It updates existing installs with the same package and signing key when the version code increases. Android treats installs with an older package ID as separate apps, with their own local chat data.

## Build through instApped

One-time setup, in **instApped → Settings → Secrets and variables → Actions**:

| Secret | Value |
| --- | --- |
| `ASTER_UPLOAD_KEYSTORE_B64` | The Aster upload keystore as base64: `base64 -w0 aster-upload.jks` |
| `ASTER_UPLOAD_STORE_PASSWORD` | Keystore password |
| `ASTER_UPLOAD_KEY_ALIAS` | Key alias |
| `ASTER_UPLOAD_KEY_PASSWORD` | Key password |
| `ASTER_UPLOAD_CERT_SHA256` | SHA-256 of the **upload key certificate**, copied from Play Console → Test and release → App integrity → App signing |
| `ASTER_PRIVATE_FILES_PASSPHRASE` | A new long passphrase for the crash-diagnosis archive |

Then:

1. Open the instApped repository → Actions → **Build Aster release** → **Run workflow**. It appears there once the `aster-play-release` branch is merged into instApped's `main`. (instApped's own app and its App project builder are not involved: Aster needs a patched AI engine compiled from source, a longer build and its own upload key.)
2. Paste the full 40-character Aster commit.
3. Leave **Sign** off for a test APK. Turn it on for the Play bundle.
4. Download from the finished run:
   - `Aster-<version>-<code>-<commit>-TEST-ONLY`: an APK signed with a public test key. It cannot be uploaded to Play and cannot update an app installed from Play.
   - `Aster-<version>-<code>-<commit>-PLAY-RELEASE`: the signed `.aab`, its `.sha256`, `build-info.json`, and the encrypted crash files.

A signed build stops before compiling if any secret is missing, stops if the keystore's certificate is not the one from Play Console, and is signed only after the Android 16 tests pass. It is never signed with a debug key.

Decrypt the crash files when you need them:

```
openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -in private-crash-files.tar.gz.enc -out crash-files.tar.gz
```

A build made without that passphrase seals the crash files with `release/crash-files.pub.pem` instead. With the matching private key:

```
openssl pkeyutl -decrypt -inkey aster-crash-files.key.pem -pkeyopt rsa_padding_mode:oaep -pkeyopt rsa_oaep_md:sha256 -in private-crash-files.key.enc -out seal
openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -pass file:seal -in private-crash-files.tar.gz.enc -out crash-files.tar.gz
```

Upload `mapping.txt` to Play Console → App bundle explorer → Downloads, so crash reports are readable. It is taken out of the bundle because this repository's build files are public.

**Before each Play upload**, raise `versionCode` in `android/app/build.gradle` above the highest code Play has seen.

## Test on a physical Android device

Use Play's internal testing track. It installs the Play-signed app, which the TEST-ONLY APK cannot stand in for.

1. If Aster from Play is installed, keep it. Join the internal test and update it in place. **Do not uninstall it or clear its data.** If the update fails, note the exact message; the usual cause is an app installed from a different signing key.
2. Check that older chats, familiars and settings are still there.
3. Models → download a small recommended model → send a message.
4. Turn on airplane mode, force-stop Aster, reopen it, and send another message.
5. Dictate with the microphone, then have a reply read aloud. With a voice sheet open, press Back: only the sheet should close.
6. Choose Light, Moderate and Full. Tap the portrait.
7. Create a project, add a note, move a chat into it, and search for a word from a message.
8. Ask Vesper to "debug this python code". Try both answers in the handoff question.
9. Long-press a reply → **Report content** → submit one test report. Confirm that it appears in the instApped Console inbox.

## Play Console steps

1. Merge instApped's `aster-play-release` branch, add the secrets above, and run a signed build.
2. **Test and release → Internal testing → Create release.** Upload the `.aab`. Check that Play shows the bundle’s intended version code and target API level, and review any page-size compatibility warnings.
3. **Policy and programs → App content:** complete the forms using [play-declarations.md](play-declarations.md).
4. **Grow users → Store presence → Main store listing:** use `fastlane/metadata/android/en-US` and `release/assets/play`.
5. After the phone checks pass, promote to closed testing if your account needs it, then request production access.
6. For production, start with a staged rollout of 10% and watch Android vitals for two days before raising it.

Nothing here publishes to Play. Every upload and rollout is a step you take.

## What the hardening does

- R8 shortens and removes unused Java and Kotlin names. JavaScript ships as Hermes bytecode. Debug screens, source maps and native debug symbols are left out.
- This slows casual copying. It does not stop someone from unpacking the app: the bytecode can be disassembled, and text, prompts, images, web addresses and native library functions stay readable.
- **The Aster repository is public**, so anyone can read the source even though the license does not let them reuse it. Making it private would do more than any of the above. PocketPal's MIT license still has to ship with the app.
- No service keys are in the app. The report address is public by design and limited per sender on the server.

## The document reader

`android/app/src/main/assets/reader/index.html` is generated from `scripts/document-reader` (PDF.js and fflate joined into one page that has no network access). After changing it, run `npm install && npm run build` in that folder and commit the result.
