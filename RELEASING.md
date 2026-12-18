# Build and publish a release

## Build locally

Use Windows x64 with PowerShell 7, .NET Framework 4.8 and internet access. From the root of a clean checkout run:

```powershell
pwsh -NoProfile -File windows/build.ps1
```

The script downloads [Node.js 24.24.0](https://nodejs.org/dist/v24.24.0/) and [Inno Setup 6.7.4](https://github.com/jrsoftware/issrc/releases/tag/is-6_7_4), checks pinned SHA-256 values and extracts the compiler in portable mode under `.build/`. It uses the Windows .NET Framework compiler to build the launcher and icon. The app has no npm runtime dependencies. Read the compiler’s license before distributing commercial builds.

The build uses explicit file lists. It runs the tests in a clean source staging tree and produces an installer, a portable ZIP, a source ZIP and `SHA256SUMS.txt` in `dist/v<version>/`. Check that personal data, developer credentials and build caches are absent. The source ZIP contains the Windows build scripts. It omits third-party build tools and runtime binaries.

## Test the installer

Run this only on an idle Windows test account without ReelPilot installed or port 4317 in use. It performs a real silent install in a disposable folder, starts the tray launcher with an isolated data directory and no browser, verifies a local draft and media playback response, reinstalls, uninstalls and tests the portable ZIP. It does not sign in or publish. Logs and test files stay inside `.build/`.

```powershell
pwsh -NoProfile -File windows/smoke.ps1
```

Before calling a platform integration verified, connect a dedicated account using CONNECT.md, use Test upload, and check the native platform. Only publish live content you intend to share. Confirm the separate Trial Reel label and insights where available.

## First GitHub upload

Create an empty public repository named ReelPilot on GitHub. Use one of these methods.

- **Prepared Git bundle**. If supplied alongside the source, clone the bundle with `git clone ReelPilot-1.2.0.bundle ReelPilot`. Enter the folder, then set the remote with `git remote set-url origin https://github.com/YOUR-USER/ReelPilot.git`. The bundle includes the main branch and the local v1.2.0 tag.
- **Source ZIP**. Extract it, enter the folder containing package.json and run `git init -b main`, `git add .`, `git status --short`, `git commit -m "Release ReelPilot v1.2.0"` and `git remote add origin https://github.com/YOUR-USER/ReelPilot.git`. Check staged files before committing. Include the hidden .github directory and .gitignore.

Replace YOUR-USER with your GitHub account. Push the main branch with `git push -u origin main`. Then choose one release method. The upload of source alone does not add a downloadable Windows installer to Releases.

## Publish the existing local binaries

Open **Releases → Draft a new release**. Select or create tag `v1.2.0` on main. Use **ReelPilot v1.2.0** as the title and copy the corresponding CHANGELOG.md entry. Attach all four files from `dist/v1.2.0/` together. Publish when ready. Verify the release and download links from a signed-out browser. Use the release page URL for sharing.

## Build a draft with GitHub Actions

As an alternative to uploading the local binaries, push a matching version tag. The Windows workflow builds fresh archives, runs installation checks and creates a **draft**. If the bundle provided the tag, skip the first command.

```sh
git tag -a v1.2.0 -m "ReelPilot v1.2.0"
git push origin v1.2.0
```

Review the draft on GitHub before publishing. Use the checksum file from the same build as the assets. Build timestamps may change hashes. Do not mix local and CI assets. If a tag already has a release, the workflow stops instead of overwriting its downloads.

## Next version

Update the three-part version in package.json, the README download names and CHANGELOG.md. Commit and push those changes, then use a new tag such as v1.2.1. Do not reuse a published tag. The build reads the version from package.json for the runtime, launcher, archives and installer. Preserve the installer AppId and data directory for upgrades. Rotate tool versions and their verified hashes together in windows/tools.ps1.

The default build is unsigned. A trusted Authenticode release requires a publisher certificate and a separate signing step. Sign the launcher before assembling either Windows package, then sign the final installer and recompute checksums. Keep signing credentials outside the repository.

## Optional publisher sign-in

Register ReelPilot once per distributor. The Google client ID and Meta sign-in service identify the application. Each person signs in separately. Never package a signed-in installation or copy the data directory. A fresh install on another computer must show no connected accounts. The installer and portable ZIP under GitHub Releases can provide direct sign-in. A source checkout defaults to personal setup. Fork maintainers can supply their own registrations using the same variables.

The standard build includes a self-setup wizard. Publisher settings can remove developer-console work for end users. Only offer a configured release after testing with a dedicated account and obtaining the applicable platform approvals. The MIT license covers the code. Provider quotas, terms and hosting costs still apply.

### Google

1. Register a Desktop client using [the account tutorial](CONNECT.md#youtube). Enable the APIs and configure the consent screen. Complete [Google's production requirements](https://developers.google.com/identity/protocols/oauth2/policies). Google sign-in verification is separate from YouTube video privacy. [YouTube removed the blanket private-upload restriction](https://developers.google.com/youtube/data/revision_history#november-2-2026) in November 2026.
2. Set `REELPILOT_GOOGLE_CLIENT_ID` to the public desktop client ID in the build environment or as a GitHub Actions repository variable. A local source run can also read it at startup. No client secret or JSON file belongs in the repository, binary configuration or GitHub variable.
3. Test sign-in, refresh and a private upload. The public-ID flow uses [desktop OAuth with PKCE](https://developers.google.com/identity/protocols/oauth2/native-app). If your client requires a secret, retain the personal Desktop JSON setup. Never embed a private secret to make a public build work.

### Instagram

1. Set up [Meta Unified Login](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/get-started) with an Instagram Login Compatible system-user configuration. Request only required assets and permissions. Complete applicable business verification, App Review and privacy and data deletion requirements before onboarding other users.
2. Deploy only the **publisher** directory to a trusted HTTPS Node host supporting Vercel functions. Keep the desktop server, data and videos local. The function in `api/meta.mjs` handles [Meta's server-side exchange](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/authentication). It sees tokens in transit. Restrict operator access, disable logging of callback and outbound query strings, bodies, cookies and headers, and apply rate limits. Review hosting logs and retention before use.
3. On the host set `REELPILOT_META_ORIGIN` to your exact HTTPS origin without a trailing slash. Configure `META_APP_ID`, `META_CONFIG_ID`, `META_APP_SECRET` and a random private `META_VERIFY_TOKEN` there. Keep Meta secrets exclusively on that host.
4. Register the exact HTTPS URL ending in `/api/meta` for login redirects. The function also supports the webhook verification challenge with your verify token. The scheduler polls for analytics. Leave event subscriptions empty. Receiving event payloads requires a separate signature-verifying webhook handler.
5. Set only the public `REELPILOT_META_ORIGIN` on the desktop build or as a GitHub Actions repository variable. You can test a source run using the same environment variable. Login returns to 127.0.0.1 on port 4317 with a short-lived sealed ticket bound to the initiating desktop. The app connects a single approved profile automatically. For multiple profiles or a switch to a different account, choose a username within two minutes. Check the domain, account selection, cancellation, expiry and unpublished test upload before distribution.

Source archives stay unconfigured. No hosted service is deployed by the build or release workflow.
