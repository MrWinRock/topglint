fn main() {
    // The mock Tauri app links TaskDialogIndirect, which needs Common Controls v6.
    if std::env::var("TARGET").is_ok_and(|target| target.ends_with("windows-msvc")) {
        let root = std::env::var("CARGO_MANIFEST_DIR").unwrap();
        println!("cargo:rerun-if-changed=tests/windows.manifest");
        println!("cargo:rustc-link-arg-tests=/MANIFEST:EMBED");
        println!("cargo:rustc-link-arg-tests=/MANIFESTINPUT:{root}/tests/windows.manifest");
    }
    tauri_build::build()
}
