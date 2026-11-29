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

Lokal: Daten in PGlite mit Beispiellager. Nach Server-Neustart kommt der Seed zurück.

Bei Publish in Cursor erhält die App eine eigene Postgres-Datenbank (`cursor-app.json`).
Einen direkten Datenbank-Zugang gibt es nicht — im Startbildschirm kannst du ein
**Backup herunterladen** (JSON-Kopie aller Regale, Behälter, Teile).

## Offline / iPhone

1. App einmal **online** öffnen und synchronisieren.
2. Safari → Teilen → **Zum Home-Bildschirm**.
3. Offline: Bestände lokal speichern; später **Sync**.

Daten liegen im Browser (IndexedDB) und werden mit dem Server abgeglichen.

## Typischer Ablauf

1. **Regale** öffnen und Regal anlegen.
2. Behälter hinzufügen — QR-Code wird vergeben.
3. Behälter öffnen → **QR anzeigen** → Etikett drucken und aufkleben.
4. Teile und Bestände erfassen.
5. In der Halle: **QR scannen** → Korrektur.

## Stack

Next.js, TypeScript, Tailwind, shadcn/ui, Postgres / PGlite, `html5-qrcode`, `qrcode.react`.
