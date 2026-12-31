# Windows update releases

The release workflow builds a per-user NSIS installer on a version tag and creates a draft. Local builds retain the manual update link. Install the first updater-enabled release manually. Subsequent releases can be installed from Settings → About or the tray.

## One-time setup

1. Generate a password-protected key pair on a trusted machine with `pnpm tauri signer generate -w <path-outside-repo>`. Back it up offline. Existing installations trust that public key for future updates.
2. Create the GitHub Actions environment `release`. Restrict deployments to trusted release tags and protect tag creation. Store the private key file contents in the environment secret `TAURI_SIGNING_PRIVATE_KEY`, the password in `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`, and the matching public key file contents in the environment variable `UPDATER_PUBLIC_KEY`.
3. Keep the same key across releases. A replacement public key requires a migration signed with the old key or a manual reinstall. Never use the test fixtures as release credentials.

The Tauri signature covers the installer bytes and binds the advertised version. Windows Authenticode identifies the publisher to Windows and is a separate signing operation with a code-signing certificate. If enabled, sign the executable and installer with Authenticode before Tauri generates its signature and the workflow computes SHA-256. Changing even one byte afterward invalidates the update. The checksum alone cannot authenticate the publisher.

## Publishing and testing

Match the version in the package, Rust crate, Tauri config and release notes, then push the corresponding v-prefixed tag. The release environment supplies a public key and HTTPS endpoint only to release builds. A draft contains the installer, detached signature, checksum, version-specific manifest and identical `latest.json`. The installer URL in both manifests points to the exact tag. Publish as the latest stable release only after checking the draft.

Run `cargo test --locked --manifest-path src-tauri/Cargo.toml --test updates` to exercise signed downloads on loopback with a disposable test signature. The workflow repeats the same check with the draft installer, manifest and release public key before upload. The test never starts the payload. Production permits HTTPS only.

For the installer smoke test use a disposable Windows VM and a staging repository with its own key. Publish two signed versions there. Install the older one and change a setting. Disable automatic checks, restart, wait over one minute and confirm that only a manual check offers the upgrade. Disconnect the network during a check and again during a download. Try a staging installer with one byte changed. In each failure case the older app should stay usable and a manual retry should work. Restore the original signed bytes and choose **Install and restart**. Verify the new version in About, the saved setting, tray and notifications. Enable automatic checks and confirm they run after one minute and every six hours without installing unattended.
