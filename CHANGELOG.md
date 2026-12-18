# ReelPilot releases

## v1.2.0 · 2026-12-18

- Connect YouTube and Instagram directly from Accounts on a configured release. Developer options are under Help and settings.
- A single approved Instagram profile connects automatically. Select a profile if you shared several or are switching accounts.
- Choose a video or test the upload after connecting. Signing in alone never submits a new post.
- Added simulated tests for separate users, local queues and account changes.

Publisher registration and approvals are required for public sign-in. This release includes no personal logins. The default packages use personal setup. Windows builds are unsigned.

## v1.1.0 · 2026-12-18

- Follow guided account setup or open YouTube Studio and Instagram to post manually.
- Reuse encrypted Google desktop settings on this PC and choose whether to enable watch reports.
- Confirm the Instagram username without looking up IDs. Page-linked accounts can skip insights and comment permissions.
- Review the audience and account before publishing now or scheduling. Trial Reels are opt-in.
- Optional publisher settings enable direct sign-in after provider registration. The default build contains no publisher credentials or hosted service.

Stop the old scheduler before installing. Existing data and queued work stay in place. Windows binaries are unsigned. Tests simulate both platforms. Live account access, publishing and the optional hosted login still need verification with authorized accounts.

## v1.0.0 · 2026-12-18

First packaged Windows release. This version includes a per-user x64 installer, an extract-and-run ZIP, and the full MIT-licensed application source.

### What's included

- A single video and title can create separate YouTube Shorts, Instagram Reel and Trial Reel jobs.
- Manual scheduling, posting-hour recommendations, persistent local drafts, retry handling and review after uncertain submissions.
- Recent performance and comments from connected accounts, with separate tracking for trials created in ReelPilot.
- In-app account guides and two-minute upload tests using only the bundled color bars. YouTube receives a private video. Instagram processes the clip without sharing it.
- Windows tray controls, a bundled Node.js runtime and per-user storage separate from program files. The portable and installed editions share this profile.

### Before you publish

Keep the computer awake and connected. Existing source users should stop their old server and follow the profile migration steps in README.md. Each installation needs its own Google and Meta credentials. Platform permissions, token expiration, account eligibility and API quotas apply.

The Windows executables are unsigned. Verify the release checksums. Automated tests simulate Google and Meta. Real publishing, Trial Reel distribution and live insights have not been certified against creator accounts.

## v0.1.0 · local development preview

Initial local source build with browser-based scheduling, analytics and connection guides. No public release or Windows installer was issued for this preview.
