# Security and privacy

The current release line is 1.x. Run ReelPilot on a trusted single-user PC. The local API listens only on IPv4 loopback. Local apps running as your user can access local files and data. Do not publish the server through a tunnel or expose it on your network.

Credentials are encrypted in SQLite using a separate key in the same profile. Treat both files and all backups as sensitive. Videos, titles, comments and performance data are stored locally in readable form. The installed app retains its profile when uninstalled. See README.md for the data locations and removal instructions.

Use credentials from your own developer projects. Disconnecting pauses queued posts for that account. Revoke access in Google or Meta settings if a token, developer credential or profile backup may have been exposed. Do not share sign-in callback addresses, tokens, client JSON files, unredacted console output or account screenshots.

The Google setup file is read on this PC. Its client settings remain encrypted after disconnect until you choose **Forget saved Google setup**. Setup files you downloaded separately remain on disk. Only authorize projects you recognize. Never enter a provider password into ReelPilot.

For builds configured with Meta sign-in, the service domain appears before sign-in. Its operator handles a code and token during authorization and must be trusted. Personal token setup skips the service. Grant access only to the intended asset. A system-user token may cover all shared assets even when you select only one username locally. Remove the integration from Meta Business settings to revoke it. Review Google permissions at [Google connections](https://myaccount.google.com/connections).

## Reporting an issue

For a security vulnerability, [open a private report on GitHub](https://github.com/jishnunnair/ReelPilot/security/advisories/new). Include the affected version, OS, impact and a minimal reproduction using sample data. Remove credentials, channel information and personal details.

For setup questions, see [the account guide](CONNECT.md). For data removal, follow [the deletion instructions](https://reelpilot-amber.vercel.app/delete-data). You can ask [the maintainer](https://github.com/jishnunnair) for a private contact method without sharing details publicly.
