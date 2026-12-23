import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "3D-Spiel · Big Wave Live" };

// Platzhalter: Das 3D-Surfspiel (Nazaré) wird in einem eigenen Arbeitsstrang gebaut und ersetzt diese Seite.
export default function GamePage() {
  return (
    <section className="section game-placeholder">
      <p className="eyebrow">Bald verfügbar</p>
      <h1>Surf Nazaré in 3D</h1>
      <p className="lead">Hier kannst du bald selbst eine Monsterwelle an der Praia do Norte reiten.</p>
      <Link href="/#nazare" className="button">Zurück zu den Live-Bedingungen</Link>
    </section>
  );
}
