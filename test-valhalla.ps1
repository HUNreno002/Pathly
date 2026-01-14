# Valhalla Teszt Script

Write-Host "🧪 Pathly - Valhalla Routing Engine Tesztelése" -ForegroundColor Cyan
Write-Host ""

$valhallaUrl = "http://localhost:8002"

# 1. Status Check
Write-Host "1️⃣  Status ellenőrzése..." -ForegroundColor Yellow
try {
    $status = Invoke-WebRequest -Uri "$valhallaUrl/status" -Method GET -TimeoutSec 5
    if ($status.StatusCode -eq 200) {
        Write-Host "   ✅ Valhalla fut és elérhető!" -ForegroundColor Green
    }
} catch {
    Write-Host "   ❌ Valhalla nem elérhető!" -ForegroundColor Red
    Write-Host "   Futtassa előbb: .\start-valhalla.ps1" -ForegroundColor Yellow
    exit 1
}

Write-Host ""

# 2. Teszt útvonal: Budapest Deák tér -> Hősök tere (autó)
Write-Host "2️⃣  Teszt útvonal számítása..." -ForegroundColor Yellow
Write-Host "   Budapest: Deák Ferenc tér → Hősök tere (autó)" -ForegroundColor Gray

$testRoute = @{
    locations = @(
        @{ lat = 47.4979; lon = 19.0402 }  # Deák Ferenc tér
        @{ lat = 47.5186; lon = 19.0777 }  # Hősök tere
    )
    costing = "auto"
    directions_options = @{
        units = "kilometers"
        language = "hu-HU"
        narrative = $true
    }
} | ConvertTo-Json -Depth 10

try {
    $response = Invoke-WebRequest `
        -Uri "$valhallaUrl/route" `
        -Method POST `
        -ContentType "application/json" `
        -Body $testRoute `
        -TimeoutSec 10
    
    if ($response.StatusCode -eq 200) {
        Write-Host "   ✅ Útvonal sikeresen kiszámítva!" -ForegroundColor Green
        
        $result = $response.Content | ConvertFrom-Json
        $summary = $result.trip.summary
        
        Write-Host ""
        Write-Host "   📊 Útvonal adatok:" -ForegroundColor Cyan
        Write-Host "      Távolság: $([math]::Round($summary.length, 2)) km" -ForegroundColor White
        Write-Host "      Idő: $([math]::Round($summary.time / 60, 1)) perc" -ForegroundColor White
        Write-Host "      Lépések száma: $($result.trip.legs[0].maneuvers.Count)" -ForegroundColor White
    }
} catch {
    Write-Host "   ❌ Útvonal számítása sikertelen!" -ForegroundColor Red
    Write-Host "   Hiba: $($_.Exception.Message)" -ForegroundColor Yellow
    exit 1
}

Write-Host ""

# 3. Kerékpáros útvonal teszt
Write-Host "3️⃣  Kerékpáros útvonal tesztelése..." -ForegroundColor Yellow
Write-Host "   Budapest: Deák Ferenc tér → Margitsziget (kerékpár)" -ForegroundColor Gray

$bikeRoute = @{
    locations = @(
        @{ lat = 47.4979; lon = 19.0402 }  # Deák Ferenc tér
        @{ lat = 47.5275; lon = 19.0454 }  # Margitsziget
    )
    costing = "bicycle"
    directions_options = @{
        units = "kilometers"
        language = "hu-HU"
    }
} | ConvertTo-Json -Depth 10

try {
    $response = Invoke-WebRequest `
        -Uri "$valhallaUrl/route" `
        -Method POST `
        -ContentType "application/json" `
        -Body $bikeRoute `
        -TimeoutSec 10
    
    if ($response.StatusCode -eq 200) {
        Write-Host "   ✅ Kerékpáros útvonal OK!" -ForegroundColor Green
        
        $result = $response.Content | ConvertFrom-Json
        $summary = $result.trip.summary
        
        Write-Host "      Távolság: $([math]::Round($summary.length, 2)) km" -ForegroundColor White
        Write-Host "      Idő: $([math]::Round($summary.time / 60, 1)) perc" -ForegroundColor White
    }
} catch {
    Write-Host "   ❌ Kerékpáros útvonal sikertelen!" -ForegroundColor Red
}

Write-Host ""

# 4. Gyalogos útvonal teszt
Write-Host "4️⃣  Gyalogos útvonal tesztelése..." -ForegroundColor Yellow
Write-Host "   Budapest: Oktogon → Operaház (gyalogos)" -ForegroundColor Gray

$walkRoute = @{
    locations = @(
        @{ lat = 47.5058; lon = 19.0628 }  # Oktogon
        @{ lat = 47.5029; lon = 19.0586 }  # Operaház
    )
    costing = "pedestrian"
    directions_options = @{
        units = "kilometers"
        language = "hu-HU"
    }
} | ConvertTo-Json -Depth 10

try {
    $response = Invoke-WebRequest `
        -Uri "$valhallaUrl/route" `
        -Method POST `
        -ContentType "application/json" `
        -Body $walkRoute `
        -TimeoutSec 10
    
    if ($response.StatusCode -eq 200) {
        Write-Host "   ✅ Gyalogos útvonal OK!" -ForegroundColor Green
        
        $result = $response.Content | ConvertFrom-Json
        $summary = $result.trip.summary
        
        Write-Host "      Távolság: $([math]::Round($summary.length * 1000, 0)) méter" -ForegroundColor White
        Write-Host "      Idő: $([math]::Round($summary.time / 60, 1)) perc" -ForegroundColor White
    }
} catch {
    Write-Host "   ❌ Gyalogos útvonal sikertelen!" -ForegroundColor Red
}

Write-Host ""
Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Cyan
Write-Host "✅ Valhalla tesztelés befejezve!" -ForegroundColor Green
Write-Host ""
Write-Host "📝 Következő lépések:" -ForegroundColor Yellow
Write-Host "   1. Indítsa el a backend-et: cd backend && npm run dev" -ForegroundColor Gray
Write-Host "   2. Indítsa el a frontend-et: cd frontend && npm run dev" -ForegroundColor Gray
Write-Host "   3. Nyissa meg: http://localhost:5173" -ForegroundColor Gray
Write-Host ""
