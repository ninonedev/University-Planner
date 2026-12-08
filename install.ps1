$ErrorActionPreference = "Stop"
$Repo = "ninonedev/University-Planner"
$Release = Invoke-RestMethod "https://api.github.com/repos/$Repo/releases/latest"
$Asset = $Release.assets | Where-Object { $_.name -eq "Uni-Planner-Windows-Setup.exe" } | Select-Object -First 1
if (-not $Asset) { throw "Could not find Uni-Planner-Windows-Setup.exe in latest release." }
$OutFile = Join-Path $env:TEMP "Uni-Planner-Windows-Setup.exe"
Write-Host "Downloading Uni Planner $($Release.tag_name)..." -ForegroundColor Cyan
Invoke-WebRequest -Uri $Asset.browser_download_url -OutFile $OutFile
Write-Host "Launching installer..." -ForegroundColor Green
Start-Process -FilePath $OutFile -Wait
