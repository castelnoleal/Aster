<p align="center"><img src="release/assets/play/icon-512.png" width="112" alt="Aster fox icon"></p>

# Aster

**Your diary is alive.**

Aster is a private place for your imagination, your emotions and the thoughts you have not said aloud. They take shape as six familiars, led by Vesper the fox, and they serve one master: you.

## What Aster is for

Most AI apps ask you to hand your thoughts to someone else's server. Aster is made for the opposite: a companion that belongs to the person using it.

- **Yours alone.** The familiars answer to you and call you what you ask them to.
- **Private first.** Chats live on your phone, and nothing goes online unless you turn it on.
- **Free to talk to.** Chatting costs nothing. If you already pay for ChatGPT or have a Claude key, you can use it here.
- **Warm, not clinical.** A diary that listens and answers, not a dashboard.

It is an Android app by Castel Noleal. The familiars think with AI models that run on your phone, so what you write to them stays there and no account is needed.

## The familiars

| | |
| --- | --- |
| **Vesper**, scarlet fox | Everyday questions, plans and quiet conversation |
| **Cinder**, forge drake | Code and debugging |
| **Orison**, sphinx | Learning and research |
| **Mirren**, shapeshifter | Characters and scenes |
| **Lyra**, star phoenix | Stories, verse and dialogue |
| **Argus**, griffin | Describing what your camera sees |

Each has a Light, Moderate and Full form that sets how deeply it thinks. They blink, glance, doze and follow your finger. Tap to greet, tap again to play, hold to pet.

## Connections, all optional

Everything works with nothing connected. Each of these is off until you turn it on under **Connections**.

| Connection | What it does | Who pays |
| --- | --- | --- |
| Google or instApped account | Brings your instApped apps in as projects | Free |
| ChatGPT plan (beta) | Chat with OpenAI's models through [Sign in with ChatGPT](https://developers.openai.com/siwc/token-sharing-open-source) | Your existing ChatGPT plan |
| Claude | Chat with Claude through Anthropic's API and your own key | Your API credit. Claude Max, Ultra and Team plans [include some each month](https://support.claude.com/en/articles/17154008-monthly-api-credits-for-max-ultra-and-team-plans) |
| OpenAI API key | Chat with OpenAI's models by key | Your OpenAI API account |
| GitHub | Sends writing or code from a chat to your repository as a pull request, never to the main branch | Free |

Keys and tokens stay in Android's secure storage. Aster has no server of its own in between.

## Develop

Needs Node 22.21 and Yarn Classic.

```
yarn install
yarn start
yarn android
yarn typecheck && yarn lint && yarn test
```

- Name, publisher and colours: `src/config/brand.json`
- Words: `src/locales/en.json`
- Icon masters: `scripts/app-icon/`, then `yarn icons:generate`
- Story pages: `src/screens/OnboardingScreens/story/`. Raise `STORY_VERSION` in `src/store/UIStore.ts` to show everyone a new one
- Connections: `src/services/connections/`, `src/api/claude.ts`, `src/api/chatgptPlan.ts`

Database names, secure-storage names and the application ID `com.aster.ai` must not change: people's chats depend on them.

Releases are described in [release/README.md](release/README.md).

## Privacy and terms

[Privacy policy](docs/privacy-policy.md) · [Terms](docs/terms.md)

## Connect with us

- Email: [astercompanion@gmail.com](mailto:astercompanion@gmail.com)
- Facebook: [facebook.com/AsterAICompanion](https://facebook.com/AsterAICompanion)

## Not open source

Aster is our own work, all rights reserved. The code here can be read but not copied, republished or built into another product without written permission. See [LICENSE](LICENSE).

Some parts were made by others and keep their own licenses, including PocketPal AI, copyright (c) 2024 Asghar Ghorbani, under the MIT license. They are credited in [LICENSE](LICENSE) and in the app under App Info. No affiliation is implied.
