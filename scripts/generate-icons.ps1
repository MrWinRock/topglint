# Rebuild the desktop and website icons from the editable vector mark.
$ErrorActionPreference = 'Stop'
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    $source = 'src-tauri/icons/source.svg'
    $out = 'target/topglint-icons'
    pnpm tauri icon $source -o $out
    if ($LASTEXITCODE) { throw 'Tauri icon generation failed' }
    Get-ChildItem -LiteralPath $out -File | Copy-Item -Destination 'src-tauri/icons'
    pnpm tauri icon $source -o target/web-icons -p 48 -p 180 -p 192 -p 512
    if ($LASTEXITCODE) { throw 'Website icon generation failed' }
    Copy-Item -LiteralPath $source -Destination site/public/favicon.svg
    Copy-Item -LiteralPath target/web-icons/48x48.png -Destination site/public/favicon-48.png
    Copy-Item -LiteralPath target/web-icons/180x180.png -Destination site/public/apple-touch-icon.png
    Copy-Item -LiteralPath target/web-icons/192x192.png -Destination site/public/icon-192.png
    Copy-Item -LiteralPath target/web-icons/512x512.png -Destination site/public/icon-512.png
    Copy-Item -LiteralPath target/web-icons/512x512.png -Destination site/public/og-image.png
} finally {
    Pop-Location
}
