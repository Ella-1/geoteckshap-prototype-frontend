"use client";

import { useEffect, useState } from "react";

const TILE = 256;
const W = 640;
const H = 400;
const ZOOM = 15;

type Tile = { x: number; y: number; href: string };

function tileXY(lat: number, lng: number, z: number) {
  const n = 2 ** z;
  const r = (lat * Math.PI) / 180;
  return {
    x: ((lng + 180) / 360) * n,
    y: ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n,
  };
}

function dataUrl(b: Blob) {
  return new Promise<string>((ok, bad) => {
    const fr = new FileReader();
    fr.onload = () => ok(String(fr.result));
    fr.onerror = () => bad(fr.error);
    fr.readAsDataURL(b);
  });
}

function niceLength(m: number) {
  const p = 10 ** Math.floor(Math.log10(m));
  const k = m / p;
  return (k >= 5 ? 5 : k >= 2 ? 2 : 1) * p;
}

// Site location plan: OpenStreetMap tiles around the site, with the site marked, a scale bar and
// a north arrow. The tiles are fetched and embedded as data, so print and the Word file carry them.
// Without a network the plan still shows the marker, scale and coordinates.
export function SiteMap({
  lat,
  lng,
  caption,
}: {
  lat: number;
  lng: number;
  caption: string;
}) {
  const [tiles, setTiles] = useState<Tile[] | null>(null);
  const [failed, setFailed] = useState(false);
  const c = tileXY(lat, lng, ZOOM);
  const cx = c.x * TILE;
  const cy = c.y * TILE;
  const left = cx - W / 2;
  const top = cy - H / 2;

  useEffect(() => {
    let live = true;
    const want: { tx: number; ty: number }[] = [];
    for (
      let tx = Math.floor(left / TILE);
      tx <= Math.floor((left + W) / TILE);
      tx++
    )
      for (
        let ty = Math.floor(top / TILE);
        ty <= Math.floor((top + H) / TILE);
        ty++
      )
        want.push({ tx, ty });
    Promise.all(
      want.map(async ({ tx, ty }) => {
        const res = await fetch(
          `https://tile.openstreetmap.org/${ZOOM}/${tx}/${ty}.png`,
        );
        if (!res.ok) throw new Error(String(res.status));
        return {
          x: tx * TILE - left,
          y: ty * TILE - top,
          href: await dataUrl(await res.blob()),
        };
      }),
    )
      .then((t) => live && setTiles(t))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [left, top]);

  const mPerPx = (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** ZOOM;
  const bar = niceLength(mPerPx * W * 0.22);
  const barPx = bar / mPerPx;
  const fmt = (v: number, pos: string, neg: string) =>
    `${Math.abs(v).toFixed(5)}° ${v >= 0 ? pos : neg}`;
  if (failed)
    return (
      <p className="muted small no-print">
        The map tiles could not be loaded, so the site location plan is left
        out. Check the internet connection and reload to add it.
      </p>
    );
  return (
    <figure className="chart site-map">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Site location plan">
        <rect width={W} height={H} fill="#f3f1ea" />
        {tiles?.map((t) => (
          <image
            key={`${t.x},${t.y}`}
            href={t.href}
            x={t.x}
            y={t.y}
            width={TILE}
            height={TILE}
          />
        ))}
        {!tiles && (
          <text
            x={W / 2}
            y={H / 2 + 44}
            textAnchor="middle"
            fontSize="12"
            fill="#777"
          >
            Loading map…
          </text>
        )}
        <circle
          cx={W / 2}
          cy={H / 2}
          r="22"
          fill="rgba(200,30,30,0.15)"
          stroke="#c81e1e"
          strokeWidth="2"
        />
        <circle cx={W / 2} cy={H / 2} r="4" fill="#c81e1e" />
        <rect
          x={W / 2 + 26}
          y={H / 2 - 12}
          width="40"
          height="20"
          fill="#fff"
          stroke="#c81e1e"
          rx="2"
        />
        <text
          x={W / 2 + 46}
          y={H / 2 + 3}
          textAnchor="middle"
          fontSize="11"
          fontWeight="700"
          fill="#c81e1e"
        >
          SITE
        </text>
        <g transform={`translate(${W - 34} 34)`}>
          <circle r="16" fill="#fff" stroke="#333" />
          <path d="M0,-12 L6,6 L0,2 L-6,6 Z" fill="#222" />
          <text
            x="0"
            y="-18"
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            fill="#222"
          >
            N
          </text>
        </g>
        <g transform={`translate(14 ${H - 34})`}>
          <rect
            x="-6"
            y="-14"
            width={barPx + 64}
            height="34"
            fill="rgba(255,255,255,0.85)"
          />
          <rect x="0" y="0" width={barPx / 2} height="6" fill="#222" />
          <rect
            x={barPx / 2}
            y="0"
            width={barPx / 2}
            height="6"
            fill="#fff"
            stroke="#222"
          />
          <text x="0" y="-3" fontSize="10" fill="#222">
            0
          </text>
          <text x={barPx} y="-3" fontSize="10" fill="#222" textAnchor="middle">
            {bar >= 1000 ? `${bar / 1000} km` : `${bar} m`}
          </text>
          <text x="0" y="17" fontSize="9" fill="#444">
            {fmt(lat, "N", "S")}, {fmt(lng, "E", "W")}
          </text>
        </g>
        {tiles && (
          <text x={W - 6} y={H - 6} textAnchor="end" fontSize="9" fill="#333">
            © OpenStreetMap contributors
          </text>
        )}
      </svg>
      <figcaption className="caption">{caption}</figcaption>
    </figure>
  );
}
