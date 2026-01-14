# Pathly Telepítési és Konfigurációs Útmutató

Ez a dokumentum a jelenlegi Pathly felépítéshez igazodik:

- Nem-transit routing: **Valhalla** (`car`, `bike`, `pedestrian`)
- Tömegközlekedés: **OpenTripPlanner (OTP 2.x)** Transmodel **GraphQL** API-n
- Geocoding: **Nominatim**

## Gyors kezdés (fejlesztés, Windows)

### 0) Előfeltételek

- Node.js 18+ és npm
- Git
- Docker Desktop (ajánlott: Valhalla + OTP futtatásához)

### 1) Függőségek telepítése

```powershell
# repo gyökér
npm install

# backend
cd backend
npm install

# frontend
cd ..\frontend
npm install

cd ..
```

### 2) Backend .env beállítása

Ha nincs `backend/.env`, másold a példát:

```powershell
Copy-Item -Force backend/.env.example backend/.env
```

Minimum, ami tipikusan kell:

- `JWT_SECRET`
- `CORS_ORIGIN` (általában `http://localhost:5173`)
- `VALHALLA_BASE_URL` (általában `http://localhost:8002`)
- `OTP_BASE_URL` (általában `http://localhost:8080/otp`)

### 3) Valhalla indítása (car/bike/pedestrian)

```powershell
./start-valhalla.ps1
./test-valhalla.ps1
```

Részletes útmutató: [VALHALLA_SETUP.md](VALHALLA_SETUP.md)

Megjegyzés: első indításnál a Valhalla OSM feldolgozást végezhet (10–30 perc).

### 4) OpenTripPlanner indítása (transit)

Az OTP-nek kell:

- egy OSM `.pbf` (pl. `hungary-latest.osm.pbf`)
- legalább egy GTFS zip (BKK / Volán / MÁV)

Mappaszerkezet és lépések: [backend/otp/README.md](backend/otp/README.md)

Gyors indítás:

```powershell
./backend/otp/start-otp.ps1
```

Ellenőrzés:

- OTP info: `http://localhost:8080/otp`
- GraphiQL (Transmodel): `http://localhost:8080/graphiql?flavor=transmodel`
- Transmodel endpoint: `POST http://localhost:8080/otp/transmodel/v3`

### 5) App indítása

```powershell
# repo gyökérből
npm run dev
```

Elérhetőségek:

- Frontend: http://localhost:5173
- Backend: http://localhost:3000
- Health (Valhalla + OTP státusz): http://localhost:3000/api/routes/health

## Backend .env (példa, a projekthez igazítva)

Az aktuális, karbantartott példa a [backend/.env.example](backend/.env.example)-ben van.

Rövidített minta:

```env
PORT=3000
NODE_ENV=development

DATABASE_PATH=./data/pathly.db

JWT_SECRET=change-me
JWT_EXPIRES_IN=7d

VALHALLA_BASE_URL=http://localhost:8002
NOMINATIM_BASE_URL=https://nominatim.openstreetmap.org

OTP_BASE_URL=http://localhost:8080/otp
OTP_TIMEOUT_MS=15000

CORS_ORIGIN=http://localhost:5173
WS_PORT=3001
```

## Production (röviden)

```powershell
npm run build

cd backend
npm start
```

- A frontend build output: `frontend/dist`
- Reverse proxy (NGINX/Caddy) javasolt

## Hibaelhárítás

### Port already in use

```powershell
netstat -ano | findstr :3000
netstat -ano | findstr :5173
taskkill /PID <PID> /F
```

### PowerShell execution policy (ha .ps1 nem fut)

```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope Process
```

### OTP fut, de nincs útvonal

Leggyakoribb ok: a kért dátum/idő nincs benne a GTFS naptárában.
Állíts be egy nappali indulási/érkezési időt (pl. 08:00–18:00), és olyan dátumot, ami biztosan érvényes.

### Valhalla fut, de a backend mock útvonalat ad

`development` módban a backend fallbackelhet mock adatra, ha nem éri el a Valhallát.
Ellenőrizd a Valhalla státuszt: `http://localhost:8002/status`.

## Fejlesztői eszközök

Typecheck:

```powershell
cd backend
npx tsc --noEmit

cd ..\frontend
npx tsc --noEmit
```

Lint:

```powershell
cd backend
npm run lint

cd ..\frontend
npm run lint
```

## Hasznos linkek

- Valhalla: https://github.com/valhalla/valhalla
- OpenTripPlanner: https://www.opentripplanner.org/
- GTFS: https://gtfs.org/
- Nominatim: https://nominatim.org/
- Leaflet: https://leafletjs.com/
