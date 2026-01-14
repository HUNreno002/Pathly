# Valhalla Docker Gyorsindító Script

Write-Host "🗺️  Pathly - Valhalla Routing Engine Indítása" -ForegroundColor Cyan
Write-Host ""

# Ellenőrzés: Docker fut-e
try {
    docker --version | Out-Null
    if ($LASTEXITCODE -ne 0) {
        Write-Host "❌ Docker nincs telepítve vagy nem fut!" -ForegroundColor Red
        Write-Host "   Telepítse a Docker Desktop-ot: https://www.docker.com/products/docker-desktop" -ForegroundColor Yellow
        exit 1
    }
} catch {
    Write-Host "❌ Docker nincs telepítve vagy nem fut!" -ForegroundColor Red
    exit 1
}

# Ellenőrzés: Valhalla container létezik-e már
$existing = docker ps -a --filter "name=valhalla" --format "{{.Names}}"
if ($existing -eq "valhalla") {
    Write-Host "🔍 Valhalla container már létezik" -ForegroundColor Yellow
    
    $status = docker inspect -f '{{.State.Running}}' valhalla
    if ($status -eq "true") {
        Write-Host "✅ Valhalla már fut!" -ForegroundColor Green
        Write-Host "   URL: http://localhost:8002" -ForegroundColor Cyan
        Write-Host ""
        Write-Host "Tesztelés:" -ForegroundColor Yellow
        Write-Host "   Invoke-WebRequest -Uri 'http://localhost:8002/status'" -ForegroundColor Gray
        exit 0
    } else {
        Write-Host "🚀 Valhalla container indítása..." -ForegroundColor Yellow
        docker start valhalla
        if ($LASTEXITCODE -eq 0) {
            Write-Host "✅ Valhalla elindítva!" -ForegroundColor Green
            Write-Host "   URL: http://localhost:8002" -ForegroundColor Cyan
        } else {
            Write-Host "❌ Valhalla indítása sikertelen!" -ForegroundColor Red
            exit 1
        }
        exit 0
    }
}

# OSM adat ellenőrzése
$dataDir = Join-Path $PSScriptRoot "backend\valhalla-data"
$osmFile = Join-Path $dataDir "hungary-latest.osm.pbf"

if (-not (Test-Path $osmFile)) {
    Write-Host "📥 Magyarország OSM adatok letöltése..." -ForegroundColor Yellow
    Write-Host "   Ez egyszer kell, ~150-200 MB" -ForegroundColor Gray
    
    # Mappa létrehozása
    if (-not (Test-Path $dataDir)) {
        New-Item -ItemType Directory -Path $dataDir -Force | Out-Null
    }
    
    # Letöltés
    try {
        Invoke-WebRequest -Uri "http://download.geofabrik.de/europe/hungary-latest.osm.pbf" -OutFile $osmFile
        Write-Host "✅ OSM adatok letöltve!" -ForegroundColor Green
    } catch {
        Write-Host "❌ OSM adatok letöltése sikertelen!" -ForegroundColor Red
        Write-Host "   Próbálja meg manuálisan: http://download.geofabrik.de/europe/hungary.html" -ForegroundColor Yellow
        exit 1
    }
} else {
    Write-Host "✅ OSM adatok megvannak: $osmFile" -ForegroundColor Green
}

# Valhalla Docker container indítása
Write-Host ""
Write-Host "🚀 Valhalla Docker container indítása..." -ForegroundColor Yellow
Write-Host "   Ez az ELSŐ indításkor 10-30 percet vehet igénybe!" -ForegroundColor Yellow
Write-Host "   A Valhalla feldolgozza az OSM adatokat..." -ForegroundColor Gray
Write-Host ""

try {
    docker run -d `
        --name valhalla `
        -p 8002:8002 `
        -v "${dataDir}:/custom_files" `
        ghcr.io/gis-ops/docker-valhalla/valhalla:latest
    
    if ($LASTEXITCODE -eq 0) {
        Write-Host "✅ Valhalla container létrehozva és elindítva!" -ForegroundColor Green
        Write-Host ""
        Write-Host "⏳ VÁRJON 10-30 PERCET az első indításkor!" -ForegroundColor Yellow
        Write-Host "   A Valhalla feldolgozza az OSM adatokat..." -ForegroundColor Gray
        Write-Host ""
        Write-Host "Logok megtekintése:" -ForegroundColor Cyan
        Write-Host "   docker logs -f valhalla" -ForegroundColor Gray
        Write-Host ""
        Write-Host "Státusz ellenőrzése:" -ForegroundColor Cyan
        Write-Host "   Invoke-WebRequest -Uri 'http://localhost:8002/status'" -ForegroundColor Gray
        Write-Host ""
        Write-Host "Valhalla URL: http://localhost:8002" -ForegroundColor Green
    } else {
        Write-Host "❌ Valhalla indítása sikertelen!" -ForegroundColor Red
        exit 1
    }
} catch {
    Write-Host "❌ Hiba történt: $_" -ForegroundColor Red
    exit 1
}
