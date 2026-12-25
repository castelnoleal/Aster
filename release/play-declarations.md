# Play Console declarations for 0.3.0

Drafts based on the code and the tested build. You are the one declaring them, so read each before submitting. If you later turn on accounts, a hosted backend, ads or analytics, these answers change.

| Form | Draft answer | Why |
| --- | --- | --- |
| Privacy policy | Link to `docs/privacy-policy.md` once it is on `main`, or host the same text on your site | Play needs a public web address; the app links to the same document |
| App access | All functionality available without special access | No sign-in exists in this build |
| Ads | No | No ad SDK |
| Target audience | 18 and over | Open-ended AI replies and roleplay |
| News, health, finance, government | No | |
| Content rating | Answer the questionnaire as an app with user-directed AI text and roleplay. Say that content is not moderated in advance and can be reported | Do not describe replies as filtered; they are not |
| AI-generated content | Yes. Reporting: message menu → Report content | In-app, and reaches the instApped Console |
| Account deletion | Not applicable: the app does not let people create accounts | PalsHub accounts are off in this build |
| Data deletion | Users delete chats, projects and models in the app. Reports: by email request | |

## Data safety

| Data | Collected | Shared | Optional | Purpose |
| --- | --- | --- | --- | --- |
| Other user-generated content (text of a report or feedback) | Yes | No | Yes | App functionality, developer communications |
| Diagnostics (error text and device details in a model error report) | Yes, if the user leaves them on | No | Yes | App functionality |

- Encrypted in transit: **Yes** for the above. Aster also lets users connect to a server on their own network over plain HTTP, which they set up themselves.
- Chats with downloaded models stay on the phone, so they are not "collected".
- Messages sent to a remote server or search provider the user adds are user-initiated transfers to a service they chose. Play treats those differently from sharing, but check Google's current wording before answering.

## Permission declarations

| Permission | Feature | Demo video should show |
| --- | --- | --- |
| `FOREGROUND_SERVICE_DATA_SYNC` | Model downloads the user starts | Start a download, leave the app, see the progress notification |
| `FOREGROUND_SERVICE_MEDIA_PLAYBACK` | Reading replies aloud | Start read-aloud, leave the app, stop it from the notification |
| `CAMERA`, `RECORD_AUDIO` | Vision and dictation | Asked for on first use |
