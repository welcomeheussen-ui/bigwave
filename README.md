# Big Wave Live

Live-Cams, aktuelle Bedingungen und ein 7-Tage-Big-Wave-Radar für die grössten Wellen der Welt, mit Fokus auf Nazaré.

- **Nazaré** als Startseite: eingebettete Windy-Cams, Links zu den MEO-Beachcam-Livevideos, Bedingungen und 7-Tage-Swell-Chart
- **Algarve**: Monte Clérigo und Arrifana
- **Weltweit**: Jaws, Mavericks, Mullaghmore, Teahupoʻo, Puerto Escondido
- **Big-Wave-Radar**: Tabelle und Weltkarte mit Big-Wave-Fenstern (Prognose)
- `/game`: Platzhalter für das 3D-Surfspiel

## Entwicklung

```bash
npm install
npm run dev
```

Spots und Cams werden in `lib/spots.ts` gepflegt. Daten kommen clientseitig von der Open-Meteo Marine- und Wetter-API (ohne API-Key).
Cams werden nur eingebettet, wenn der Anbieter das erlaubt (Windy Webcams), sonst wird auf die Original-Cam verlinkt.
