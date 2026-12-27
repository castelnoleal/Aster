# Play Console declarations for 0.6.0

Drafts based on the code and the tested build. You are the one declaring them, so read each before submitting. This version adds optional sign-ins, so three answers below changed from 0.3.1: App access, Account deletion and Data safety.

| Form | Draft answer | Why |
| --- | --- | --- |
| Privacy policy | Host `privacy-policy.html` from the Play kit on your own site and paste its address | Play needs a public web address. The app shows the same text under App Info |
| App access | Some functionality is restricted. Give reviewers an instApped test account, and say that everything else works without signing in | The Connections page has optional sign-ins |
| Ads | No | No ad SDK |
| Target audience | 18 and over | Open-ended AI replies and roleplay |
| News, health, finance, government | No | |
| Content rating | Answer the questionnaire as an app with user-directed AI text and roleplay. Say that content is not moderated in advance and can be reported | Do not describe replies as filtered; they are not |
| AI-generated content | Yes. Reporting: message menu → Report content | In-app, and reaches the instApped Console |
| Account deletion | People can reach instApped sign-up from the app, so Play is likely to ask for a public web page for deleting an account. **instApped Community has no such page yet** | Add one before a production release |
| Data deletion | Users delete chats, projects and models in the app. Reports: by email request | |

## Data safety

| Data | Collected | Shared | Optional | Purpose |
| --- | --- | --- | --- | --- |
| Other user-generated content (text of a report or feedback) | Yes | No | Yes | App functionality, developer communications |
| Name (instApped display name, if signed in) | Yes | No | Yes | App functionality |
| Diagnostics (error text and device details in a model error report) | Yes, if the user leaves them on | No | Yes | App functionality |

- Encrypted in transit: **Yes** for the above. Aster also lets users connect to a server on their own network over plain HTTP, which they set up themselves.
- Chats with downloaded models stay on the phone, so they are not "collected".
- Documents and pictures a user attaches are read on the phone. With a downloaded model they stay there; with an online model their words go to the service the user chose, as chat messages do.
- The update check asks Google Play through Play's own library and sends nothing else.
- Messages sent to ChatGPT, Claude, GitHub, a remote server or a search provider the user adds are user-initiated transfers to a service they chose. Play treats those differently from sharing, but check Google's current wording before answering.

## Permission declarations

| Permission | Feature | Demo video should show |
| --- | --- | --- |
| `FOREGROUND_SERVICE_DATA_SYNC` | Model downloads the user starts | Start a download, leave the app, see the progress notification |
| `FOREGROUND_SERVICE_MEDIA_PLAYBACK` | Reading replies aloud | Start read-aloud, leave the app, stop it from the notification |
| `CAMERA`, `RECORD_AUDIO` | Vision and dictation | Asked for on first use |
| `POST_NOTIFICATIONS` | Finished replies, new versions, downloads, evening note | Asked for once at first launch; each notice has its own switch in Settings |
