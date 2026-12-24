# Aster AI

**Intelligence. In your control.**

An independently maintained, local-first mobile AI project by Castel Noleal, derived from [PocketPal AI](https://github.com/a-ghorbani/pocketpal-ai).

**Migration status:** Full selected source tree and commit ancestry imported successfully. Native builds, service isolation, and release readiness are not yet verified.

## Current foundation

- Offline GGUF inference, configurable assistants and chat history.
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

To build from instApped, open its factory's Owner tools and select **Build Aster Android**. Run the workflow with a GitHub account that can build instApped projects. The verified preview appears in the completed run after its Android 16 cold-launch check. The instApped workflow pins the native Aster source revision so maintainers can reproduce a build and select a reviewed revision for the next release.

Existing chat databases, credential keys, package identifiers, model identifiers and external provider contracts are compatibility-sensitive. Preserve them across brand edits. Historic documentation/screenshots and third-party attribution are retained in source.
