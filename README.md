<div align="center">
  <img src="src-tauri/icons/128x128.png" width="88" alt="Topglint logo" />
  <h1>Topglint</h1>
  <p>A compact island at the top of your Windows desktop for music, meetings, quick controls, and coding agents.</p>
  <p>
    <a href="https://github.com/MrWinRock/topglint/releases/latest/download/Topglint-Setup-x64.exe"><strong>Download for Windows x64</strong></a> ·
    <a href="https://github.com/MrWinRock/topglint/releases/latest/download/Topglint-Setup-x64.exe.sha256">SHA-256 checksum</a> ·
    <a href="https://github.com/MrWinRock/topglint/releases">Release notes</a> ·
    <a href="https://github.com/MrWinRock/topglint/issues">Report an issue</a>
  </p>
</div>

## Install on Windows 11

1. Download the **[Windows x64 installer](https://github.com/MrWinRock/topglint/releases/latest/download/Topglint-Setup-x64.exe)** and its [checksum](https://github.com/MrWinRock/topglint/releases/latest/download/Topglint-Setup-x64.exe.sha256). The installer is unsigned, so Windows SmartScreen may display a warning.
2. In PowerShell, open the download folder and run the command below. Compare the hash with the one in the checksum file. If they differ, stop and download both files again.
3. Run **Topglint-Setup-x64.exe**. Topglint installs for your Windows account. Open **Settings** from the system tray to choose your display, shortcuts, and startup preferences.

```powershell
Get-FileHash .\Topglint-Setup-x64.exe -Algorithm SHA256
```

**Moving from Quiera?** Disable its startup and agent integrations, then quit it before running Topglint. The apps use separate settings but share some default shortcuts. See the [migration and rollback instructions](docs/releases/v0.4.0.md).

**Updates** — Signed releases check one minute after launch and every six hours. In **Settings → About**, turn off automatic checks or check manually. Choosing **Install and restart** downloads and verifies the installer before restarting Topglint. Older and unsigned builds use **View releases** for a manual upgrade. See [release signing](docs/signed-updates.md).

## Get started

Hover over the clock to open the island. Scroll over the tab icons to move one enabled tab per gesture. The strip wraps at either end. Play a song to see media controls, or drag a file onto the island to keep it on the Shelf.

| Shortcut | Action |
| --- | --- |
| **Alt + Space** | Open the launcher. Try `notes`, `5 min`, `pomodoro`, or `clip`. |
| **Ctrl + Alt + M** | Mute or unmute the default communications microphone. |
| **Ctrl + Alt + Shift + A** | Review the oldest pending coding agent request. |

## Features

| Area | What you can do |
| --- | --- |
| Music | Control apps that use Windows media controls and follow synced lyrics. |
| Calendar and timers | Connect an iCal feed, join meetings from reminders, and keep a countdown beside the clock. |
| Notifications | Search the latest 50 alerts this session, including quiet alerts. Suppress previews from the active app or mute individual apps. Clearing history leaves Windows alerts alone. Windows controls notification sounds. |
| Notes | Write and edit local plain-text notes. Choose **+ New note** to start another, or press Escape to close the editor. |
| Launcher and clipboard | Find apps and files, calculate expressions, search the web, and reuse clipboard entries from this session. |
| Shelf | Drag files between apps or share them with a phone on the same network. QR links expire after ten minutes. |
| Controls | Switch audio devices, adjust per-app volume, and change brightness on supported displays. |
| Performance | Check CPU, memory, GPU, and network activity. Pin one reading beside the clock. GPU availability depends on the driver. |
| [Island modules](docs/modules.md) | Add world clocks and check GitHub releases or npm versions. Import JSON modules in **Settings → Tabs**. |
| Mirror | Preview your webcam before joining a call. |
| Appearance | Choose a theme, accent color, opacity, and refresh rate. Set a position per display or follow the active window. |

Read the [privacy notes](docs/privacy.md) for details about local storage and network requests.

### Coding agents

Topglint works with Claude Code, Codex, Antigravity, and OpenCode. Open **Settings → AI agents** to configure integrations. Restart OpenCode after enabling it.

Sessions are grouped by repository and worktree. Review commands and code changes, answer questions, and jump back to a terminal or VS Code. Available actions depend on the integration. See the [agent guide](docs/agents.md).

### Show build progress on the island

With Topglint running, use the PowerShell wrapper from the repository root to follow a command and open its log afterward.

```powershell
.\scripts\watch-progress.ps1 -Label 'Frontend tests' -Command pnpm -CommandArguments @('test')
```

Other tools can send UTF-8 JSON to `topglint.exe --progress`. Reuse the same `id` for each update. Include a `label` and a `state` of `running`, `succeeded`, or `failed`. Optional fields include `percent`, `detail`, and `result`.

## Build from source

Use Windows 11 x64 with the Microsoft C++ build tools, WebView2, [stable Rust](https://rustup.rs), Node.js 22, and pnpm 10. The frontend uses React and TypeScript. The desktop app uses Tauri and Rust.

```powershell
pnpm install --frozen-lockfile
pnpm tauri dev
```

### Run the checks

```powershell
pnpm test
pnpm build
cargo fmt --manifest-path src-tauri/Cargo.toml --check
cargo clippy --manifest-path src-tauri/Cargo.toml --locked --all-targets -- -D warnings
cargo test --manifest-path src-tauri/Cargo.toml --locked
```

See the [fullscreen and display test matrix](docs/checklists/island-display.md) for monitor and navigation checks. See the [Windows idle profile](docs/idle-profile.md) for the benchmark setup and measurements.

### Build the installer

Run `pnpm tauri build`. The per-user NSIS installer is written to `src-tauri/target/release/bundle/nsis/`. To regenerate the app and website icons after editing the [vector logo](src-tauri/icons/source.svg), run `.\scripts\generate-icons.ps1`.

## License and credits

Topglint is an independent project based on [Quiera](https://github.com/quierapro/quiera-island). The media player includes work adapted from Bloom. Topglint is licensed under [GPL-3.0-or-later](LICENSE). See [third-party notices](THIRD_PARTY_NOTICES.md) for attribution.
