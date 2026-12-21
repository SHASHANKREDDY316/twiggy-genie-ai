$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $repoRoot

if (Test-Path "C:\Program Files\nodejs") {
  $env:Path = "C:\Program Files\nodejs;" + $env:Path
}

Write-Host "1/5 Stopping any stale containers/volumes..." -ForegroundColor Cyan
docker compose down -v

Write-Host "2/5 Building and starting db, api (4000), and web (5173)..." -ForegroundColor Cyan
docker compose up --build -d
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "3/5 Waiting for API health check at http://localhost:4000/health ..." -ForegroundColor Cyan
$ready = $false
for ($i = 0; $i -lt 30; $i++) {
  try {
    $resp = Invoke-RestMethod -Uri "http://localhost:4000/health" -TimeoutSec 2
    if ($resp.status -eq "ok") {
      $ready = $true
      break
    }
  } catch {
    Start-Sleep -Seconds 2
  }
}

if (-not $ready) {
  Write-Error "Backend did not become healthy in time. Run 'docker compose logs api' to inspect."
  exit 1
}

Write-Host "4/5 Seeding fixture restaurants, dishes, and demo user..." -ForegroundColor Cyan
docker compose exec api npm run db:seed -- --fixtures
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "5/5 Verifying Streamable HTTP MCP endpoint via mcp:demo..." -ForegroundColor Cyan
docker compose exec -e TWIGGY_BASE_URL=http://localhost:4000 api npm run mcp:demo
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "Twiggy Genie is live locally at http://localhost:5173 (MCP at http://localhost:4000/mcp)!" -ForegroundColor Green
Start-Process "http://localhost:5173"
