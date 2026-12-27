# Ideas and help

Aster is not open source, and we are not taking outside code. We would love to hear from you, though: tell us what your familiars should learn, or what went wrong.

- Email: astercompanion@gmail.com
- Facebook: facebook.com/AsterAICompanion

## For people working on Aster

- Read [AGENTS.md](AGENTS.md) first.
- `yarn lint`, `yarn typecheck`, `yarn test` and `yarn l10n:validate` pass before a change is ready.
- English text lives in `src/locales/en.json`, the only locale file to edit for new text.
- Commit messages start with `feat`, `fix`, `docs` or `chore`.
- After editing `docs/privacy-policy.md` or `docs/terms.md`, run `node scripts/bundle-legal.js` so the app shows the same text.

`PLUS_STORE_GATE` is an environment variable of the command that bundles the JS, not a `.env` key. Unset, every Pro feature is free and no purchase screen appears. `true` puts Pro behind a purchase.
