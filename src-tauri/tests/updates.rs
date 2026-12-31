// Exercise Tauri's real manifest reader, downloader and verifier without running an installer.
use std::io::{BufRead, BufReader, Write};
use std::net::TcpListener;
use std::time::Duration;
use tauri::test::{mock_builder, mock_context, noop_assets};
use tauri_plugin_updater::UpdaterExt;

// Release CI reruns this test using the exact installer and manifest destined
// for the draft. Only the transport URL is replaced with a loopback address.
fn artifacts() -> (String, serde_json::Value, Vec<u8>) {
    if let Some(dir) = std::env::var_os("TOPGLINT_UPDATE_ARTIFACTS") {
        let dir = std::path::PathBuf::from(dir);
        let config: serde_json::Value =
            serde_json::from_slice(&std::fs::read(dir.join("updater.json")).unwrap()).unwrap();
        let updater = &config["plugins"]["updater"];
        assert_eq!(updater["requireSignedVersion"], true);
        let key = updater["pubkey"].as_str().unwrap().to_owned();
        let manifest: serde_json::Value =
            serde_json::from_slice(&std::fs::read(dir.join("latest.json")).unwrap()).unwrap();
        let repo = std::env::var("GITHUB_REPOSITORY").unwrap();
        let version = env!("CARGO_PKG_VERSION");
        assert_eq!(manifest["version"], version);
        assert_eq!(
            updater["endpoints"][0],
            format!("https://github.com/{repo}/releases/latest/download/latest.json")
        );
        assert_eq!(
            manifest["platforms"]["windows-x86_64"]["url"],
            format!(
                "https://github.com/{repo}/releases/download/v{version}/Topglint-Setup-x64.exe"
            )
        );
        return (
            key,
            manifest,
            std::fs::read(dir.join("Topglint-Setup-x64.exe")).unwrap(),
        );
    }
    (
        include_str!("fixtures/update.pub").trim().to_owned(),
        serde_json::json!({
            "version": "99.0.0",
            "platforms": { "windows-x86_64": {
                "signature": include_str!("fixtures/update.sig").trim()
            }}
        }),
        b"Topglint test payload".to_vec(),
    )
}

#[test]
fn upgrade_requires_a_complete_signed_download_and_recovers_after_failure() {
    let server = TcpListener::bind("127.0.0.1:0").unwrap();
    let base = format!("http://{}", server.local_addr().unwrap());
    let (key, mut manifest, payload) = artifacts();
    manifest["platforms"]["windows-x86_64"]["url"] = format!("{base}/setup.exe").into();
    let expected = manifest["version"].as_str().unwrap().to_owned();
    let mut context = mock_context(noop_assets());
    context.package_info_mut().version = "0.0.0".parse().unwrap();
    context.config_mut().plugins.0.insert(
        "updater".into(),
        serde_json::json!({
            "endpoints": [format!("{base}/latest.json")],
            "dangerousInsecureTransportProtocol": true,
            "requireSignedVersion": true,
            "pubkey": key,
        }),
    );
    let app = mock_builder()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .build(context)
        .unwrap();
    let updater = app
        .updater_builder()
        .no_proxy()
        .timeout(Duration::from_secs(5))
        .target("windows-x86_64")
        .build()
        .unwrap();
    let manifest = manifest.to_string();
    let worker = std::thread::spawn(move || {
        for (body, length) in [
            (manifest.as_bytes(), manifest.len()),
            (b"invalid".as_slice(), 7),
            (b"partial".as_slice(), payload.len()),
            (payload.as_slice(), payload.len()),
        ] {
            let (mut stream, _) = server.accept().unwrap();
            stream
                .set_read_timeout(Some(Duration::from_secs(5)))
                .unwrap();
            for line in BufReader::new(&stream).lines() {
                if line.unwrap().is_empty() {
                    break;
                }
            }
            write!(
                stream,
                "HTTP/1.1 200 OK\r\nContent-Length: {length}\r\nConnection: close\r\n\r\n"
            )
            .unwrap();
            stream.write_all(body).unwrap();
        }
        payload
    });
    tauri::async_runtime::block_on(async {
        let update = updater.check().await.unwrap().unwrap();
        assert_eq!(update.version, expected);
        let download = || update.download(|_, _| {}, || {});
        assert!(download().await.is_err(), "invalid signature accepted");
        assert!(download().await.is_err(), "truncated response accepted");
        let verified = download().await.unwrap();
        assert_eq!(verified, worker.join().unwrap());
        assert!(updater.check().await.is_err(), "offline check succeeded");
    });
}
