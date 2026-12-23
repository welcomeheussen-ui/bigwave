import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Big Wave Live · Nazaré und die grössten Wellen der Welt",
  description:
    "Live-Cams, aktuelle Bedingungen und ein 7-Tage-Big-Wave-Radar für Nazaré, Jaws, Mavericks, Mullaghmore, Teahupoʻo, Puerto Escondido, Monte Clérigo und Arrifana.",
};

export const viewport: Viewport = { themeColor: "#06121f" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de">
      <body>
        <a className="skip" href="#main">Zum Inhalt springen</a>
        <header className="topbar">
          <Link href="/" className="brand" aria-label="Big Wave Live, Startseite">
            <span className="brand__wave" aria-hidden="true">≋</span> Big Wave Live
          </Link>
          <nav aria-label="Hauptnavigation">
            <ul>
              <li><Link href="/#nazare">Nazaré</Link></li>
              <li><Link href="/#portugal">Algarve</Link></li>
              <li><Link href="/#radar">Radar</Link></li>
              <li><Link href="/#spots">Spots</Link></li>
              <li><Link href="/game" className="nav-cta">3D-Spiel</Link></li>
            </ul>
          </nav>
        </header>
        <main id="main">{children}</main>
        <footer className="footer">
          <p>
            Daten: <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a> (Marine- und
            Wettermodell, CC BY 4.0). Webcams: Windy Webcams, MEO Beachcam, Surf-Forecast. Alle Rechte an den Kamerabildern
            liegen bei den Anbietern.
          </p>
          <p>Alle Vorhersagen sind Modellprognosen und ersetzen keine Einschätzung vor Ort. Big-Wave-Surfen ist lebensgefährlich.</p>
        </footer>
      </body>
    </html>
  );
}
