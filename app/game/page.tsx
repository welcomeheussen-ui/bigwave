import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "3D-Spiel · Surf Nazaré · Big Wave Live",
  description: "Surfe die Riesenwellen von Nazaré im Browser: Tow-in mit dem Jetski, Drop, Barrel und Airs.",
};

// Das Spiel ist ein eigenständiges Three.js-Bundle unter /public/game (Quellcode in /game).
// Es läuft bildschirmfüllend über der Seite; der Menü-Link im Spiel führt zurück zur Startseite.
export default function GamePage() {
  return (
    <iframe
      src="/game/index.html"
      title="Nazaré Big Wave – 3D-Surfspiel"
      allow="fullscreen; autoplay; gamepad"
      style={{ position: "fixed", inset: 0, width: "100%", height: "100%", border: 0, zIndex: 100, background: "#0b2233" }}
    />
  );
}
