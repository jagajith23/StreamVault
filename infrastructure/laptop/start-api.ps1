# Windows version of start-api.sh: runs the backend in production mode on port 4000.
# Reads the repo's .env.local like `npm run dev:backend` does.
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..\..\backend')
$env:NODE_ENV = 'production'
if (-not $env:PORT) { $env:PORT = '4000' }
# Restart if it stops, so a crash doesn't leave the app dead until you notice
while ($true) {
  bun src/index.ts
  Write-Host "Backend stopped (exit $LASTEXITCODE). Restarting in 5 s..."
  Start-Sleep -Seconds 5
}
