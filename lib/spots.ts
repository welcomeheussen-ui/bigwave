export type Cam = {
  label: string;
  /** Embeddable player URL (only providers that allow iframes). */
  embed?: string;
  /** Link to the original live cam page. */
  url: string;
  source: string;
};

export type Photo = {
  /** File name on Wikimedia Commons. */
  file: string;
  author: string;
  license: string;
};

export const photoUrl = (p: Photo, width = 1200) =>
  `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(p.file)}?width=${width}`;
export const photoPage = (p: Photo) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(p.file.replace(/ /g, "_"))}`;

export type Spot = {
  id: string;
  name: string;
  region: string;
  country: string;
  /** Point slightly offshore, used for the marine model. */
  sea: [number, number];
  /** Point on land / at the beach, used for wind and the map marker. */
  land: [number, number];
  /** Direction (deg) the wind blows FROM when it is offshore. */
  offshoreFrom: number;
  /** Swell height (m) from which the spot starts to work as a big-wave spot. */
  bigSwell: number;
  focus?: boolean;
  portugal?: boolean;
  blurb: string;
  photo: Photo;
  cams: Cam[];
};

const windy = (id: number) => `https://webcams.windy.com/webcams/public/embed/player/${id}/live`;
const meo = (slug: string) => `https://beachcam.meo.pt/livecams/${slug}/`;
const sf = (slug: string) => `https://www.surf-forecast.com/breaks/${slug}/webcams/latest`;

