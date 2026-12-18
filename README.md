# ReelPilot

[Website](https://reelpilot-amber.vercel.app/) · [Privacy](https://reelpilot-amber.vercel.app/privacy) · [Terms](https://reelpilot-amber.vercel.app/terms) · [Data deletion](https://reelpilot-amber.vercel.app/delete-data)

A free, local scheduler for a personal YouTube channel and Instagram professional account. Select one video, enter a title and schedule a Short, a Reel and an optional separate Trial Reel. ReelPilot keeps one copy of the video on disk and tracks each destination independently.

**v1.2.0 · MIT license · Windows x64 installer · Cross-platform source · No subscription or telemetry**

## Install on Windows

**[Download the Windows installer](https://github.com/jishnunnair/ReelPilot/releases/latest)** · [All releases and checksums](https://github.com/jishnunnair/ReelPilot/releases) · [Account setup](CONNECT.md)

The public v1.2.0 download uses guided setup with your own Google or Meta developer account. You can save drafts before connecting either service.

1. Open the repository’s **Releases** section and download `ReelPilot-1.2.0-windows-x64-setup.exe`. The installer includes Node.js and runs for your Windows user. It targets Windows 10 and 11 x64 with .NET Framework 4.8.
2. Verify the download against the release’s `SHA256SUMS.txt` with `Get-FileHash .\ReelPilot-1.2.0-windows-x64-setup.exe -Algorithm SHA256`. The installer and launcher are unsigned. Windows may show an unknown publisher warning. Only run builds you trust.
3. Run setup, then open **ReelPilot** from Start. It opens your default browser on [127.0.0.1:4317](http://127.0.0.1:4317). If you prefer the portable ZIP, extract it fully and run **ReelPilot.exe**. Keep the runtime and app directories together.
4. Open **Accounts → Connect** for the [account walkthrough](CONNECT.md). Try **Save draft** before connecting, or select **Test upload** on a connected account.

Closing the browser leaves the scheduler running. Double-click the notification area icon to reopen it. Right-click the icon and choose **Stop ReelPilot** to exit. Start the app again after signing in to Windows. Keep the PC awake and online when a post is due.

### Upgrade, switch editions or uninstall

Stop the running app first. A running source copy can occupy port 4317. The installer and portable edition share `%LOCALAPPDATA%\ReelPilot\data`. The source edition uses the project's `data` directory. To move an existing source profile, stop both editions, back up both directories, and copy the entire source data folder including its key and videos into an empty Windows data location. Check queued times first because the scheduler resumes on startup. Do not merge profiles or run two copies.

Stop ReelPilot from the tray and run a newer installer to update. **Settings → Apps → Installed apps → ReelPilot → Uninstall** removes program files. Personal data is preserved. Disconnect accounts before uninstalling if you want to clear local credentials. Delete the profile directory separately only if you want to erase your saved data.

## Run from source

1. Install [Node.js 24 or newer](https://nodejs.org/) if needed.
2. Download or clone the source into a writable folder. Extract ZIP downloads first.
3. On Windows, double-click **Start ReelPilot.cmd**. On macOS or Linux, run `node server.js` in the project folder.
4. Open [127.0.0.1:4317](http://127.0.0.1:4317) in a browser on that computer. Keep the server running. Closing a browser tab leaves the scheduler active.

For a private first check, leave accounts disconnected, select a short MP4 and choose **Save draft**. Go to **Queue → Manage** to play the saved file. Restart the app to check persistence. A draft can only go live after you explicitly schedule it. With a mix of connected and disconnected destinations, all selected posts are saved as drafts.

Stop with **Accounts → Stop local server** or Ctrl+C in the terminal. Reopen the launcher to resume. There is no system service or autostart. Do not expose this single-user server through tunnels, a public address or a reverse proxy.

## Connect and verify uploads

On a release with sign-in enabled, open **Accounts**, choose **Connect YouTube** or **Connect Instagram**, select your account on the provider’s website and approve access. Check the connected name before choosing a video. Instagram requires a professional account.

Each new Windows profile starts disconnected. A release contains no personal sign-ins, queues or creator videos. The installer and portable build on the same Windows user account share its existing profile. Use separate Windows accounts on a shared PC. Anyone using your unlocked session may have access to connected accounts.

**[Follow the complete setup tutorial](CONNECT.md)** or open **Accounts → Connect** in the app. The default release uses your own developer setup. A [publisher-configured release](RELEASING.md#optional-publisher-sign-in) can offer sign-in directly. Never share tokens, client files or the data folder.

- [YouTube](CONNECT.md#youtube) uses a Google Desktop OAuth client and the YouTube Data API. Watch reports via the Analytics API are optional.
- [Instagram without a Page](CONNECT.md#instagram-without-a-page) uses a compatible Meta Unified Login system-user token with a business portfolio. A single shared profile connects after approval. Multiple profiles and manual tokens require choosing a username. Shared login requires a separately deployed service.
- [Instagram with a Page](CONNECT.md#instagram-with-a-page) uses a Facebook user token to discover the Page linked to the professional account and retrieve its Page token.
- [Test the scheduler](CONNECT.md#test-the-scheduler) with the included six-second SMPTE color bars and silent audio, generated with FFmpeg. **Accounts → Test upload → Schedule test** sends only this clip after two minutes. YouTube receives a private video. Meta receives an unpublished container. Results stay in Queue and do not influence analytics or scheduling.

Regular uploads use [Meta's direct file upload](https://developers.facebook.com/documentation/instagram-platform/content-publishing). The app sends `trial_params` with `MANUAL` for trial containers. Meta documents the parameter but does not show it in the resumable example. Verify the trial label on your account before scheduling duplicate copies. There is no automatic fallback to a regular Reel.

## How scheduling works

- The PC must be awake, online and running the server. Scheduling uses the computer's local time zone. The worker checks every 10 seconds and begins uploads at the selected time. Actual visibility depends on transfer and platform processing. Simultaneous jobs run sequentially.
- **Best time** starts at 6 PM for YouTube and regular Reels and 9 AM for trials. It reserves separate days for new automatic posts of the same format. After two qualifying posts at the default hour, the other hour can be tested. **Set time** overrides suggestions. **Now** queues an immediate upload. Check the account and audience before confirming a real post. Trial Reels start off and can reach real people.
- The app compares median reach on Instagram or views on YouTube by publication hour over the last 90 days. Two hours need two samples each. It initially uses cumulative counts on posts over one day old. When possible, it prefers samples taken between 24 and 36 hours after posting. This is a heuristic, with no guarantee of reach. Future suggestions change as data arrives. Existing scheduled times stay fixed.
- Jobs less than 30 minutes late run on restart. Later jobs wait for a new time. Safe pre-publish failures can retry up to three times. Uncertain submissions are held for review. Check the native app before rescheduling to avoid duplicates.
- Use vertical MP4 with H.264 video and AAC audio when possible. MP4 and MOV are accepted locally. There is no transcoding or full codec validation. Platform length, content, licensing, account limits and API quotas still apply. The caption becomes the YouTube description and Instagram caption. Without a caption Instagram uses the title.

## Analytics and privacy

The app checks for due analytics work every five minutes. Recent posts refresh about every four hours for three days, daily to 30 days, then weekly. **Analytics → Refresh** requests a manual update. A daily import checks up to 25 recent uploads per account. Imported YouTube videos of up to three minutes may include non-Shorts. Imported Instagram Reels may include trials. Only trials created here are reliably tagged locally.

Insights include available views, reach, likes, shares, saves, watch time, subscriber changes, comment counts and up to ten recent top-level comments. Availability and reporting delays vary. Missing metrics are omitted. No paid AI or external model is required.

The data directory contains the SQLite database, a key and video copies. Tokens are encrypted using AES-GCM with a key kept on the same computer. Anyone with read access to the entire folder could recover them. Posts, comments and videos are stored locally without encryption. Use a trusted machine and protect the folder. Disconnecting removes active local credentials and pauses scheduled uploads. To remove remembered Google client settings too, disconnect and choose **Help and settings → YouTube settings → Advanced settings → Forget saved Google setup**. Revoke provider access in the platform settings as needed.

**Remove locally** deletes the chosen record and releases its local video when the last reference is gone. It does not delete anything online. Platform history can reappear on import. To clear all local data, stop ReelPilot and remove the data folder after saving any wanted files.

## Development

Run `npm test`. Tests use temporary SQLite databases, loopback HTTP and simulated platform responses. They never submit a real post. Live publishing and permissions need verification with your own accounts.

- `server.js` serves loopback HTTP, file streams and authentication callbacks.
- `src/engine.js` manages durable jobs and analytics refreshes.
- `src/schedule.js` ranks local posting hours.
- `src/platforms.js` contains the YouTube and Meta adapters.
- `public/` contains the browser interface and bundled assets.

- `windows/` contains the tray launcher, icon generator, installer definition, build and verification scripts.

[Release notes](CHANGELOG.md) · [Build and publish](RELEASING.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

## License

[MIT](LICENSE) for the project code. [DM Sans](public/fonts/LICENSE) is bundled under SIL Open Font License 1.1 via Fontsource 5.3.1. The Windows editions include Node.js and its notices in `runtime/LICENSE.txt`. Third-party platform names and marks belong to their owners. This project is independent of Google and Meta.
