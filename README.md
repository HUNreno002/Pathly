# Pathly – Magyar útvonaltervező (Valhalla + OpenTripPlanner)

Magyarországra célzott útvonaltervező webapp autóval, kerékpárral, gyalog és tömegközlekedéssel.

## Funkciók (aktuális)

- Útvonalszámítás: `car`, `bike`, `pedestrian` (Valhalla) + `transit` (OpenTripPlanner)
- Alternatív útvonalak (nem-transit módban): `alternatives` 0–3
- Autós kerülések: autópálya / fizetős utak / kompok
- Tömegközlekedésnél időválasztás: indulás ekkor / érkezés ekkor
- Tömegközlekedési geometriák: valós vonalvezetés (nem légvonal), leg-enként színezve; kattintásra leg/step kiemelés a térképen
- Geocoding: Nominatim alapú címkeresés
- Útvonal mentés + autentikáció (JWT + SQLite)

## Korlátozások / megjegyzések

- BKK GTFS-RT (valós idejű) dúsítás: a kódban elő van készítve, de jelenleg TODO (az API most menetrendi időket ad vissza).
- Tömegközlekedés „optimalizálás” jelenleg az útvonalak rendezése (pl. legkevesebb átszállás), a keresési paraméterek finomhangolása későbbi bővítés.
- Ha a Valhalla nem elérhető, `development` módban a backend mock útvonalra fallbackel.

## Tech stack

- Backend: Node.js + Express + TypeScript, SQLite
- Frontend: React + Vite + TypeScript + Tailwind, Zustand, React Query
- Térkép: Leaflet / React-Leaflet
- Routing: Valhalla (car/bike/walk), OpenTripPlanner (transit), Nominatim (geocoding)

## Gyors indítás (Windows)

Előfeltételek: Node.js 18+, Git, Docker Desktop (Valhalla + OTP miatt ajánlott).

### 1) Telepítés

```powershell
git clone <repo-url>
cd pathly2

npm install
cd backend; npm install
cd ..\frontend; npm install
cd ..
```

### 2) Backend környezeti változók

Ha nincs [backend/.env](backend/.env), másold az example-t:

```powershell
Copy-Item -Force backend/.env.example backend/.env
```

Fontosabb értékek:

- `PORT` (alap: 3000)
- `CORS_ORIGIN` (alap: http://localhost:5173)
- `VALHALLA_BASE_URL` (alap: http://localhost:8002)
- `OTP_BASE_URL` (alap: http://localhost:8080/otp)

### 3) Valhalla indítása (car/bike/pedestrian)

```powershell
./start-valhalla.ps1
./test-valhalla.ps1
```

Részletek: [VALHALLA_SETUP.md](VALHALLA_SETUP.md)

### 4) OpenTripPlanner (tömegközlekedés)

Az OTP-hez kell OSM + legalább 1 GTFS zip. Lépések és mappaszerkezet: [backend/otp/README.md](backend/otp/README.md)

Gyors indítás:

```powershell
./backend/otp/start-otp.ps1
```

### 5) App futtatása

```powershell
# a repo gyökeréből
npm run dev
```

- Backend: http://localhost:3000
- Frontend: http://localhost:5173
- Health (Valhalla + OTP): http://localhost:3000/api/routes/health

## API (röviden)

### Auth

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`

### Útvonal

- `POST /api/routes/calculate`
- `GET /api/routes/health`

Kérés példa (autó):

```json
{
  "origin": {"lat": 47.4979, "lng": 19.0402, "address": "Deák tér"},
  "destination": {"lat": 47.5186, "lng": 19.0777, "address": "Hősök tere"},
  "mode": "car",
  "optimization": "fastest",
  "alternatives": 2,
  "avoid_highways": false,
  "avoid_tolls": false,
  "avoid_ferries": false
}
```

Kérés példa (tömegközlekedés, idővel):

```json
{
  "origin": {"lat": 47.4979, "lng": 19.0402, "address": "Deák tér"},
  "destination": {"lat": 47.5186, "lng": 19.0777, "address": "Hősök tere"},
  "mode": "transit",
  "optimization": "fewest_transfers",
  "alternatives": 2,
  "departure_time": "2026-01-14T12:00:00.000Z"
}
```

### Transit (OTP-alapú)

- `GET /api/transit/stops/nearby?lat=...&lng=...&radius=500`
- `GET /api/transit/stops/:stopId/stoptimes?timeRange=7200`
- `GET /api/transit/realtime/:stopId` (jelenleg menetrendi adatok)

## Troubleshooting

- Port ütközés (pl. 3000/5173): állítsd át a `PORT`/`CORS_ORIGIN` értékeket a [backend/.env](backend/.env)-ben.
- OTP „nincs találat” sokszor csak időablak: állíts olyan indulási/érkezési időt, ami benne van a GTFS naptárában.
- Valhalla első indulás lassú: az OSM feldolgozás 10–30 perc is lehet.

## További dokumentáció

- [SETUP.md](SETUP.md)
- [VALHALLA_SETUP.md](VALHALLA_SETUP.md)
- [backend/otp/README.md](backend/otp/README.md)
