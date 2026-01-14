# OpenTripPlanner (OTP) – Tömegközlekedés routing

A backend tömegközlekedési útvonaltervezése az OpenTripPlannerre (OTP) támaszkodik.

Fontos: ebben a projektben OTP 2.x-et használunk, és a tömegközlekedési útvonaltervezés a **Transmodel GraphQL** API-n keresztül történik:

- `POST http://localhost:8080/otp/transmodel/v3`

Ha valahol a klasszikus REST "plan" endpointot keresnéd (`/otp/routers/default/plan`), az OTP 2.x beállítástól függően simán lehet, hogy **404** – ez itt nem hiba.

## 1) Fájlok elhelyezése

Hozd létre ezt a mappát:

- `backend/otp/graphs/default/`

Tedd bele:

- `hungary-latest.osm.pbf` (OSM kivonat)
- legalább egy GTFS zip (pl. BKK/Volán/MÁV) – pl. `bkk_gtfs.zip`
- opcionális: `router-config.json` (mintát lásd lent)

Ajánlott elnevezések:

- `backend/otp/graphs/default/hungary-latest.osm.pbf`
- `backend/otp/graphs/default/bkk_gtfs.zip`
- `backend/otp/graphs/default/router-config.json`

## 2) OTP indítása Dockerrel

Windows alatt a legegyszerűbb a mellékelt script:

```powershell
./backend/otp/start-otp.ps1
```

Ha a build közben `OutOfMemoryError: Java heap space` hibát látsz, indítsd nagyobb heap-pel:

```powershell
./backend/otp/start-otp.ps1 -HeapGb 12
```

Ehhez Docker Desktopban lehet, hogy feljebb kell venni a kiosztott memóriát is (Settings → Resources).

Leállítás:

```powershell
./backend/otp/stop-otp.ps1
```

Ha inkább kézzel indítanád, itt a Docker parancs.

A projekt `.env`-je alapból ezt várja:

```env
OTP_BASE_URL=http://localhost:8080/otp
OTP_TIMEOUT_MS=15000
```

Indítás (a repo gyökeréből):

```powershell
docker run -d --name otp -p 8080:8080 `
  -v "${PWD}\backend\otp\graphs\default:/var/opentripplanner" `
  opentripplanner/opentripplanner:latest --build --serve
```

Fontos: az `opentripplanner/opentripplanner` image entrypoint-ja mindig `/var/opentripplanner`-t használja
mint egyetlen input mappát, ezért kell a `graphs/default` tartalmát közvetlenül oda mountolni.

Fontos: ehhez szükség van Docker Desktopra. Ha nincs Dockered, akkor Java 17+ + OTP jar is működik,
de ahhoz be kell tenned egy `backend/otp/otp.jar` fájlt (a `start-otp.ps1` ezt is kezeli).

Megjegyzés: első indításnál a `--build` grafot épít, ez (GTFS+OSM mérettől függően) percekig tarthat.

## 3) Gyors ellenőrzés

OTP él-e:

- `http://localhost:8080/otp`
- GraphiQL (Transmodel): `http://localhost:8080/graphiql?flavor=transmodel`
- Transmodel GraphQL endpoint: `POST http://localhost:8080/otp/transmodel/v3` (pl. `serverInfo { version }`)

Backend health (OTP státusszal):

- `http://localhost:3000/api/routes/health`

## 4) Route API használat

A frontend `mode=transit` esetén a backend OTP-t hív:

- `POST http://localhost:3000/api/routes/calculate`

Példa body:

```json
{
  "origin": {"lat": 47.4979, "lng": 19.0402, "address": "Deák tér"},
  "destination": {"lat": 47.5186, "lng": 19.0777, "address": "Hősök tere"},
  "mode": "transit",
  "optimization": "fewest_transfers"
}
```

## 5) Tipp: GTFS időablak (gyakori "nincs útvonal" ok)

A GTFS feedek csak a saját naptárukban megadott napokon/időszakokban érvényesek.
Ha az OTP fut, de a tervezés nem ad találatot, próbálj:

- nem késő esti időpontot (pl. 08:00–18:00)
- olyan dátumot, ami a feed érvényességi tartományában van

A frontendben van „Indulás ekkor / Érkezés ekkor” időválasztó, érdemes ezzel tesztelni.

## Opcionális router-config.json

A router config a `backend/otp/router-config.json` fájlban található mintaként.
