# Working on Aster

Aster is a living diary with six familiars who serve the person using it. Keep words warm, plain and private in spirit. It is not a grimoire.

- `yarn lint`, `yarn typecheck` and `yarn test` pass before a change is ready.
- Follow the pattern already there; don't add parallel stores, registries or abstractions.
- Edit only `src/locales/en.json`. Other languages fall back to English until translated.
- Nothing goes online unless the person turned it on. Say on screen where messages go.
- Keys and tokens belong in `services/connections/secrets.ts`, never in app storage, logs or this repository.
- Do not offer Claude.ai sign-in or route requests through a Claude plan: Anthropic does not permit it. ChatGPT plan use follows OpenAI's Sign in with ChatGPT rules; it stays a beta until OpenAI confirms it for an app that is not open source.
- Aster is not open source. Do not add links to this repository in the app. People reach us at astercompanion@gmail.com and facebook.com/AsterAICompanion.
- The look follows one design: serif page titles, bordered panels with 16 px corners, 10 px buttons, 8 px fields. Use `AsterButton`, `PageTitle`, `Sheet` and `Dialog` rather than Paper's own. The word is familiar, never pal, in anything people read.
- Database names, secure-storage names and `com.aster.ai` must not change.
- Never claim a check you didn't run.
