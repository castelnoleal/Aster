# Aster AI

**Intelligence. In your control.**

An independently maintained, local-first mobile AI project by Castel Noleal, derived from [PocketPal AI](https://github.com/a-ghorbani/pocketpal-ai).

**Release status:** Android 0.3.0 is on `release/android-play` for testing. It is not a public release until the Play testing track and physical-device checks in [release/README.md](release/README.md) pass.

## Current foundation

- Offline GGUF inference, animated familiars with three thinking-depth forms, chat history and local project folders.
- On-device speech recognition and synthesis on supported hardware.
- Model downloads and local or remote inference endpoints.
- Hardware acceleration, benchmarking and built-in tools.

This is a development project, not yet an independently published store release. Upstream integrations and assets are being audited before distribution. Do not use upstream store listings as Aster AI downloads.

## Development

Use Node 22.21.0 and Yarn Classic. Run `yarn install`, `yarn start` and `yarn android` or `yarn ios` with the appropriate native SDK installed. Run `yarn typecheck`, `yarn lint` and `yarn test` before release.

## Independence roadmap

See [the migration plan](docs/aster-roadmap.md) for brand, service isolation, feature development and release requirements.

## License and attribution

MIT. Original PocketPal AI copyright (c) 2024 Asghar Ghorbani. See [LICENSE](LICENSE). Aster AI modifications are maintained by Castel Noleal. Third-party libraries and models retain their respective licenses. No affiliation with upstream is implied.

## Editing Aster's identity

Edit `src/config/brand.json` for the display name, premium tier, publisher and UI colors. Edit the light, dark and monochrome vector masters in `scripts/app-icon/` for the Aster mark. Run `yarn icons:generate` before a native build and commit generated native resources. English product copy lives in `src/locales/en.json`; translated copy uses the shared brand mapping.

To build from instApped, open its Owner tools and select **Build Aster release**, then enter an exact Aster commit. The build inspects one bundle, tests it on Android 16, and signs it only with the approved upload key. There is no debug-key fallback. See [release/README.md](release/README.md).

Existing chat databases, credential keys, package identifiers, model identifiers and external provider contracts are compatibility-sensitive. Preserve them across brand edits. Historic documentation/screenshots and third-party attribution are retained in source.
