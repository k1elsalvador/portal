<#
  Builds and serves the K1 Portal production build locally, so you can click through the app
  the way a real deployment would behave (this is `npm run build` + `vite preview`, not the dev
  server -- it's what actually exercises the asset-preload/base-path behavior).

  This machine has no Node.js on the native Windows PATH; Node lives in WSL (installed via nvm),
  so this script shells out to WSL to run npm/vite there against this same repo checkout.

  Usage:
    .\serve-local.ps1            # serves on http://localhost:4321/
    .\serve-local.ps1 -Port 5000 # pick a different port

  Ctrl+C stops the server.
#>
param(
  [int]$Port = 4321
)

# Convert a Windows path like "C:\Projects\k1-portal" -> "/mnt/c/Projects/k1-portal" by hand rather than
# shelling out to `wsl wslpath`: passing a backslash-containing Windows path as an argument
# to wsl.exe from PowerShell mangles the backslashes before wslpath ever sees them.
$driveLetter = $PSScriptRoot.Substring(0, 1).ToLower()
$restOfPath = $PSScriptRoot.Substring(2) -replace '\\', '/'
$repoPathWsl = "/mnt/$driveLetter$restOfPath"

Write-Host "Building and starting the preview server (WSL, port $Port)..." -ForegroundColor Cyan

wsl bash "$repoPathWsl/serve-local.sh" $Port