export const SPOTS: Spot[] = [
  {
    id: "nazare",
    name: "Nazaré – Praia do Norte",
    region: "Leiria",
    country: "Portugal",
    sea: [39.61, -9.09],
    land: [39.605, -9.072],
    offshoreFrom: 90,
    bigSwell: 4.5,
    focus: true,
    portugal: true,
    blurb:
      "Der Nazaré-Canyon bündelt die Atlantik-Dünung direkt vor dem Leuchtturm. Ab etwa 4–5 m Offshore-Swell bei langer Periode entstehen hier Wellen über 20 m.",
    photo: { file: "Praia do Norte,Nazaré -21 (50656467151).jpg", author: "Luis Ascenso", license: "CC BY 2.0" },
    cams: [
      { label: "Leuchtturm – Praia do Norte", embed: windy(1399037667), url: "https://www.windy.com/webcams/1399037667", source: "Windy Webcams" },
      { label: "North Beach – Forte São Miguel", embed: windy(1516663879), url: "https://www.windy.com/webcams/1516663879", source: "Windy Webcams" },
      { label: "Nazaré Ort", embed: windy(1648799130), url: "https://www.windy.com/webcams/1648799130", source: "Windy Webcams" },
      { label: "Praia do Norte – Canhão (Live-Video)", url: meo("praia-do-norte-canhao-nazare"), source: "MEO Beachcam" },
      { label: "Praia do Norte – Panorama (Live-Video)", url: meo("praia-do-norte-panoramica"), source: "MEO Beachcam" },
      { label: "Forte – Canhão da Nazaré (Live-Video)", url: meo("nazare-forte-sao-miguel-arcanjo-canhao-da-nazare"), source: "MEO Beachcam" },
    ],
  },
  {
    id: "monte-clerigo",
    name: "Monte Clérigo",
    region: "Aljezur, Algarve",
    country: "Portugal",
    sea: [37.345, -8.915],
    land: [37.339, -8.902],
    offshoreFrom: 90,
    bigSwell: 3,
    portugal: true,
    blurb: "Offener Beachbreak an der Costa Vicentina, fängt jeden Nordwest-Swell.",
    photo: { file: "Praia de Monte Clérigo - Portugal (35380411361).jpg", author: "Vitor Oliveira", license: "CC BY-SA 2.0" },
    cams: [
      { label: "Monte Clérigo (Live-Video)", url: meo("monte-clerigo"), source: "MEO Beachcam" },
      { label: "Monte Clérigo", url: sf("Monte-Clerigo"), source: "Surf-Forecast" },
    ],
  },
  {
    id: "arrifana",
    name: "Arrifana",
    region: "Aljezur, Algarve",
    country: "Portugal",
    sea: [37.295, -8.885],
    land: [37.293, -8.868],
    offshoreFrom: 110,
    bigSwell: 3,
    portugal: true,
    blurb: "Geschützte Bucht unter den Klippen, bei grossem Swell einer der besten Rechtshänder der Algarve.",
    photo: { file: "Arrifana.JPG", author: "Lusitana", license: "CC BY-SA 3.0" },
    cams: [
      { label: "Arrifana (Live-Video)", url: meo("arrifana"), source: "MEO Beachcam" },
      { label: "Praia da Arrifana (Standbild)", url: "https://www.windy.com/webcams/1561305034", source: "Windy Webcams" },
    ],
  },
  {
    id: "jaws",
    name: "Jaws – Peʻahi",
    region: "Maui, Hawaii",
    country: "USA",
    sea: [20.95, -156.3],
    land: [20.942, -156.297],
    offshoreFrom: 180,
    bigSwell: 4.5,
    blurb: "Riffbrandung an Mauis Nordküste, läuft bei grossen Nordwest-Swells im Winter.",
    photo: { file: "Jeff Rowley Jaws Peahi Maui Paddle In Big Wave Surfing Red Bull Jaws 2.jpg", author: "Shacktown123", license: "CC BY-SA 3.0" },
    cams: [{ label: "Peʻahi / Jaws", url: sf("Jaws"), source: "Surf-Forecast" }],
  },
  {
    id: "mavericks",
    name: "Mavericks",
    region: "Half Moon Bay, Kalifornien",
    country: "USA",
    sea: [37.49, -122.51],
    land: [37.494, -122.497],
    offshoreFrom: 90,
    bigSwell: 4.5,
    blurb: "Kaltes Wasser, felsiges Riff, schwere Lefts und Rights bei Winter-Swells aus Nordwest.",
    photo: { file: "Mavericks Surf Contest 2010b.jpg", author: "Shalom Jacobovitz", license: "CC BY-SA 3.0" },
    cams: [{ label: "Mavericks", url: sf("Mavericks"), source: "Surf-Forecast" }],
  },
  {
    id: "mullaghmore",
    name: "Mullaghmore Head",
    region: "Sligo",
    country: "Irland",
    sea: [54.48, -8.46],
    land: [54.468, -8.448],
    offshoreFrom: 180,
    bigSwell: 4.5,
    blurb: "Irlands bekanntester Big-Wave-Spot, eine kraftvolle Left über flachem Kalkriff.",
    photo: { file: "Waves breaking, Mullaghmore Head - geograph.org.uk - 7129078.jpg", author: "N Chadwick", license: "CC BY-SA 2.0" },
    cams: [{ label: "Mullaghmore", url: sf("Mullaghmore"), source: "Surf-Forecast" }],
  },
  {
    id: "teahupoo",
    name: "Teahupoʻo",
    region: "Tahiti",
    country: "Französisch-Polynesien",
    sea: [-17.87, -149.26],
    land: [-17.847, -149.267],
    offshoreFrom: 45,
    bigSwell: 3,
    blurb: "Die dickste Lippe der Welt: eine extrem flache, schwere Left über dem Korallenriff.",
    photo: { file: "Teahupoo1.jpg", author: "The Last Minute", license: "CC BY 2.0" },
    cams: [{ label: "Teahupoʻo", url: sf("Teahupoo"), source: "Surf-Forecast" }],
  },
  {
    id: "puerto-escondido",
    name: "Puerto Escondido – Zicatela",
    region: "Oaxaca",
    country: "Mexiko",
    sea: [15.85, -97.07],
    land: [15.855, -97.06],
    offshoreFrom: 45,
    bigSwell: 2.5,
    blurb: "Der „Mexican Pipeline“: schwere Beachbreak-Barrels bei Süd-Swells.",
    photo: { file: "Surf at Sunset - Zicatela Beach - Puerto Escondido - Oaxaca - Mexico (6533419239).jpg", author: "Adam Jones", license: "CC BY-SA 2.0" },
    cams: [{ label: "Puerto Escondido", url: sf("Puerto-Escondido"), source: "Surf-Forecast" }],
  },
];
