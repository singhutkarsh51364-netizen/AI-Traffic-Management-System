# Builds the website and the API into one zip file that is ready to upload.
# It does not upload anything and does not contain passwords.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$out = Join-Path $PSScriptRoot 'output'
$app = Join-Path $out 'app'
$zip = Join-Path $out 'traffic-app.zip'

function Assert-Success($step) {
    if ($LASTEXITCODE -ne 0) { throw "$step failed. Read the messages above." }
}

if (Test-Path $app) { Remove-Item $app -Recurse -Force }
if (Test-Path $zip) { Remove-Item $zip -Force }

Push-Location (Join-Path $root 'frontend')
try {
    if (-not (Test-Path 'node_modules')) { npm.cmd ci; Assert-Success 'npm install' }
    npm.cmd run build
    Assert-Success 'Website build'
}
finally { Pop-Location }

dotnet publish (Join-Path $root 'backend\TrafficManagement.API') -c Release -o $app
Assert-Success 'API build'

# Private settings must never leave this computer
Remove-Item (Join-Path $app 'appsettings.Development.json') -ErrorAction SilentlyContinue

Copy-Item (Join-Path $root 'frontend\dist') (Join-Path $app 'wwwroot') -Recurse

# tar.exe writes zip paths that also work on Linux servers
& "$env:SystemRoot\System32\tar.exe" -a -c -f $zip -C $app .
Assert-Success 'Zip'

Write-Host "Ready: $zip"
