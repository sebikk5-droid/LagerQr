# LagerQR

Firmeninventur: **Regale → Behälter mit QR-Code → Teile**.

Nach dem Scan eines QR-Codes am Behälter siehst du den Inhalt und kannst den Bestand korrigieren.

## Funktionen

- Regale und Behälter verwalten
- Automatische QR-Codes (z. B. `BOX-A-01`) + Etikettendruck
- Kamerascanner (Handy) oder manuelle Codeeingabe
- Teileliste und Bestandskorrektur mit Historie

## Lokal starten

```bash
npm install
npm run dev
```

App auf Port **3847**: [http://localhost:3847](http://localhost:3847).

Lokal ohne `DATABASE_URL`: PGlite unter `data/local-pg`.
Mit `DATABASE_URL` + `APP_ACCESS_PIN` (siehe `.env.example`): echte Postgres.

Bei Publish in Cursor erhält die App eine eigene Postgres-Datenbank (`cursor-app.json`).
Backup: Startseite → **Backup herunterladen**.

## Deploy auf Vercel (ohne Cursor-Abo)

1. Code auf **GitHub** legen (neues Repo, Push).
2. Konto auf [vercel.com](https://vercel.com) mit GitHub verbinden → **Add New Project** → dieses Repo.
3. Kostenlose Postgres bei [neon.tech](https://neon.tech) anlegen → Connection string kopieren.
4. In Vercel → **Settings → Environment Variables**:
   - `DATABASE_URL` = Neon-URL
   - `APP_ACCESS_PIN` = starker Firmen-PIN (mind. 8 Zeichen + Buchstabe)
5. **Deploy** — Link wie `lagerqr.vercel.app`.
6. Alte Daten aus Cursor: in Cursor-App Backup laden, später Import (falls vorhanden) oder manuell neu anlegen.

## Offline / iPhone

1. App einmal **online** öffnen, einloggen und **Sync** tippen.
2. Kurz die Hauptseiten öffnen: **Regale, Bestand, Scannen, Suchen** (lädt CSS/JS in den Offline-Cache).
3. Safari → Teilen → **Zum Home-Bildschirm** (oder Chrome → Installieren).
4. Danach startet die App auch ohne Netz — mit normalem Layout, nicht nur Text.
5. Offline-Änderungen werden lokal gespeichert; später wieder **Sync**.

Daten liegen im Browser (IndexedDB) und werden mit dem Server abgeglichen.
Ohne vorherigen Online-Besuch erscheint nur die Offline-Hinweisseite.
Nach einem App-Update einmal online öffnen, damit neuer Cache greift.

## Typischer Ablauf

1. **Regale** öffnen und Regal anlegen.
2. Behälter hinzufügen — QR-Code wird vergeben.
3. Behälter öffnen → **QR anzeigen** → Etikett drucken und aufkleben.
4. Teile und Bestände erfassen.
5. In der Halle: **QR scannen** → Korrektur.

## Stack

Next.js, TypeScript, Tailwind, shadcn/ui, Postgres / PGlite, `html5-qrcode`, `qrcode.react`.
