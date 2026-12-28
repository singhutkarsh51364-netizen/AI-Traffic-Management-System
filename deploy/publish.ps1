# Makes two files that are ready to upload to a web host:
#   traffic-app.zip       the website and the API
#   traffic-database.sql  the tables and the reported accident places
# It does not upload anything, does not read your database, and the files do not
# contain passwords.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$out = Join-Path $PSScriptRoot 'output'
$app = Join-Path $out 'app'
$zip = Join-Path $out 'traffic-app.zip'
$sql = Join-Path $out 'traffic-database.sql'
$api = Join-Path $root 'backend\TrafficManagement.API'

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

dotnet publish $api -c Release -o $app
Assert-Success 'API build'

# Private settings must never leave this computer
Remove-Item (Join-Path $app 'appsettings.Development.json') -ErrorAction SilentlyContinue

Copy-Item (Join-Path $root 'frontend\dist') (Join-Path $app 'wwwroot') -Recurse

# tar.exe writes zip paths that also work on Linux servers
& "$env:SystemRoot\System32\tar.exe" -a -c -f $zip -C $app (Get-ChildItem $app).Name
Assert-Success 'Zip'

# The script adds only the tables and rows that are missing. It also takes the
# made-up DEMO roads off the online map, without deleting them.
$tables = Join-Path $out 'tables.sql'
dotnet ef migrations script --idempotent --project $api --configuration Release -o $tables
Assert-Success 'Database script'
$parts = @($tables) + @('real-places.sql', 'hide-demo-roads.sql' |
    ForEach-Object { Join-Path $root "database\$_" })
$text = "SET QUOTED_IDENTIFIER ON;`r`nSET ANSI_NULLS ON;`r`nGO`r`n"
foreach ($part in $parts) {
    # The host has already chosen the database, so leave out the USE line
    $text += ([IO.File]::ReadAllText($part) -replace '(?m)^USE TrafficManagementDB;\r?\nGO\r?\n', '') + "`r`nGO`r`n"
}
[IO.File]::WriteAllText($sql, $text, (New-Object Text.UTF8Encoding $true))
Remove-Item $tables

Write-Host "Ready: $zip"
Write-Host "Ready: $sql"
