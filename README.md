# MagazynQR

Aplikacja do inwentaryzacji firmowej: **regały → pojemniki z kodem QR → części**.

Po zeskanowaniu kodu QR na pudle od razu widać zawartość i można zrobić korektę stanu.

## Co robi

- Zarządzanie regałami i pojemnikami
- Automatyczne kody QR (np. `BOX-A-01`) + podgląd / druk etykiety
- Skaner kamery (telefon) albo ręczne wpisanie kodu
- Lista części w pojemniku i korekta ilości z historią

## Uruchomienie lokalne

```bash
npm install
npm run dev
```

Aplikacja startuje na porcie **3847**: [http://localhost:3847](http://localhost:3847).

Lokalnie dane trzymane są w pamięci (PGlite) z przykładowym magazynem. Po restarcie serwera wraca seed.

Przy publikacji w Cursor aplikacja dostaje własną bazę Postgres (`cursor-app.json`).

## Typowy przepływ

1. Wejdź w **Regały** i dodaj regał.
2. Na regale dodaj pojemnik — dostanie kod QR.
3. Otwórz pojemnik → **Pokaż QR** → wydrukuj etykietę i naklej na pudło.
4. Dodaj części i stany.
5. Na hali: **Skanuj QR** → korekta.

## Stack

Next.js, TypeScript, Tailwind, shadcn/ui, Postgres / PGlite, `html5-qrcode`, `qrcode.react`.
