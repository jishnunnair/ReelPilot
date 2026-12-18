# Security and privacy

The current release line is 1.x. Run ReelPilot on a trusted single-user PC. The local API listens only on IPv4 loopback. Local apps running as your user can access local files and data. Do not publish the server through a tunnel or expose it on your network.

Credentials are encrypted in SQLite using a separate key in the same profile. Treat both files and all backups as sensitive. Videos, titles, comments and performance data are stored locally in readable form. The installed app retains its profile when uninstalled. See README.md for the data locations and removal instructions.

Use credentials from your own developer projects. Disconnecting pauses queued posts for that account. Revoke access in Google or Meta settings if a token, developer credential or profile backup may have been exposed. Do not share sign-in callback addresses, tokens, client JSON files, unredacted console output or account screenshots.

## Reporting an issue

Use the repository’s private vulnerability reporting feature if enabled. Otherwise, contact the repository owner privately or open a public issue asking for a private contact method without revealing the details. Include the affected version, OS, impact and a minimal reproduction using sample data.
