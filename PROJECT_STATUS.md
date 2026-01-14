# Pathly - Magyar Útvonaltervező

## ✅ Projekt állapot: MVP KÉSZ (lokális futtatásra)

A Pathly egy útvonaltervező alkalmazás Magyarországra. A core funkciók működnek (autó/kerékpár/gyalog + tömegközlekedés), a production üzemeltetéshez és a valós idejű járatadatokhoz még van teendő.

## 🎯 Implementált funkciók

### ✅ Alap útvonalszámítás (SRS-FUNC-010)
- ✓ Autós útvonaltervezés (Valhalla)
- ✓ Kerékpáros útvonaltervezés (Valhalla)
- ✓ Gyalogos útvonaltervezés (Valhalla)
- ✓ Tömegközlekedési útvonaltervezés (OpenTripPlanner 2.x + GTFS, Transmodel GraphQL)

### ✅ Optimalizálási stratégiák (SRS-FUNC-011)
- ✓ Leggyorsabb útvonal (nem-transit)
- ✓ Legrövidebb útvonal (nem-transit)
- ✓ Legkevesebb átszállás (tömegközlekedés)
- ✓ Legkorábbi indulás / érkezéshez igazítás (tömegközlekedés – időválasztó)

### ✅ Alternatív útvonalak (SRS-FUNC-012)
- ✓ Több alternatív útvonal megjelenítése (max 3, nem-transit)
- ✓ Útvonalak összehasonlítása (távolság, idő, átszállások)

### 🟡 Valós idejű járatadatok (SRS-FUNC-030, 031)
- ✓ WebSocket infrastruktúra (alap)
- ⏳ BKK FUTÁR / GTFS-RT dúsítás: előkészítve, de jelenleg TODO
- Megjegyzés: a jelenlegi `/api/transit/realtime/:stopId` menetrendi adatot ad vissza (OTP-ből), nem valós idejű késéseket.

### ✅ Útvonalak mentése (SRS-FUNC-041)
- ✓ Bejelentkezett felhasználók menthetik kedvenc útvonalaikat
- ✓ Mentett útvonalak gyors betöltése
- ✓ Útvonalak szerkesztése és törlése

### ✅ Reszponzív webes design (SRS-UI-010)
- ✓ Mobile-first responsive design
- ✓ Tailwind CSS alapú modern UI
- ✓ Interaktív térképes nézet (Leaflet)

### ✅ Intuitív keresési munkafolyamat (SRS-UI-011)
- ✓ Geocoding támogatás (Nominatim)
- ✓ Autocomplete címkeresés
- ✓ Kiindulási és célpont kiválasztása térképen vagy keresés
- ✓ Helyek felcserélése egyetlen kattintással

### ✅ Tömegközlekedési UX javítások
- ✓ Időválasztó: „Indulás ekkor” / „Érkezés ekkor”
- ✓ Valós geometriák: route + per-leg polyline (nem légvonal)
- ✓ Leg-enkénti színezés, kattintásra leg/step kiemelés a térképen

### ✅ Autós speciális funkciók
- ✓ Autópályák kerülése
- ✓ Fizetős utak kerülése
- ✓ Kompok/hidak kerülése
- 🟡 Járműparaméterek (magasság/súly/tengelyterhelés): backend típusokban támogatott, UI-ban jelenleg nincs külön beállítófelület

## 🏗️ Architektúra

### Backend Gateway Pattern
```
Frontend (React + TypeScript)
         ↓ HTTP/REST
TypeScript Backend (Express)
    ├─→ Valhalla (autó/kerékpár/gyalogos routing)
  ├─→ OTP (tömegközlekedés, Transmodel GraphQL)
    └─→ Nominatim (geocoding)
```

### Backend Struktúra
```
backend/
├── src/
│   ├── database/           # SQLite adatbázis inicializálás
│   ├── middleware/         # Autentikáció, error handling
│   ├── routes/             # Express route handlers
│   │   ├── auth.routes.ts          # Regisztráció, bejelentkezés
│   │   ├── route.routes.ts         # Útvonalszámítás
│   │   ├── saved-route.routes.ts   # Mentett útvonalak
│   │   ├── geocoding.routes.ts     # Geocoding
│   │   └── transit.routes.ts       # Tömegközlekedés
│   ├── services/           # Business logic
│   │   ├── valhalla.service.ts     # Valhalla API integráció (PRIMARY)
│   │   ├── routing.service.ts      # Routing gateway
│   │   ├── transit.service.ts      # OTP/GTFS integráció
│   │   └── geocoding.service.ts    # Nominatim integráció
│   ├── websocket/          # WebSocket szerver
│   ├── types/              # TypeScript típusok
│   └── server.ts           # Fő szerver
├── valhalla-data/          # Valhalla OSM adatok
├── package.json
└── tsconfig.json
```

