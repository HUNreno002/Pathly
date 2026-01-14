# Pathly Valhalla Telepítési Útmutató

## Áttekintés

A Pathly útvonaltervező **Valhalla** routing engine-t használ autós, kerékpáros és gyalogos útvonalak számításához. Ez a dokumentum részletezi a Valhalla telepítését és konfigurálását.

## Architektúra

```
Frontend (React)
    ↓
TypeScript Backend (Express)
    ├─→ Valhalla (autó/kerékpár/gyalogos)
    ├─→ OTP (tömegközlekedés)
    └─→ Nominatim (geocoding)
```

## Valhalla Telepítése Docker-rel (Ajánlott)

### 1. Magyarország OSM Adat Letöltése

A Valhalla Magyarország térképadatait használja:

```powershell
# Hozzon létre adatmappát
mkdir -p backend/valhalla-data
cd backend/valhalla-data

# Töltse le Magyarország OSM adatokat
Invoke-WebRequest -Uri "http://download.geofabrik.de/europe/hungary-latest.osm.pbf" -OutFile "hungary-latest.osm.pbf"
```

### 2. Valhalla Docker Container Indítása

```powershell
# Valhalla futtatása Docker-rel
docker run -d `
  --name valhalla `
  -p 8002:8002 `
  -v ${PWD}/backend/valhalla-data:/custom_files `
  ghcr.io/gis-ops/docker-valhalla/valhalla:latest
```

A container automatikusan:
1. Feldolgozza az OSM adatokat
2. Létrehozza a routing gráfot
3. Elindítja a Valhalla szervert a 8002-es porton

**Megjegyzés:** Az első indítás 10-30 percet vehet igénybe az adatok feldolgozása miatt.

### 3. Valhalla Tesztelése

Ellenőrizze, hogy a Valhalla fut:

```powershell
# Status ellenőrzés
Invoke-WebRequest -Uri "http://localhost:8002/status" -Method GET

# Teszt route számítás (Budapest Deák tér -> Hősök tere)
$body = @{
    locations = @(
        @{ lat = 47.4979; lon = 19.0402 },
        @{ lat = 47.5186; lon = 19.0777 }
    )
    costing = "auto"
    directions_options = @{
        units = "kilometers"
        language = "hu-HU"
    }
} | ConvertTo-Json -Depth 10

Invoke-WebRequest -Uri "http://localhost:8002/route" `
    -Method POST `
    -ContentType "application/json" `
    -Body $body
```

## Valhalla Konfigurálása a Backend-ben

### 1. Environment Változók

A `backend/.env` fájlban már be van állítva:

```env
# Valhalla (PRIMARY) - car/bike/pedestrian routing
VALHALLA_BASE_URL=http://localhost:8002
```

### 2. Backend Service Struktúra

```
backend/src/services/
├── valhalla.service.ts      # Valhalla API integráció
├── routing.service.ts        # Routing gateway (Valhallát használja)
├── transit.service.ts        # OTP integráció (tömegközlekedés)
└── geocoding.service.ts      # Nominatim geocoding
```

## Valhalla Costing (Útvonalszámítási) Módok

A Valhalla a következő közlekedési módokat támogatja:

| Pathly Mode | Valhalla Costing | Leírás |
|-------------|------------------|---------|
| `car` | `auto` | Személyautó routing |
| `motorcycle` | `motorcycle` | Motor routing |
| `bike` | `bicycle` | Kerékpár routing |
| `pedestrian` | `pedestrian` | Gyalogos routing |
| `scooter` | `motor_scooter` | Robogó routing |

## Valhalla Costing Options

### Autós/Motoros Opciók

```typescript
{
  auto: {
    use_highways: 1,      // 0 = kerülje az autópályákat
    use_tolls: 1,         // 0 = kerülje a fizetős utakat
    use_ferry: 1,         // 0 = kerülje a kompokat
    shortest: false,      // true = legrövidebb út (nem leggyorsabb)
    
    // Jármű megkötések (teherautókhoz)
    height: 4.0,          // méter
    weight: 10.0,         // tonna
    axle_load: 5.0        // tonna/tengely
  }
}
```

### Kerékpár Opciók

```typescript
{
  bicycle: {
    bicycle_type: "Road",  // "Road", "Hybrid", "Mountain", "Cross"
    use_roads: 0.5,        // 0-1, mennyire preferálja az utakat
    use_hills: 0.5         // 0-1, domborzat kerülése
  }
}
```

### Gyalogos Opciók

```typescript
{
  pedestrian: {
    walking_speed: 5.1,    // km/h
    walkway_factor: 1.0,   // járdák preferenciája
    sidewalk_factor: 1.0,  // járdaszegélyek
    use_ferry: 1           // kompok használata
  }
}
```

## API Példák

### Útvonal Számítás (Frontend → Backend → Valhalla)

**Frontend Request:**
```typescript
// POST http://localhost:3000/api/routes/calculate
{
  "origin": {
    "lat": 47.4979,
    "lng": 19.0402,
    "address": "Budapest, Deák Ferenc tér"
  },
  "destination": {
    "lat": 47.5186,
    "lng": 19.0777,
    "address": "Budapest, Hősök tere"
  },
  "mode": "car",
  "alternatives": 3,
  "optimization": "fastest",
  "avoid_highways": false,
  "avoid_tolls": false,
  "avoid_ferries": false
}
```

**Backend → Valhalla Request:**
```json
{
  "locations": [
    { "lat": 47.4979, "lon": 19.0402 },
    { "lat": 47.5186, "lon": 19.0777 }
  ],
  "costing": "auto",
  "costing_options": {
    "auto": {
      "use_highways": 1,
      "use_tolls": 1,
      "use_ferry": 1
    }
  },
  "directions_options": {
    "units": "kilometers",
    "language": "hu-HU",
    "narrative": true
  },
  "alternates": 3
}
```

**Valhalla → Backend Response:**
A Valhalla válasz a `valhalla.service.ts`-ben átalakításra kerül a Pathly standard formátumra.

## Valhalla Optimalizálás

### Memory Beállítások

Ha nagy területet (pl. egész Európa) szeretne használni, növelje a Docker memóriát:

```powershell
docker run -d `
  --name valhalla `
  -p 8002:8002 `
  -m 8g `
  --memory-swap 12g `
  -v ${PWD}/backend/valhalla-data:/custom_files `
  ghcr.io/gis-ops/docker-valhalla/valhalla:latest
