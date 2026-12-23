# First independent Windows release

**Topglint** · **Version — 0.4.0** · **Baseline — Quiera v0.3.6**

*Music, meetings, and quick controls at the top of your screen.*

## 1. Product

Topglint is the independent successor to the Windows community build of Quiera. Keep the original repository and its releases available for existing installations.

## 2. Prepare the independent project

- [x] Create the standalone repository `MrWinRock/topglint`. Preserve commit history. Push the reviewed main branch first and leave historical release tags in the original repository. Keep the original repository available for existing downloads.
- [x] Credit Quiera in About and link upstream in the README. Preserve the GPL license, existing attribution and third-party notices. Review rights to icons and artwork before reuse.
- [x] Give the app its own identity, `io.github.mrwinrock.topglint`, `topglint.exe`, a new icon, publisher, install folder, startup entry, shortcuts and uninstall record. Check Rust package and binary names, frontend metadata, Tauri config and lockfiles.
- [x] Audit settings paths, single-instance handling, IPC names, agent hooks, progress scripts and global shortcuts. Keep private data separate. Start with fresh settings and leave Quiera data intact. Tell users to quit Quiera and disable its startup and agent integrations before enabling the new ones.
- [x] Update the tray, welcome screen, About, phone pages, installer notice, privacy information, site and support links. Check existing Scoop and WinGet manifests before promoting either channel. Keep historical release notes intact.

## 3. Build and test 0.4.0

Use the next minor version for the identity and installation change. Keep the feature set close to 0.3.6. Reserve 0.4.1 for fixes and 1.0 for a stable settings format and a proven upgrade path.

- [x] Keep the current English, per-user NSIS installer for Windows 11 x64. Keep manual updates. Point Settings → About to the new releases page. Leave updater artifacts disabled.
- [x] Align `package.json`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock` and `src-tauri/tauri.conf.json` at 0.4.0. Add `docs/releases/v0.4.0.md` with installation, migration, signing status, known issues and rollback instructions.
- [x] Before pushing a tag, change `.github/workflows/release.yml` to validate versions and notes, use the renamed NSIS output everywhere, and create a **draft** release. Verify the actual build filename. Keep Authenticode signing separate from updater signing. Compute SHA-256 after any signing.
- [x] Run `pnpm install --frozen-lockfile`, `pnpm test`, `pnpm build`, then `cargo test` and `cargo clippy --all-targets -- -D warnings` in `src-tauri`. Run `pnpm tauri build` from the root.
- [ ] Test a local candidate first. Tag the reviewed commit `v0.4.0` in the new repository only. Download the draft assets and verify the hash with `Get-FileHash .\Topglint-Setup-x64.exe -Algorithm SHA256`. Test that exact executable before publication.

| Scenario | Pass criteria |
| --- | --- |
| Clean Windows 11 x64 standard account | Install, launch, tray, startup after sign-in and uninstall work. Record any WebView2 prerequisite prompts. |
| Quiera 0.3.6 installed but closed | Separate app entries and settings. Removing either app leaves the other usable. No hooks or shortcuts are silently replaced. |
| Everyday use | Test media, scrolling over volume sliders, launcher, timer, display switching, agent prompts and the release link. |
| Reinstall and upgrade | Reinstall preserves preferences without duplicate entries. Test an internal higher-version build over 0.4.0 before shipping the first patch. |

## 4. Publish and recover

- [ ] Publish the tested draft with `Topglint-Setup-x64.exe` and `Topglint-Setup-x64.exe.sha256`. If unsigned, disclose the possible SmartScreen warning. Confirm the tagged source is accessible.
- [ ] Verify the README and website download through `releases/latest/download/Topglint-Setup-x64.exe` after publication. Link existing users to the migration instructions.
- [ ] If installation fails, pause promotion and document the issue. Users can quit the new app, disable its integrations, uninstall it and reopen Quiera. Ship a corrected build under a new patch tag.
