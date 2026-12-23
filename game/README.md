# Nazaré Big Wave – 3D-Surfspiel

Arcade-Surfspiel in Three.js: Tow-in mit dem Jetski, Drop, Barrel und Airs an einer Riesenwelle vor Praia do Norte (Nazaré).

## Struktur

- `game/src/` – Quellcode (ES-Module, ohne Framework)
  - `wave.js` – Wellenmodell, identisch in JS (Physik) und GLSL (Rendering)
  - `water.js` – Ozean-Shader, brechende Lippe
  - `scenery.js` – Himmel, Landzunge mit Fort und Leuchtturm, Strand, Sítio
  - `actors.js` – Surfer, Jetski, Seil, Gischt-Partikel
  - `main.js` – Spielablauf, Physik, Kamera, HUD
- `game/index.html` – Seite mit HUD und Menüs
- `public/game/` – **gebaute** Dateien (werden eingecheckt, damit Vercel/Next.js sie ohne Extra-Build ausliefert)

## Bauen

```bash
cd game
npm install
npm run build   # schreibt public/game/index.html + public/game/game.js
```

Lokal testen: `public/` mit einem beliebigen statischen Server ausliefern und `/game/index.html` öffnen.
Mit `?debug` gibt es `window.__game` für automatisierte Tests (Zeit anhalten, Frames gezielt rendern).

## Einbindung in die Next.js-Seite

Next.js liefert die gebauten Dateien unter `/game/index.html` aus. Die Route `/game`
(`app/game/page.tsx`) zeigt das Spiel bildschirmfüllend in einem iframe. Der Link
„Zurück zu den Live-Cams“ im Spielmenü öffnet `/` im ganzen Fenster.

Nach Änderungen am Spiel `npm run build` im Ordner `game/` ausführen und `public/game/` mit committen.

## Steuerung

| Aktion | Tastatur | Touch |
| --- | --- | --- |
| Welle hoch / runter carven | ↑ ↓ oder W S (auch ← →) | ▲ ▼ |
| Seil loslassen, in der Luft 360° | Leertaste | LOS! / TRICK |
| Ducken (mehr Speed) | Shift | DUCK |
| Kamera, Ton, Pause | C, M, P | Buttons oben rechts |
