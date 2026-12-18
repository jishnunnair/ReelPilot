# Contributing to ReelPilot

Start with Node.js 24 or newer. No npm install is needed. Use a separate working copy and an empty data directory. A server starts its queue immediately.

1. Create a branch for one focused change.
2. Run `npm test`, then `node server.js`. Open the localhost address printed by the server.
3. Check disconnected draft creation with the sample clip. Keep platform calls mocked in automated tests. Include a regression test for any scheduler, login or upload behavior change.
4. For packaging changes, follow [RELEASING.md](RELEASING.md) on Windows. Update the explicit file lists in `windows/build.ps1` when introducing source or runtime assets.
5. Update user-facing instructions, especially the headings in CONNECT.md, which the in-app guide also reads. Open a pull request that describes the change, tests and known gaps.

Never include your data directory, real credentials, private media or identifiable analytics. Contributions use the MIT license. Follow [SECURITY.md](SECURITY.md) for sensitive issues.
