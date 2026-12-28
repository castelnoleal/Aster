# Help improve Aster AI

Aster welcomes bug reports, accessibility feedback and feature ideas. Code changes are handled within the project. See the [license](LICENSE) for terms covering the repository.

- [Report a bug](https://github.com/castelnoleal/Aster-AI/issues/new?template=bug.yml) with the app version, Android version, steps, and expected and actual behavior.
- [Suggest an improvement](https://github.com/castelnoleal/Aster-AI/issues/new?template=idea.yml) by describing the task you want to complete and where you get stuck.
- [Email Aster](mailto:astercompanion@gmail.com) if the request concerns your account, an identifiable screenshot or a private conversation.
- [Report a vulnerability privately](SECURITY.md). Follow the [community code](CODE_OF_CONDUCT.md) in project spaces.

## Development and review

Use Node 22.21 or later and Yarn Classic 1.22.22. Read [AGENTS.md](AGENTS.md) for project conventions.

```sh
yarn install
yarn start
yarn android
```

Run `yarn lint`, `yarn typecheck`, `yarn test` and `yarn l10n:validate` before submitting a code change. Use conventional commit prefixes such as `feat`, `fix`, `docs` or `chore`. New UI text belongs in `src/locales/en.json`.

After editing the [privacy policy](docs/privacy-policy.md) or [terms](docs/terms.md), run `node scripts/bundle-legal.js` and include the generated app copy. See the [Android release guide](release/README.md) for build and signing procedures.

`PLUS_STORE_GATE` is a build-time environment variable for the JavaScript bundle. When unset, Pro features are available without a purchase screen. A build using `true` enables the purchase gate.
