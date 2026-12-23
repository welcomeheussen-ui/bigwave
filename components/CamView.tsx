"use client";

import { useState } from "react";
import { photoPage, photoUrl, type Cam, type Photo } from "@/lib/spots";

export function CamView({ cams, large = false, spotName, photo }: { cams: Cam[]; large?: boolean; spotName: string; photo?: Photo }) {
  const embeddable = cams.filter((c) => c.embed);
  const external = cams.filter((c) => !c.embed);
  const [active, setActive] = useState(0);
  const cam = embeddable[active];

  return (
    <div className={`cam ${large ? "cam--large" : ""}`}>
      {cam ? (
        <div className="cam__frame">
          <iframe
            key={cam.embed}
            src={cam.embed}
            title={`Webcam ${spotName}: ${cam.label}`}
            loading="lazy"
            allow="fullscreen; autoplay"
            allowFullScreen
            referrerPolicy="no-referrer-when-downgrade"
          />
          <span className="cam__live" aria-hidden="true">● Aktuell + 24 h</span>
        </div>
      ) : (
        <a
          className="cam__frame cam__placeholder"
          href={external[0]?.url}
          target="_blank"
          rel="noopener noreferrer"
          style={photo ? { backgroundImage: `linear-gradient(180deg, rgba(4,14,26,.25), rgba(4,14,26,.8)), url("${photoUrl(photo, 960)}")` } : undefined}
        >
          <span className="cam__play" aria-hidden="true">▶</span>
          <span>Live-Cam bei {external[0]?.source} öffnen</span>
          <small>Diese Cam lässt sich nicht einbetten und öffnet in einem neuen Tab.</small>
        </a>
      )}

      {large && cam && external[0] && (
        <a
          className="cam__popup"
          href={external[0].url}
          target="_blank"
          rel="noopener noreferrer"
        >
          <span className="cam__play cam__play--sm" aria-hidden="true">▶</span>
          <span>
            <strong>{external[0].label.replace(" (Live-Video)", "")}</strong> live ansehen
            <small>Live-Video von {external[0].source}, öffnet in einem neuen Tab</small>
          </span>
        </a>
      )}

      {!cam && photo && <PhotoCredit photo={photo} />}

      {embeddable.length > 1 && (
        <div className="cam__tabs" role="tablist" aria-label={`Kameras ${spotName}`}>
          {embeddable.map((c, i) => (
            <button
              key={c.embed}
              role="tab"
              aria-selected={i === active}
              className={i === active ? "is-active" : ""}
              onClick={() => setActive(i)}
            >
              {c.label}
            </button>
          ))}
        </div>
      )}

      {(external.length > 0 || cam) && (
        <ul className="cam__links">
          {cam && (
            <li>
              <a href={cam.url} target="_blank" rel="noopener noreferrer">
                {cam.label} bei {cam.source} <span aria-hidden="true">↗</span>
              </a>
            </li>
          )}
          {external.map((c) => (
            <li key={c.url}>
              <a href={c.url} target="_blank" rel="noopener noreferrer">
                {c.label} · {c.source} <span aria-hidden="true">↗</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function PhotoCredit({ photo }: { photo: Photo }) {
  return (
    <p className="credit">
      Foto:{" "}
      <a href={photoPage(photo)} target="_blank" rel="noopener noreferrer">
        {photo.author}
      </a>
      , {photo.license}, via Wikimedia Commons
    </p>
  );
}
