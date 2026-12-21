$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $repoRoot

if (Test-Path "C:\Program Files\nodejs") {
  $env:Path = "C:\Program Files\nodejs;" + $env:Path
}

Write-Host "1/6 Stopping any stale Docker containers/volumes..." -ForegroundColor Cyan
docker compose down -v

Write-Host "2/6 Building and starting db, api (4000), and web (5173)..." -ForegroundColor Cyan
docker compose up --build -d
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "3/6 Waiting for API health check at http://localhost:4000/health ..." -ForegroundColor Cyan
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

Write-Host "4/6 Seeding fixture restaurants, dishes, and demo user..." -ForegroundColor Cyan
docker compose exec api npx tsx prisma/seed.ts --fixtures
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "5/6 Verifying seeded catalogue via /health ..." -ForegroundColor Cyan
$healthAfter = Invoke-RestMethod -Uri "http://localhost:5173/health" -TimeoutSec 5
Write-Host ("Health status: {0}, restaurants: {1}, dishes: {2}" -f $healthAfter.status, $healthAfter.catalogue.restaurants, $healthAfter.catalogue.dishes) -ForegroundColor Yellow
if ([int]$healthAfter.catalogue.restaurants -le 0) {
  Write-Error "Catalogue still has 0 restaurants! Check if an older non-Docker server is occupying port 5173 or 4000."
  exit 1
}

Write-Host "6/6 Verifying Streamable HTTP MCP endpoint via mcp:demo..." -ForegroundColor Cyan
docker compose exec -e TWIGGY_BASE_URL=http://localhost:4000 api npm run mcp:demo
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "Twiggy Genie is live locally at http://localhost:5173 (MCP at http://localhost:4000/mcp)!" -ForegroundColor Green
Start-Process "http://localhost:5173"