### Frontend
```
frontend/
├── src/
│   ├── api/                # API kliens
│   ├── components/         # React komponensek
│   │   ├── Header.tsx
│   │   ├── Layout.tsx
│   │   ├── LocationSearch.tsx
│   │   ├── MapView.tsx
│   │   ├── RouteOptions.tsx
│   │   ├── RouteResults.tsx
│   │   └── RouteSearch.tsx
│   ├── pages/              # Oldalak
│   │   ├── HomePage.tsx
│   │   ├── LoginPage.tsx
│   │   ├── RegisterPage.tsx
│   │   ├── SavedRoutesPage.tsx
│   │   └── ProfilePage.tsx
│   ├── store/              # Zustand state management
│   │   ├── authStore.ts
│   │   └── routeStore.ts
│   ├── lib/                # Utils
│   ├── types/              # TypeScript típusok
│   └── App.tsx
├── package.json
├── tailwind.config.js
└── vite.config.ts
```

## 🚀 Futtatás

### Development (Quick Start)

```powershell
# Root könyvtárból
npm run dev
```

Ez egyszerre indítja:
- Backend: http://localhost:3000
- Frontend: http://localhost:5173

### Production Build

```powershell
npm run build
cd backend
npm start
```

## 📦 Telepített csomagok

### Backend
- express, cors, helmet - Web szerver, biztonság
- jsonwebtoken, bcryptjs - Autentikáció
- sqlite3 - Adatbázis
- ws - WebSocket
- axios - HTTP kliens
- express-validator - Validáció
- typescript, ts-node, nodemon - TypeScript támogatás

### Frontend
- react, react-dom, react-router-dom - React framework
- leaflet, react-leaflet - Térképek
- zustand - State management
- @tanstack/react-query - Data fetching
- axios - HTTP kliens
- react-hook-form - Form kezelés
- lucide-react - Ikonok
- tailwindcss - CSS framework
- vite - Build tool

## 🗄️ Adatbázis Séma

### users
- id, email, password_hash, name, created_at, updated_at

### saved_routes
- id, user_id, name, origin_*, destination_*, mode, preferences, route_data, created_at

### user_preferences
- id, user_id, avoid_*, vehicle_*, default_mode, created_at, updated_at

### search_history
- id, user_id, origin_*, destination_*, mode, searched_at

## 🔐 Biztonság

- ✓ JWT token alapú autentikáció
- ✓ Bcrypt jelszó hashelés (10 rounds)
- ✓ Helmet.js security headers
- ✓ Rate limiting (100 req/15min)
- ✓ CORS védelem
- ✓ SQL injection védelem (parameterized queries)
- ✓ XSS védelem

## 🌍 Külső szolgáltatások és API-k

### Routing Engines
- **Valhalla** - http://localhost:8002 (PRIMARY: autó/kerékpár/gyalogos)
  - Docker-rel telepíthető
  - Magyarország OSM adatokkal

### Geocoding
- **Nominatim** - https://nominatim.openstreetmap.org (OSM geocoding)

### Transit
- **OpenTripPlanner** - http://localhost:8080/otp (GTFS routing tömegközlekedéshez)

### Adatok
- **BKK** - Budapest GTFS (real-time dúsítás opcionális / TODO)
- **Volánbusz** - Magyarország távolsági buszok GTFS
- **MÁV** - Vasút GTFS

## 📚 Dokumentáció

- **README.md** - Általános projekt áttekintés
- **VALHALLA_SETUP.md** - Valhalla részletes telepítési és konfigurációs útmutató
- **SETUP.md** - Általános telepítési útmutató
- **backend/.env.example** - Környezeti változók példa
- **Inline dokumentáció** - Kód kommentek

## ✅ Build állapot

- ✅ Backend build sikeres (TypeScript)
- ✅ Frontend build sikeres (Vite + React)
- ✅ Nincs TypeScript hiba
- 🟡 ESLint futtatható (nem része a buildnek)

## 🧪 Tesztelés

- 🟡 Automata tesztek: jelenleg nincs kiépített tesztcsomag a repo-ban

## 🎯 Következő lépések

1. **Dokumentáció karbantartás**: README/SETUP/OTP README folyamatos frissítése a tényleges működéshez
2. **Realtime (BKK/GTFS-RT)**: valódi késések és járatkövetés dúsítása (FUTÁR API)
3. **Production üzemeltetés**:
   - Reverse proxy (NGINX/Caddy), HTTPS
   - Konfigurációk és titkok kezelése
   - Logging/monitoring
4. **Tesztelés**: legalább API smoke tesztek (route / health / auth)

## 📞 Support

Ha bármi kérdés van, nézd meg:
- README.md - Általános áttekintés
- SETUP.md - Telepítési útmutató
- Inline kód dokumentáció

---

**Projekt státusz**: ✅ MVP KÉSZ (lokális)
**Utoljára frissítve**: 2026-01-14
**Verzió**: 1.0.0
