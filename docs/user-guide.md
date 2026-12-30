# Aster AI user guide

## Start offline

1. Open **Models** while online and download a compatible model. If you are unsure which one to choose, start with a small recommended model.
2. Open a chat, choose a familiar and use the downloaded model. You can then continue the conversation offline.
3. If the model slows down or closes unexpectedly, try a smaller model. Models need enough free storage to download and enough memory to run.

Vision needs a compatible model. Voice features may also need a voice or speech model download before first use.

## Choose a connection

Open **Connections** to set up a service. Aster's local chats can be used without an account.

| Connection | What you can use it for |
| --- | --- |
| Remote model server | Chat using a server you configure |
| OpenAI or Claude API | Chat with an API key from the respective provider. Usage may be billed by that provider |
| ChatGPT plan sign-in, where available | Use the beta connection shown in your version of the app. Availability depends on the provider |
| instApped or Google sign-in through instApped | View apps and, after reconnecting and granting builder access, inspect saved builder projects and approve exact edits |
| GitHub | Choose a repository, approve source inspection, and approve exact edits as a draft pull request. Manual file submission remains available. |

Connected tools ask before reading or changing project data. Use a model with tool-call support; private project content can be sent to an online model and stored in the chat. When a proposed edit is too large to review, split it into smaller changes. Read-only instApped grants cannot edit; reconnect to grant write access. Building and publishing remain in instApped. GitHub draft pull requests are never merged automatically.

Review the selected model before sending private information. An online model may receive prior messages and supported attachments in the same chat. An API key and a consumer subscription are separate ways to access a provider.

## Manage your data

Delete chats, projects, familiars or downloaded models from their respective screens. Use **Disconnect** or **Sign out** to remove the saved credentials for that connection. Check Android’s backup settings if you want to control whether eligible app data is included in a device backup.

A local deletion affects the copy on your device. Data already sent to a provider or included in a device backup follows that service’s own controls. See the [privacy policy](privacy-policy.md) for details.

## Get help

- **App problem:** Use the [public bug form](https://github.com/castelnoleal/Aster-AI/issues/new?template=bug.yml) for a repeatable problem you can describe without personal data.
- **Harmful model reply:** Open the reply menu and choose **Report content**. Review the details before sending.
- **Private issue:** Email [Aster support](mailto:astercompanion@gmail.com).
- **Suspected vulnerability:** Follow the [security policy](../SECURITY.md).
