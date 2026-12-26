# Aster 0.3.0 compared with PocketPal 1.25.1

Baseline: PocketPal commit `d09af07` (15 December 2026, v1.25.1), imported as Aster `dc5f8f4`. Aster changes none of PocketPal's inference, download, speech or remote-server code, so rows marked "unchanged" run the same code.

**Evidence:** **U** automated unit tests · **E** release build on an Android 16 emulator · **B** inspection of the finished bundle · **P** needs your phone.

## PocketPal capabilities

| PocketPal | Aster | Test and result | Gap or dependency |
| --- | --- | --- | --- |
| Browse and search Hugging Face models | Models, unchanged | U pass | Needs internet. P |
| Recommended models by device | Models | U pass | **Regression fixed.** Newer models were hidden because Aster's version restarted at 0.x. Recommendations now come from the bundled list; PocketPal's online feed is off |
| Download, pause, resume, checksum | Unchanged | U pass | Real download on a phone. P |
| Import a GGUF file | Unchanged | U pass | File picker. P |
| On-device inference and streaming | Unchanged code, **native build restored** | U pass · B pass · E pass: replied in airplane mode | **Regression fixed.** The 0.2.0 preview used stock llama.cpp libraries without PocketPal's stop and reload fixes |
| Hexagon and OpenCL acceleration | Unchanged | B pass: both backends present | Snapdragon only. Your GT 30 Pro uses a MediaTek chip, so it runs on the CPU |
| Generation settings, global and per chat | Unchanged | U pass · E: kept across upgrade | |
| Context, threads, cache, speculative decoding | Unchanged | U pass | |
| Chat history, pin, rename, delete, bulk actions | Chat list, black drawer | U pass · E: kept across upgrade | |
| Export and import chats | Unchanged | U pass | Project membership is not in the export yet |
| Pals and Pal editor | Familiars and Grimoire | U pass · E screen opens | Same data; old default Pals are renamed once |
| Lookie live camera | Argus | U pass · B: camera classes kept | **R8 crash prevented.** P |
| Vision models and pictures | Unchanged | U pass | P |
| Dictation (Whisper) | Unchanged | U pass · E setup sheet opens | Speech needs a real microphone. P |
| Read-aloud (system and neural voices) | Unchanged | U pass · E voice list opens | P |
| Hands-free voice (PocketPal Plus) | Included, not locked | U pass · B: store gate off | Aster has no paid tier in this build. P |
| Tools: calculator, date, HTML, web search, read page | Unchanged | U pass | Web search asks for consent. Some providers need your key |
| Remote servers (OpenAI-compatible, LM Studio, Ollama, llama.cpp) | Unchanged | U pass | Your server or key |
| Local API server | Unchanged | U pass | P |
| Benchmark | Benchmark | U pass · E screen opens | PocketPal's leaderboard needs its Firebase account. Aster offers **Share result** instead |
| Report content, feedback, model error report | Same screens | U pass | **Regression fixed.** These posted to PocketPal's Firebase and always failed. They now go to `api.instapped.com/feedback`. Send one live test |
| 17 languages, light and dark themes | Unchanged, new palette | U pass, including a check that no PocketPal wording remains | 57 new phrases are English until translated |
| Onboarding | Aster onboarding | U pass · E clean install | |
| Android Back with a sheet open | Closes the sheet | U pass · E pass | **Inherited bug fixed.** Back used to leave the app |
| PalsHub account, catalogue and purchases | Off | B: no backend address or key in the bundle | PocketPal's service. Aster would need its own |
| "Use this model" links from Hugging Face | Unchanged | U pass | Hugging Face sends the `pocketpal://` link, so that hidden scheme stays |

## Aster features

| Reference (Aster Chat and Studio) | Native 0.3.0 | Test and result | Gap or dependency |
| --- | --- | --- | --- |
| Vesper leads a first chat | Same, then your last choice | U pass · E | Also applies to people upgrading who never chose a familiar |
| Header "Aster Chat" | "Aster", with chat title and model below | U pass · E | |
| Pale-red and black theme | Both themes and the drawer | U pass · E | |
| Six familiars, three forms each | Same artwork | U pass · E | |
| Blink, glance, smile, breathing, tap, form change | Native animation from the same rig | U pass · E portrait shown | Motion itself: P. Honours reduced motion |
| Thinking depth | Adds the form's instruction for the six built-in familiars | U pass | Does not change a model's own reasoning switch; that stays a separate control |
| Projects, pinned notes, optional excerpts, search | Projects screen | U pass · E list and project open | Also adds project delete, which keeps the chats |
| Handoffs with consent | Same question before sending; can be turned off in Settings | U pass | Not offered to Argus, who is a camera familiar here |
| Context size: lean, balanced, extended | PocketPal's Context Size setting | U pass | |
| OpenRouter sign-in | **Not included** | | The remote-server screen accepts an OpenRouter key. A native sign-in needs its own review |
| instApped Community connection | **Not included** | | Depends on `/api/aster/account` being live, which I could not verify |
| Studio | Stays a separate web tool | | Studio exports web editions. It does not change this app |
