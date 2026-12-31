# Topglint desktop privacy

Topglint runs locally without an account or telemetry. Preferences, calendar URLs, Shelf paths and the launcher index stay on your PC. Clipboard history is held in memory for the session. Avoid sharing logs or settings that contain private information.

- [Island modules](modules.md) are stored in the local WebView and excluded from settings backups. World clocks stay offline. Selecting **Check** sends the displayed repository or package name to GitHub or npm without account credentials. These services can see your network address. Remove a module in **Settings → Tabs**.
- Quick notes are plain text in the island’s local WebView storage. They persist across restarts on this device. Topglint does not upload or log their text. Use **Delete** and confirm to remove a note. If storage fails, unsaved edits remain available only until the WebView closes.
- Synced lyrics send track metadata to LRCLIB. Optional word timing uses NetEase. Turn off synchronized lyrics in Music settings to disable those lookups.
- Calendar subscriptions contact the address you provide. Weather requests use the location you configure.
- Phone sharing and remote agent replies use a local network connection. Share QR codes only with the intended recipient. Disable agent integrations before uninstalling to remove their hooks.
- Opening websites, search results, meeting links, and GitHub releases contacts those sites. Updater-enabled builds contact GitHub for automatic version checks. Turn them off in Settings → About. Installation always requires your choice.