```

### Tile-ok Előkészítése (Nagyobb Térképekhez)

```powershell
# Valhalla tiles építése manuálisan
docker exec -it valhalla valhalla_build_tiles `
  -c /custom_files/valhalla.json `
  /custom_files/hungary-latest.osm.pbf
```

## Hibaelhárítás

### Valhalla nem válaszol

```powershell
# Ellenőrizze a container státuszát
docker ps -a | Select-String valhalla

# Nézze meg a logokat
docker logs valhalla

# Újraindítás
docker restart valhalla
```

### "No route found" hibák

1. Ellenőrizze, hogy a koordináták Magyarországon belül vannak
2. Győződjön meg róla, hogy az OSM adat naprakész
3. Ellenőrizze a costing paramétereket (túl szigorú megkötések)

### Lassú válaszidők

1. Növelje a Docker memóriát
2. Használjon SSD-t az OSM adatokhoz
3. Csökkentse az `alternates` számát

## Alternatív Telepítés (Natív)

Ha Docker helyett natívan szeretné futtatni a Valhallát:

### Ubuntu/Debian

```bash
sudo apt-get install valhalla-bin valhalla-dev
valhalla_build_tiles -c valhalla.json hungary-latest.osm.pbf
valhalla_service valhalla.json 1
```

### macOS

```bash
brew install valhalla
valhalla_build_tiles -c valhalla.json hungary-latest.osm.pbf
valhalla_service valhalla.json 1
```

### Windows

Windows-ra nincs hivatalos natív támogatás, használja a Docker verziót.

## Tovább Fejlesztési Lehetőségek

### 1. Valós Idejű Forgalmi Adatok

A Valhalla támogatja a live traffic integrációt. Szükséges:
- Traffic feed API (pl. TomTom, HERE)
- `valhalla.service.ts` bővítése traffic_updates paraméterrel

### 2. Izokrón Térképek

A Valhalla képes izokrón térképek generálására (pl. "30 perc autóval elérhető terület"):

```typescript
// Isochrone API példa
POST /isochrone
{
  "locations": [{ "lat": 47.4979, "lon": 19.0402 }],
  "costing": "auto",
  "contours": [
    { "time": 10 },
    { "time": 20 },
    { "time": 30 }
  ]
}
```

### 3. Matrix API (Több Pont Közötti Távolságok)

Hasznos csomagkézbesítési optimalizációhoz:

```typescript
POST /sources_to_targets
{
  "sources": [
    { "lat": 47.4979, "lon": 19.0402 },
    { "lat": 47.5186, "lon": 19.0777 }
  ],
  "targets": [
    { "lat": 47.4800, "lon": 19.0600 },
    { "lat": 47.5000, "lon": 19.1000 }
  ],
  "costing": "auto"
}
```

## Kapcsolódó Dokumentáció

- [Valhalla API Dokumentáció](https://valhalla.github.io/valhalla/api/)
- [Valhalla GitHub](https://github.com/valhalla/valhalla)
- [Docker Valhalla](https://github.com/gis-ops/docker-valhalla)
- [OSM Hungary Download](http://download.geofabrik.de/europe/hungary.html)

## Támogatás

Kérdések vagy problémák esetén:
1. Ellenőrizze a [Valhalla GitHub Issues](https://github.com/valhalla/valhalla/issues)-t
2. Nézze meg a Pathly projekt dokumentációját
3. Ellenőrizze a Docker container logokat
