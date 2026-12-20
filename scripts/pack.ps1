$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$manifest = Get-Content (Join-Path $root 'manifest.json') -Raw | ConvertFrom-Json
$ver = $manifest.version
$distDir = Join-Path $root 'dist'
New-Item -ItemType Directory -Force -Path $distDir | Out-Null

$zipPath = Join-Path $distDir "WindowMentorExtension-v$ver.zip"
if (Test-Path $zipPath) { Remove-Item -Force $zipPath }

$stage = Join-Path $distDir 'stage'
if (Test-Path $stage) { Remove-Item -Recurse -Force $stage }
New-Item -ItemType Directory -Force -Path $stage | Out-Null

Copy-Item (Join-Path $root 'manifest.json') $stage
Copy-Item (Join-Path $root 'LICENSE') $stage
Copy-Item -Recurse (Join-Path $root 'icons') (Join-Path $stage 'icons')
Copy-Item -Recurse (Join-Path $root 'src') (Join-Path $stage 'src')

Compress-Archive -Path (Join-Path $stage '*') -DestinationPath $zipPath -CompressionLevel Optimal
Remove-Item -Recurse -Force $stage
Write-Host "Packaged: $zipPath" -ForegroundColor Green
