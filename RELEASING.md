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

- **Prepared Git bundle**. If supplied alongside the source, clone the bundle with `git clone ReelPilot-1.0.0.bundle ReelPilot`. Enter the folder, then set the remote with `git remote set-url origin https://github.com/YOUR-USER/ReelPilot.git`. The bundle includes the main branch and the local v1.0.0 tag.
- **Source ZIP**. Extract it, enter the folder containing package.json and run `git init -b main`, `git add .`, `git status --short`, `git commit -m "Release ReelPilot v1.0.0"` and `git remote add origin https://github.com/YOUR-USER/ReelPilot.git`. Check staged files before committing. Include the hidden .github directory and .gitignore.

Replace YOUR-USER with your GitHub account. Push the main branch with `git push -u origin main`. Then choose one release method. The upload of source alone does not add a downloadable Windows installer to Releases.

## Publish the existing local binaries

Open **Releases → Draft a new release**. Select or create tag `v1.0.0` on main. Use **ReelPilot v1.0.0** as the title and copy the corresponding CHANGELOG.md entry. Attach all four files from `dist/v1.0.0/` together. Publish when ready. Verify the release and download links from a signed-out browser. Use the release page URL for sharing.

## Build a draft with GitHub Actions

As an alternative to uploading the local binaries, push a matching version tag. The Windows workflow builds fresh archives, runs installation checks and creates a **draft**. If the bundle provided the tag, skip the first command.

```sh
git tag -a v1.0.0 -m "ReelPilot v1.0.0"
git push origin v1.0.0
```

Review the draft on GitHub before publishing. Use the checksum file from the same build as the assets. Build timestamps may change hashes. Do not mix local and CI assets. If a tag already has a release, the workflow stops instead of overwriting its downloads.

## Next version

Update the three-part version in package.json, the README download names and CHANGELOG.md. Commit and push those changes, then use a new tag such as v1.0.1. Do not reuse a published tag. The build reads the version from package.json for the runtime, launcher, archives and installer. Preserve the installer AppId and data directory for upgrades. Rotate tool versions and their verified hashes together in windows/tools.ps1.

The default build is unsigned. A trusted Authenticode release requires a publisher certificate and a separate signing step. Sign the launcher before assembling either Windows package, then sign the final installer and recompute checksums. Keep signing credentials outside the repository.
