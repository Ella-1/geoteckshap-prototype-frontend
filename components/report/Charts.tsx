"use client";

import type { BearingRow, ReportHole, ReportSample } from "@/lib/types";

// Charts for the printed report. Drawn for white paper: the series use the palette's light steps.
export const SERIES = [
  "#257de0",
  "#f47230",
  "#00b894",
  "#f2a600",
  "#ee7fac",
  "#008a17",
  "#6a4ce2",
  "#ec4647",
];
const INK = "#222";
const MUTED = "#666";
const GRID = "#e3e3e3";

function niceMax(v: number, step: number) {
  return Math.max(step, Math.ceil(v / step) * step);
}

function range(from: number, to: number, step: number) {
  const out: number[] = [];
  for (let v = from; v <= to + 1e-9; v += step)
    out.push(Math.round(v * 1000) / 1000);
  return out;
}

function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="chart-legend">
      {items.map((i) => (
        <span key={i.label}>
          <i style={{ background: i.color }} aria-hidden="true" />
          {i.label}
        </span>
      ))}
    </div>
  );
}

/* ------------------------- Borehole and trial pit profiles ------------------------- */

const SOILS: { match: RegExp; fill: string; name: string }[] = [
  { match: /later/i, fill: "#d9825b", name: "Laterite" },
  { match: /gravel/i, fill: "#b9b9b9", name: "Gravel" },
  { match: /clay/i, fill: "#b98a62", name: "Clay" },
  { match: /silt/i, fill: "#d8c9a8", name: "Silt" },
  { match: /sand/i, fill: "#f0d98c", name: "Sand" },
  {
    match: /weather|rock/i,
    fill: "#9a9aa6",
    name: "Weathered material / rock",
  },
  { match: /top ?soil|organic/i, fill: "#7a5a3a", name: "Topsoil" },
];

function soilOf(desc: string) {
  // The main soil is the word in capitals (BS 5930), else the last soil word named.
  const caps = desc.match(/\b[A-Z]{4,}\b/g)?.join(" ") ?? "";
  for (const s of SOILS) if (caps && s.match.test(caps)) return s;
  let best: (typeof SOILS)[number] | null = null;
  let at = -1;
  for (const s of SOILS) {
    const m = desc
      .toLowerCase()
      .lastIndexOf(s.name.toLowerCase().split(" ")[0].slice(0, 4));
    if (m > at) {
      at = m;
      best = s;
    }
  }
  return best ?? { match: /./, fill: "#e6e6e6", name: "Other" };
}

export function ProfileChart({ holes }: { holes: ReportHole[] }) {
  const list = holes.filter((h) => h.layers.length > 0);
  if (list.length === 0) return null;
  const maxD = niceMax(
    Math.max(...list.flatMap((h) => h.layers.map((l) => l.base))),
    0.5,
  );
  const colW = 150;
  const M = { top: 34, left: 44, bottom: 12, right: 12 };
  const H = 340;
  const W = M.left + list.length * colW + M.right;
  const y = (d: number) => M.top + (d / maxD) * (H - M.top - M.bottom);
  const used = new Map<string, string>();
  list.forEach((h) =>
    h.layers.forEach((l) =>
      used.set(soilOf(l.description).name, soilOf(l.description).fill),
    ),
  );
  const step = maxD > 6 ? 1 : 0.5;
  return (
    <figure className="chart">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="Borehole and trial pit profiles"
      >
        {range(0, maxD, step).map((d) => (
          <g key={d}>
            <line
              x1={M.left}
              x2={W - M.right}
              y1={y(d)}
              y2={y(d)}
              stroke={GRID}
            />
            <text
              x={M.left - 6}
              y={y(d) + 4}
              textAnchor="end"
              fontSize="11"
              fill={MUTED}
            >
              {d.toFixed(1)}
            </text>
          </g>
        ))}
        <text
          x={12}
          y={(M.top + H) / 2}
          fontSize="11"
          fill={MUTED}
          transform={`rotate(-90 12 ${(M.top + H) / 2})`}
          textAnchor="middle"
        >
          Depth (m)
        </text>
        {list.map((h, i) => {
          const x0 = M.left + i * colW + 16;
          const w = 46;
          return (
            <g key={h.code}>
              <text
                x={x0 + w / 2}
                y={20}
                textAnchor="middle"
                fontSize="12"
                fontWeight="700"
                fill={INK}
              >
                {h.code}
              </text>
              {h.layers.map((l) => {
                const s = soilOf(l.description);
                return (
                  <g key={`${l.top}-${l.base}`}>
                    <rect
                      x={x0}
                      y={y(l.top)}
                      width={w}
                      height={Math.max(1, y(l.base) - y(l.top))}
                      fill={s.fill}
                      stroke="#555"
                      strokeWidth="0.75"
                    >
                      <title>{`${h.code} ${l.top}–${l.base} m: ${l.description}`}</title>
                    </rect>
                    <foreignObject
                      x={x0 + w + 4}
                      y={y(l.top) + 1}
                      width={colW - w - 22}
                      height={Math.max(14, y(l.base) - y(l.top))}
                    >
                      <div className="profile-label">{l.description}</div>
                    </foreignObject>
                  </g>
                );
              })}
              {h.water !== null && (
                <g>
                  <line
                    x1={x0 - 8}
                    x2={x0 + w + 8}
                    y1={y(h.water)}
                    y2={y(h.water)}
                    stroke="#257de0"
                    strokeWidth="2"
                  />
                  <text
                    x={x0 - 10}
                    y={y(h.water) - 3}
                    fontSize="10"
                    fill="#257de0"
                    textAnchor="end"
                  >
                    ▼ {h.water} m
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </svg>
      <Legend items={[...used].map(([label, color]) => ({ label, color }))} />
    </figure>
  );
}

/* ------------------------------ SPT N against depth ------------------------------ */

export function SptChart({ hole }: { hole: ReportHole }) {
  const pts = hole.spt.filter((p) => p.depth !== null) as {
    depth: number;
    n: number;
  }[];
  if (pts.length === 0) return null;
  const W = 260;
  const H = 300;
  const M = { top: 34, right: 14, bottom: 14, left: 40 };
  const maxN = niceMax(Math.max(...pts.map((p) => p.n), 50), 10);
  const maxD = niceMax(Math.max(...pts.map((p) => p.depth)) + 0.5, 1);
  const x = (n: number) => M.left + (n / maxN) * (W - M.left - M.right);
  const y = (d: number) => M.top + (d / maxD) * (H - M.top - M.bottom);
  const sorted = [...pts].sort((a, b) => a.depth - b.depth);
  return (
    <figure className="chart small">
      <figcaption>
        <b>{hole.code}</b>: SPT N against depth
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`SPT N against depth, ${hole.code}`}
      >
        {range(0, maxN, maxN > 60 ? 20 : 10).map((n) => (
          <g key={n}>
            <line
              x1={x(n)}
              x2={x(n)}
              y1={M.top}
              y2={H - M.bottom}
              stroke={GRID}
            />
            <text
              x={x(n)}
              y={M.top - 8}
              textAnchor="middle"
              fontSize="10"
              fill={MUTED}
            >
              {n}
            </text>
          </g>
        ))}
        {range(0, maxD, maxD > 6 ? 2 : 1).map((d) => (
          <g key={d}>
            <line
              x1={M.left}
              x2={W - M.right}
              y1={y(d)}
              y2={y(d)}
              stroke={GRID}
            />
            <text
              x={M.left - 6}
              y={y(d) + 4}
              textAnchor="end"
              fontSize="10"
              fill={MUTED}
            >
              {d}
            </text>
          </g>
        ))}
        <polyline
          points={sorted
            .map((p) => `${x(Math.min(p.n, maxN))},${y(p.depth)}`)
            .join(" ")}
          fill="none"
          stroke={SERIES[0]}
          strokeWidth="2"
        />
        {sorted.map((p) => (
          <g key={p.depth}>
            <circle
              cx={x(Math.min(p.n, maxN))}
              cy={y(p.depth)}
              r="3.5"
              fill={SERIES[0]}
              stroke="#fff"
              strokeWidth="1.5"
            >
              <title>{`${p.depth} m: N = ${p.n}`}</title>
            </circle>
            <text
              x={x(Math.min(p.n, maxN)) + 6}
              y={y(p.depth) + 4}
              fontSize="10"
              fill={INK}
            >
              {p.n}
            </text>
          </g>
        ))}
        <text
          x={(M.left + W) / 2}
          y={12}
          textAnchor="middle"
          fontSize="10"
          fill={MUTED}
        >
          N (blows / 300 mm)
        </text>
      </svg>
    </figure>
  );
}

/* --------------------------- Bearing pressure with depth --------------------------- */

export function BearingChart({
  rows,
  averages,
  label = "Allowable bearing pressure q_a (kN/m²)",
}: {
  rows: BearingRow[];
  averages: { depth: number; qa: number }[];
  label?: string;
}) {
  if (rows.length === 0) return null;
  const holes = [...new Set(rows.map((r) => r.hole))];
  const W = 520;
  const H = 300;
  const M = { top: 30, right: 16, bottom: 14, left: 44 };
  const maxQ = niceMax(Math.max(...rows.map((r) => r.qa)), 100);
  const maxD = niceMax(Math.max(...rows.map((r) => r.depth)) + 0.3, 1);
  const x = (q: number) => M.left + (q / maxQ) * (W - M.left - M.right);
  const y = (d: number) => M.top + (d / maxD) * (H - M.top - M.bottom);
  return (
    <figure className="chart">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`${label} against depth`}
      >
        {range(0, maxQ, maxQ > 500 ? 200 : 100).map((q) => (
          <g key={q}>
            <line
              x1={x(q)}
              x2={x(q)}
              y1={M.top}
              y2={H - M.bottom}
              stroke={GRID}
            />
            <text
              x={x(q)}
              y={M.top - 8}
              textAnchor="middle"
              fontSize="10"
              fill={MUTED}
            >
              {q}
            </text>
          </g>
        ))}
        {range(0, maxD, maxD > 6 ? 2 : maxD > 3 ? 1 : 0.5).map((d) => (
          <g key={d}>
            <line
              x1={M.left}
              x2={W - M.right}
              y1={y(d)}
              y2={y(d)}
              stroke={GRID}
            />
            <text
              x={M.left - 6}
              y={y(d) + 4}
              textAnchor="end"
              fontSize="10"
              fill={MUTED}
            >
              {d}
            </text>
          </g>
        ))}
        <text
          x={(M.left + W) / 2}
          y={12}
          textAnchor="middle"
          fontSize="10"
          fill={MUTED}
        >
          {label}
        </text>
        {holes.map((h, i) => {
          const pts = rows
            .filter((r) => r.hole === h)
            .sort((a, b) => a.depth - b.depth);
          const c = SERIES[i % SERIES.length];
          return (
            <g key={h}>
              {pts.length > 1 && (
                <polyline
                  points={pts.map((p) => `${x(p.qa)},${y(p.depth)}`).join(" ")}
                  fill="none"
                  stroke={c}
                  strokeWidth="2"
                />
              )}
              {pts.map((p) => (
                <circle
                  key={p.sample}
                  cx={x(p.qa)}
                  cy={y(p.depth)}
                  r="4"
                  fill={c}
                  stroke="#fff"
                  strokeWidth="1.5"
                >
                  <title>{`${p.sample}: ${Math.round(p.qa)} kN/m²`}</title>
                </circle>
              ))}
            </g>
          );
        })}
        {averages.length > 1 && (
          <polyline
            points={averages.map((a) => `${x(a.qa)},${y(a.depth)}`).join(" ")}
            fill="none"
            stroke={INK}
            strokeWidth="1.5"
            strokeDasharray="5 4"
          />
        )}
        {averages.map((a) => (
          <rect
            key={a.depth}
            x={x(a.qa) - 4}
            y={y(a.depth) - 4}
            width="8"
            height="8"
            fill={INK}
          >
            <title>{`Average at ${a.depth} m: ${Math.round(a.qa)} kN/m²`}</title>
          </rect>
        ))}
      </svg>
      <Legend
        items={[
          ...holes.map((h, i) => ({
            label: h,
            color: SERIES[i % SERIES.length],
          })),
          { label: "Average", color: INK },
        ]}
      />
    </figure>
  );
}

/* --------------------------------- Plasticity chart --------------------------------- */

export function PlasticityChart({
  samples,
  bs = false,
}: {
  samples: ReportSample[];
  bs?: boolean;
}) {
  const pts = samples.filter(
    (s) => s.ll !== null && s.pi !== null && !s.nonPlastic,
  ) as (ReportSample & { ll: number; pi: number })[];
  if (pts.length === 0) return null;
  const W = 520;
  const H = 340;
  const M = { top: 14, right: 16, bottom: 40, left: 44 };
  const maxL = niceMax(Math.max(100, ...pts.map((p) => p.ll)), 10);
  const maxP = niceMax(Math.max(60, ...pts.map((p) => p.pi)), 10);
  const x = (l: number) => M.left + (l / maxL) * (W - M.left - M.right);
  const y = (p: number) => H - M.bottom - (p / maxP) * (H - M.top - M.bottom);
  const aLine = [
    [25.5, 4],
    [maxL, 0.73 * (maxL - 20)],
  ];
  const uLine = [
    [16, 7],
    [Math.min(maxL, maxP / 0.9 + 8), Math.min(maxP, 0.9 * (maxL - 8))],
  ];
  const label = (t: string, l: number, p: number) => (
    <text
      x={x(l)}
      y={y(p)}
      fontSize="12"
      fontWeight="700"
      fill="#999"
      textAnchor="middle"
    >
      {t}
    </text>
  );
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Plasticity chart">
        {range(0, maxL, 10).map((l) => (
          <g key={l}>
            <line
              x1={x(l)}
              x2={x(l)}
              y1={M.top}
              y2={H - M.bottom}
              stroke={GRID}
            />
            <text
              x={x(l)}
              y={H - M.bottom + 14}
              textAnchor="middle"
              fontSize="10"
              fill={MUTED}
            >
              {l}
            </text>
          </g>
        ))}
        {range(0, maxP, 10).map((p) => (
          <g key={p}>
            <line
              x1={M.left}
              x2={W - M.right}
              y1={y(p)}
              y2={y(p)}
              stroke={GRID}
            />
            <text
              x={M.left - 6}
              y={y(p) + 4}
              textAnchor="end"
              fontSize="10"
              fill={MUTED}
            >
              {p}
            </text>
          </g>
        ))}
        {(bs ? [35, 50, 70, 90] : [50])
          .filter((l) => l < maxL)
          .map((l) => (
            <line
              key={`b${l}`}
              x1={x(l)}
              x2={x(l)}
              y1={M.top}
              y2={H - M.bottom}
              stroke="#999"
              strokeDasharray="4 3"
            />
          ))}
        <polyline
          points={aLine.map(([l, p]) => `${x(l)},${y(p)}`).join(" ")}
          fill="none"
          stroke="#444"
          strokeWidth="1.5"
        />
        <polyline
          points={uLine.map(([l, p]) => `${x(l)},${y(p)}`).join(" ")}
          fill="none"
          stroke="#999"
          strokeDasharray="6 4"
        />
        <text
          x={x(maxL) - 4}
          y={y(0.73 * (maxL - 20)) + 14}
          fontSize="10"
          fill="#444"
          textAnchor="end"
        >
          A-line
        </text>
        {bs ? (
          <>
            {label("CL", 26, 8.5)}
            {label("CI", 42.5, 22)}
            {label("CH", 60, 33)}
            {label("CV", 80, 48)}
            {label("ML", 30, 2)}
            {label("MI", 42.5, 5)}
            {label("MH", 60, 10)}
            {label("MV", 80, 18)}
          </>
        ) : (
          <>
            {label("CL", 38, 22)}
            {label("CH", 70, 45)}
            {label("ML", 40, 5)}
            {label("MH", 75, 20)}
          </>
        )}
        {pts.map((p, i) => (
          <circle
            key={p.code}
            cx={x(p.ll)}
            cy={y(p.pi)}
            r="4.5"
            fill={SERIES[i % SERIES.length]}
            stroke="#fff"
            strokeWidth="1.5"
          >
            <title>{`${p.code}: LL ${p.ll}%, PI ${p.pi}%`}</title>
          </circle>
        ))}
        <text
          x={(M.left + W) / 2}
          y={H - 6}
          textAnchor="middle"
          fontSize="11"
          fill={MUTED}
        >
          Liquid limit LL (%)
        </text>
        <text
          x={12}
          y={(M.top + H - M.bottom) / 2}
          fontSize="11"
          fill={MUTED}
          transform={`rotate(-90 12 ${(M.top + H - M.bottom) / 2})`}
          textAnchor="middle"
        >
          Plasticity index PI (%)
        </text>
      </svg>
      {pts.length <= 8 && (
        <Legend
          items={pts.map((p, i) => ({
            label: p.code,
            color: SERIES[i % SERIES.length],
          }))}
        />
      )}
    </figure>
  );
}

/* ------------------------------ Shear strength lines ------------------------------ */

export function ShearChart({ samples }: { samples: ReportSample[] }) {
  const list = (
    samples.filter(
      (s) => s.cohesion !== null && s.phi !== null,
    ) as (ReportSample & { cohesion: number; phi: number })[]
  ).slice(0, 8);
  if (list.length === 0) return null;
  const W = 520;
  const H = 300;
  const M = { top: 14, right: 16, bottom: 40, left: 44 };
  const maxS = 100;
  const tau = (s: (typeof list)[number], sigma: number) =>
    s.cohesion + sigma * Math.tan((s.phi * Math.PI) / 180);
  const maxT = niceMax(Math.max(...list.map((s) => tau(s, maxS))), 20);
  const x = (v: number) => M.left + (v / maxS) * (W - M.left - M.right);
  const y = (v: number) => H - M.bottom - (v / maxT) * (H - M.top - M.bottom);
  return (
    <figure className="chart">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="Shear strength against normal stress"
      >
        {range(0, maxS, 10).map((v) => (
          <g key={v}>
            <line
              x1={x(v)}
              x2={x(v)}
              y1={M.top}
              y2={H - M.bottom}
              stroke={GRID}
            />
            <text
              x={x(v)}
              y={H - M.bottom + 14}
              textAnchor="middle"
              fontSize="10"
              fill={MUTED}
            >
              {v}
            </text>
          </g>
        ))}
        {range(0, maxT, maxT > 100 ? 20 : 10).map((v) => (
          <g key={v}>
            <line
              x1={M.left}
              x2={W - M.right}
              y1={y(v)}
              y2={y(v)}
              stroke={GRID}
            />
            <text
              x={M.left - 6}
              y={y(v) + 4}
              textAnchor="end"
              fontSize="10"
              fill={MUTED}
            >
              {v}
            </text>
          </g>
        ))}
        {list.map((s, i) => (
          <line
            key={s.code}
            x1={x(0)}
            y1={y(s.cohesion)}
            x2={x(maxS)}
            y2={y(tau(s, maxS))}
            stroke={SERIES[i % SERIES.length]}
            strokeWidth="2"
          >
            <title>{`${s.code}: c = ${s.cohesion} kN/m², φ = ${s.phi}°`}</title>
          </line>
        ))}
        <text
          x={(M.left + W) / 2}
          y={H - 6}
          textAnchor="middle"
          fontSize="11"
          fill={MUTED}
        >
          Normal stress σ (kN/m²)
        </text>
        <text
          x={12}
          y={(M.top + H - M.bottom) / 2}
          fontSize="11"
          fill={MUTED}
          transform={`rotate(-90 12 ${(M.top + H - M.bottom) / 2})`}
          textAnchor="middle"
        >
          Shear stress τ (kN/m²)
        </text>
      </svg>
      <Legend
        items={list.map((s, i) => ({
          label: `${s.code}: c = ${s.cohesion}, φ = ${s.phi}°`,
          color: SERIES[i % SERIES.length],
        }))}
      />
    </figure>
  );
}

/* ------------------------- Atterberg flow curves and compaction ------------------------- */

// Least squares fit of y = a + b·x.
function lineFit(pts: [number, number][]) {
  const n = pts.length;
  const mx = pts.reduce((s, p) => s + p[0], 0) / n;
  const my = pts.reduce((s, p) => s + p[1], 0) / n;
  const sxx = pts.reduce((s, p) => s + (p[0] - mx) ** 2, 0);
  const b =
    sxx === 0
      ? 0
      : pts.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / sxx;
  return { a: my - b * mx, b };
}

// A smooth line through the points (Catmull-Rom as cubic Béziers), as a lab draws a compaction curve.
function smoothPath(p: [number, number][]) {
  if (p.length < 3) return `M${p.map((q) => q.join(",")).join(" L")}`;
  let d = `M${p[0][0]},${p[0][1]}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)];
    const b = p[i];
    const c = p[i + 1];
    const e = p[Math.min(p.length - 1, i + 2)];
    d += ` C${b[0] + (c[0] - a[0]) / 6},${b[1] + (c[1] - a[1]) / 6} ${c[0] - (e[0] - b[0]) / 6},${c[1] - (e[1] - b[1]) / 6} ${c[0]},${c[1]}`;
  }
  return d;
}

function Frame({
  W,
  H,
  M,
  xs,
  ys,
  x,
  y,
  xLabel,
  yLabel,
  fmtX = String,
}: {
  W: number;
  H: number;
  M: { top: number; right: number; bottom: number; left: number };
  xs: number[];
  ys: number[];
  x: (v: number) => number;
  y: (v: number) => number;
  xLabel: string;
  yLabel: string;
  fmtX?: (v: number) => string;
}) {
  return (
    <>
      {xs.map((v) => (
        <g key={`x${v}`}>
          <line
            x1={x(v)}
            x2={x(v)}
            y1={M.top}
            y2={H - M.bottom}
            stroke={GRID}
          />
          <text
            x={x(v)}
            y={H - M.bottom + 13}
            textAnchor="middle"
            fontSize="9"
            fill={MUTED}
          >
            {fmtX(v)}
          </text>
        </g>
      ))}
      {ys.map((v) => (
        <g key={`y${v}`}>
          <line
            x1={M.left}
            x2={W - M.right}
            y1={y(v)}
            y2={y(v)}
            stroke={GRID}
          />
          <text
            x={M.left - 5}
            y={y(v) + 3}
            textAnchor="end"
            fontSize="9"
            fill={MUTED}
          >
            {v}
          </text>
        </g>
      ))}
      <rect
        x={M.left}
        y={M.top}
        width={W - M.left - M.right}
        height={H - M.top - M.bottom}
        fill="none"
        stroke="#bbb"
      />
      <text
        x={(M.left + W - M.right) / 2}
        y={H - 5}
        textAnchor="middle"
        fontSize="10"
        fill={MUTED}
      >
        {xLabel}
      </text>
      <text
        x={11}
        y={(M.top + H - M.bottom) / 2}
        fontSize="10"
        fill={MUTED}
        transform={`rotate(-90 11 ${(M.top + H - M.bottom) / 2})`}
        textAnchor="middle"
      >
        {yLabel}
      </text>
    </>
  );
}

function round1(v: number) {
  return Math.round(v * 10) / 10;
}

// Flow curve: water content against the number of blows (log scale), with the best-fit line and
// the liquid limit read at 25 blows.
export function FlowCurveChart({ sample }: { sample: ReportSample }) {
  const pts = (sample.flowCurve ?? []).filter((p) => p.blows > 0);
  if (pts.length < 2) return null;
  const W = 320;
  const H = 230;
  const M = { top: 26, right: 12, bottom: 34, left: 40 };
  const lg = Math.log10;
  const fit = lineFit(pts.map((p) => [lg(p.blows), p.w]));
  const at25 = fit.a + fit.b * lg(25);
  const ws = [
    ...pts.map((p) => p.w),
    at25,
    ...(sample.ll !== null ? [sample.ll] : []),
  ];
  const step = Math.max(...ws) - Math.min(...ws) > 25 ? 10 : 5;
  const lo = Math.floor((Math.min(...ws) - 2) / step) * step;
  const hi = Math.ceil((Math.max(...ws) + 2) / step) * step;
  const x = (n: number) => M.left + ((lg(n) - 1) / 1) * (W - M.left - M.right);
  const y = (w: number) =>
    H - M.bottom - ((w - lo) / (hi - lo)) * (H - M.top - M.bottom);
  const ll = sample.ll ?? round1(at25);
  const plBad =
    sample.pl !== null && sample.ll !== null && sample.pl >= sample.ll;
  return (
    <figure className="chart chart-small">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Flow curve, ${sample.code}`}
      >
        <text x={M.left} y={14} fontSize="11" fontWeight="700" fill={INK}>
          {sample.code}
        </text>
        <text
          x={W - M.right}
          y={14}
          fontSize="10"
          fill={MUTED}
          textAnchor="end"
        >
          LL = {ll}%{sample.pl !== null && !plBad ? `, PL = ${sample.pl}%` : ""}
        </text>
        <Frame
          W={W}
          H={H}
          M={M}
          xs={[10, 15, 20, 25, 30, 40, 50, 60, 80, 100]}
          ys={range(lo, hi, step)}
          x={x}
          y={y}
          xLabel="Number of blows N (log scale)"
          yLabel="Water content w (%)"
        />
        <line
          x1={x(10)}
          x2={x(100)}
          y1={y(fit.a + fit.b)}
          y2={y(fit.a + fit.b * 2)}
          stroke={SERIES[0]}
          strokeWidth="1.6"
        />
        <polyline
          points={`${x(25)},${H - M.bottom} ${x(25)},${y(ll)} ${M.left},${y(ll)}`}
          fill="none"
          stroke={SERIES[1]}
          strokeDasharray="4 3"
        />
        {pts.map((p, i) => (
          <circle
            key={i}
            cx={x(Math.min(100, Math.max(10, p.blows)))}
            cy={y(p.w)}
            r="3.5"
            fill="#fff"
            stroke={INK}
            strokeWidth="1.4"
          >
            <title>{`${p.blows} blows: w = ${p.w}%`}</title>
          </circle>
        ))}
      </svg>
      {fit.b >= 0 && (
        <figcaption className="chart-note warn">
          Water content should fall as the blows rise. These trials do not, so
          check them with the lab.
        </figcaption>
      )}
      {plBad && (
        <figcaption className="chart-note warn">
          The plastic limit ({sample.pl}%) is not below the liquid limit. Check
          it with the lab.
        </figcaption>
      )}
    </figure>
  );
}

// Compaction curve: dry density against water content, a smooth line through the points, the
// maximum dry density at the optimum moisture content, and the zero air voids line when Gs is known.
export function CompactionChart({ sample }: { sample: ReportSample }) {
  const pts = sample.compactionCurve ?? [];
  if (pts.length < 2) return null;
  const W = 320;
  const H = 230;
  const M = { top: 26, right: 12, bottom: 34, left: 44 };
  const wMin =
    Math.floor(Math.min(...pts.map((p) => p.w), sample.omc ?? 99) / 2) * 2 - 2;
  const wMax =
    Math.ceil(Math.max(...pts.map((p) => p.w), sample.omc ?? 0) / 2) * 2 + 2;
  const dds = [
    ...pts.map((p) => p.dd),
    ...(sample.mdd !== null ? [sample.mdd] : []),
  ];
  const lo = Math.floor((Math.min(...dds) - 0.03) * 20) / 20;
  const hi = Math.ceil((Math.max(...dds) + 0.05) * 20) / 20;
  const x = (w: number) =>
    M.left +
    ((w - Math.max(0, wMin)) / (wMax - Math.max(0, wMin))) *
      (W - M.left - M.right);
  const y = (d: number) =>
    H - M.bottom - ((d - lo) / (hi - lo)) * (H - M.top - M.bottom);
  // One peak: dry density rises, then falls (a flat step is fine).
  const turns = pts
    .slice(1, -1)
    .filter((p, i) => (p.dd - pts[i].dd) * (pts[i + 2].dd - p.dd) < 0).length;
  const onePeak = turns <= 1 && !(turns === 1 && pts[1].dd < pts[0].dd);
  // Zero air voids: ρd = Gs·ρw / (1 + w·Gs), with ρw = 1 Mg/m³.
  const zav: string[] = [];
  if (sample.gs) {
    for (let i = 0; i <= 40; i++) {
      const w = Math.max(0, wMin) + ((wMax - Math.max(0, wMin)) * i) / 40;
      const d = sample.gs / (1 + (w / 100) * sample.gs);
      if (d >= lo && d <= hi) zav.push(`${x(w)},${y(d)}`);
    }
  }
  const peak =
    sample.mdd !== null && sample.omc !== null
      ? { w: sample.omc, d: sample.mdd }
      : null;
  const xs = range(Math.max(0, wMin), wMax, wMax - wMin > 16 ? 4 : 2);
  const ys = range(lo, hi, hi - lo > 0.4 ? 0.1 : 0.05).map(
    (v) => Math.round(v * 100) / 100,
  );
  return (
    <figure className="chart chart-small">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Compaction curve, ${sample.code}`}
      >
        <text x={M.left} y={14} fontSize="11" fontWeight="700" fill={INK}>
          {sample.code}
        </text>
        {peak && (
          <text
            x={W - M.right}
            y={14}
            fontSize="10"
            fill={MUTED}
            textAnchor="end"
          >
            MDD = {peak.d} Mg/m³, OMC = {peak.w}%
          </text>
        )}
        <Frame
          W={W}
          H={H}
          M={M}
          xs={xs}
          ys={ys}
          x={x}
          y={y}
          xLabel="Moisture content w (%)"
          yLabel="Dry density (Mg/m³)"
        />
        {zav.length > 1 && (
          <polyline
            points={zav.join(" ")}
            fill="none"
            stroke="#999"
            strokeDasharray="5 3"
          />
        )}
        <path
          d={smoothPath(pts.map((p) => [x(p.w), y(p.dd)]))}
          fill="none"
          stroke={SERIES[0]}
          strokeWidth="1.6"
        />
        {peak && (
          <polyline
            points={`${x(peak.w)},${H - M.bottom} ${x(peak.w)},${y(peak.d)} ${M.left},${y(peak.d)}`}
            fill="none"
            stroke={SERIES[1]}
            strokeDasharray="4 3"
          />
        )}
        {pts.map((p, i) => (
          <circle
            key={i}
            cx={x(p.w)}
            cy={y(p.dd)}
            r="3.5"
            fill="#fff"
            stroke={INK}
            strokeWidth="1.4"
          >
            <title>{`w = ${p.w}%: ρd = ${p.dd} Mg/m³`}</title>
          </circle>
        ))}
      </svg>
      {!onePeak && (
        <figcaption className="chart-note warn">
          The points do not rise to a single peak. Check the readings with the
          lab.
        </figcaption>
      )}
      {zav.length > 1 && (
        <figcaption className="chart-note">
          Dashed grey: zero air voids line (Gs = {sample.gs}).
        </figcaption>
      )}
    </figure>
  );
}

/* ------------------------------ Shear box and oedometer ------------------------------ */

function tickStep(span: number, target = 6) {
  const raw = span / target;
  const p = 10 ** Math.floor(Math.log10(raw || 1));
  const m = raw / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
}

// Shear box: shear stress at failure against normal stress for each test, with the failure line
// τ = c + σ·tan φ fitted through them.
export function ShearBoxChart({ sample }: { sample: ReportSample }) {
  const pts = sample.shearPoints ?? [];
  if (pts.length < 2) return null;
  const W = 320;
  const H = 230;
  const M = { top: 26, right: 12, bottom: 34, left: 40 };
  const fit = lineFit(pts.map((p) => [p.sigma, p.tau]));
  const c = round1(fit.a);
  const phi = round1((Math.atan(fit.b) * 180) / Math.PI);
  const sx = tickStep(Math.max(...pts.map((p) => p.sigma)) * 1.15);
  const maxS =
    Math.ceil((Math.max(...pts.map((p) => p.sigma)) * 1.15) / sx) * sx;
  const sy = tickStep(Math.max(fit.a + fit.b * maxS, ...pts.map((p) => p.tau)));
  const maxT =
    Math.ceil(Math.max(fit.a + fit.b * maxS, ...pts.map((p) => p.tau)) / sy) *
    sy;
  const x = (v: number) => M.left + (v / maxS) * (W - M.left - M.right);
  const y = (v: number) => H - M.bottom - (v / maxT) * (H - M.top - M.bottom);
  const lab =
    sample.cohesion !== null && sample.phi !== null
      ? { c: sample.cohesion, phi: sample.phi }
      : null;
  const differs =
    lab !== null && (Math.abs(lab.c - c) > 3 || Math.abs(lab.phi - phi) > 2);
  return (
    <figure className="chart chart-small">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Shear box test, ${sample.code}`}
      >
        <text x={M.left} y={14} fontSize="11" fontWeight="700" fill={INK}>
          {sample.code}
        </text>
        <text
          x={W - M.right}
          y={14}
          fontSize="10"
          fill={MUTED}
          textAnchor="end"
        >
          c = {c} kN/m², φ = {phi}°
        </text>
        <Frame
          W={W}
          H={H}
          M={M}
          xs={range(0, maxS, sx)}
          ys={range(0, maxT, sy)}
          x={x}
          y={y}
          xLabel="Normal stress σ (kN/m²)"
          yLabel="Shear stress τ (kN/m²)"
        />
        <line
          x1={x(0)}
          y1={y(Math.max(0, fit.a))}
          x2={x(maxS)}
          y2={y(fit.a + fit.b * maxS)}
          stroke={SERIES[0]}
          strokeWidth="1.6"
        />
        {pts.map((p, i) => (
          <circle
            key={i}
            cx={x(p.sigma)}
            cy={y(p.tau)}
            r="3.5"
            fill="#fff"
            stroke={INK}
            strokeWidth="1.4"
          >
            <title>{`σ = ${p.sigma} kN/m²: τ = ${p.tau} kN/m²`}</title>
          </circle>
        ))}
      </svg>
      {lab && (
        <figcaption className={differs ? "chart-note warn" : "chart-note"}>
          Line of best fit through the tests. The lab sheet gives c = {lab.c}{" "}
          kN/m², φ = {lab.phi}°
          {differs
            ? ", which does not match the plotted tests. Check it with the lab."
            : "."}
        </figcaption>
      )}
    </figure>
  );
}

// Oedometer: compression against root time under each load step (Taylor's method).
export function ConsolidationChart({ sample }: { sample: ReportSample }) {
  const pts = sample.consolTime ?? [];
  if (pts.length < 3) return null;
  const steps = [...new Set(pts.map((p) => p.p))].slice(0, 8);
  const W = 320;
  const H = 230;
  const M = { top: 26, right: 12, bottom: 34, left: 40 };
  const rt = Math.sqrt(Math.max(...pts.map((p) => p.t)));
  const sx = tickStep(rt);
  const maxX = Math.ceil(rt / sx) * sx || 1;
  const maxD = Math.max(...pts.map((p) => p.d));
  // Most of the compression often happens in the first seconds (bedding in). When it does, the
  // zero readings are left off so the shape of the curve after them can be read.
  const later = pts.filter((p) => p.t > 0);
  const minLater = later.length ? Math.min(...later.map((p) => p.d)) : 0;
  const zoom = later.length >= 3 && minLater > 0.5 * maxD;
  const shown = zoom ? later : pts;
  const sy = tickStep(maxD - (zoom ? minLater : 0));
  const loY = zoom ? Math.floor(minLater / sy) * sy : 0;
  const maxY = Math.ceil(maxD / sy) * sy || 1;
  const x = (v: number) => M.left + (v / maxX) * (W - M.left - M.right);
  // Compression grows downwards, as on a dial gauge plot.
  const y = (v: number) =>
    M.top + ((v - loY) / (maxY - loY || 1)) * (H - M.top - M.bottom);
  const dec = (String(sy).split(".")[1] ?? "").length;
  return (
    <figure className="chart chart-small">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Consolidation, ${sample.code}`}
      >
        <text x={M.left} y={14} fontSize="11" fontWeight="700" fill={INK}>
          {sample.code}
        </text>
        <text
          x={W - M.right}
          y={14}
          fontSize="10"
          fill={MUTED}
          textAnchor="end"
        >
          {sample.cv !== null
            ? `cv = ${Number(sample.cv.toPrecision(3))} m²/yr`
            : ""}
        </text>
        <Frame
          W={W}
          H={H}
          M={M}
          xs={range(0, maxX, sx)}
          ys={range(loY, maxY, sy).map((v) => Number(v.toFixed(dec)))}
          x={x}
          y={y}
          xLabel="√time (√minutes)"
          yLabel="Compression (mm)"
        />
        {steps.map((p, i) => {
          const s = shown.filter((q) => q.p === p);
          const color = SERIES[i % SERIES.length];
          return (
            <g key={p}>
              <polyline
                points={s
                  .map((q) => `${x(Math.sqrt(q.t))},${y(q.d)}`)
                  .join(" ")}
                fill="none"
                stroke={color}
                strokeWidth="1.5"
              />
              {s.map((q, k) => (
                <circle
                  key={k}
                  cx={x(Math.sqrt(q.t))}
                  cy={y(q.d)}
                  r="2.4"
                  fill={color}
                >
                  <title>{`${p} kN/m², ${q.t} min: ${q.d} mm`}</title>
                </circle>
              ))}
            </g>
          );
        })}
      </svg>
      <figcaption className="chart-note">
        {steps.length === 1
          ? `One load step, ${steps[0]} kN/m².`
          : `Load steps: ${steps.join(", ")} kN/m².`}
        {sample.mv !== null
          ? ` mv = ${Number(sample.mv.toPrecision(3))} m²/MN.`
          : ""}
        {zoom
          ? ` The specimen had compressed ${Number(minLater.toFixed(2))} mm by the first reading, so the plot starts there.`
          : ""}
      </figcaption>
    </figure>
  );
}

// Oedometer: void ratio at the end of each load step against pressure (log scale).
export function VoidRatioChart({ sample }: { sample: ReportSample }) {
  const pts = (sample.voidRatio ?? []).filter((p) => p.p > 0);
  if (pts.length < 2) return null;
  const W = 320;
  const H = 230;
  const M = { top: 26, right: 12, bottom: 34, left: 40 };
  const lg = Math.log10;
  const lo = Math.floor(lg(Math.min(...pts.map((p) => p.p))));
  const hi = Math.max(lo + 1, Math.ceil(lg(Math.max(...pts.map((p) => p.p)))));
  const es = pts.map((p) => p.e);
  const sy = tickStep(Math.max(...es) - Math.min(...es) || 0.1, 5);
  const eLo = Math.floor(Math.min(...es) / sy) * sy;
  const eHi = Math.ceil(Math.max(...es) / sy) * sy || eLo + sy;
  const x = (v: number) =>
    M.left + ((lg(v) - lo) / (hi - lo)) * (W - M.left - M.right);
  const y = (v: number) =>
    H - M.bottom - ((v - eLo) / (eHi - eLo || 1)) * (H - M.top - M.bottom);
  const xs: number[] = [];
  for (let k = lo; k <= hi; k++) xs.push(10 ** k);
  return (
    <figure className="chart chart-small">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Void ratio against pressure, ${sample.code}`}
      >
        <text x={M.left} y={14} fontSize="11" fontWeight="700" fill={INK}>
          {sample.code}
        </text>
        <Frame
          W={W}
          H={H}
          M={M}
          xs={xs}
          ys={range(eLo, eHi, sy).map((v) => Number(v.toFixed(2)))}
          x={x}
          y={y}
          xLabel="Pressure p (kN/m², log scale)"
          yLabel="Void ratio e"
        />
        <polyline
          points={pts.map((p) => `${x(p.p)},${y(p.e)}`).join(" ")}
          fill="none"
          stroke={SERIES[0]}
          strokeWidth="1.6"
        />
        {pts.map((p, i) => (
          <circle
            key={i}
            cx={x(p.p)}
            cy={y(p.e)}
            r="3.2"
            fill="#fff"
            stroke={INK}
            strokeWidth="1.4"
          >
            <title>{`${p.p} kN/m²: e = ${p.e}`}</title>
          </circle>
        ))}
      </svg>
    </figure>
  );
}

/* ------------------------------ Trial pit / borehole logs ------------------------------ */

// The tests run on a sample, short as on a log sheet.
export function testsOf(s: ReportSample) {
  const t: string[] = [];
  if (s.moisture !== null) t.push(`w = ${s.moisture}%`);
  if (s.curve.length >= 2 || s.fines !== null) t.push("PSD");
  if (s.ll !== null || s.nonPlastic) t.push("LL/PL");
  if (s.gs !== null) t.push("Gs");
  if (s.mdd !== null) t.push("Compaction");
  if (s.cbr !== null) t.push("CBR");
  if (s.cohesion !== null || (s.shearPoints?.length ?? 0) > 0)
    t.push("Shear box");
  if (s.cv !== null || s.mv !== null || (s.consolTime?.length ?? 0) > 0)
    t.push("Oedometer");
  return t;
}

function wrap(text: string, width: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (line && (line + " " + word).length > width) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines;
}

// A log sheet for one hole: depth scale, soil column, description of each layer, the samples
// taken with the tests run on them, and the water level.
export function HoleLog({
  hole,
  samples,
}: {
  hole: ReportHole;
  samples: ReportSample[];
}) {
  const placed = samples.filter((s) => s.depth !== null);
  const deepest = Math.max(
    0.5,
    ...hole.layers.map((l) => l.base),
    ...placed.map((s) => (s.depth ?? 0) + 0.25),
    ...(hole.water !== null ? [hole.water] : []),
  );
  const maxD = niceMax(deepest, 0.5);
  const W = 640;
  const H = Math.min(520, Math.max(280, 70 * maxD + 60));
  const M = { top: 40, bottom: 14 };
  const y = (d: number) => M.top + (d / maxD) * (H - M.top - M.bottom);
  const col = { depth: 8, soil: 64, desc: 116, samp: 418, end: W - 8 };
  const step = maxD > 6 ? 1 : maxD > 3 ? 0.5 : 0.25;
  const head = (x: number, label: string) => (
    <text x={x + 5} y={M.top - 10} fontSize="10" fontWeight="700" fill={INK}>
      {label}
    </text>
  );
  return (
    <figure className="chart hole-log">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Log of ${hole.code}`}
      >
        <text x={col.depth} y={16} fontSize="12" fontWeight="700" fill={INK}>
          {hole.code}
        </text>
        <text x={col.end} y={16} fontSize="10" fill={MUTED} textAnchor="end">
          {hole.water !== null
            ? `Water struck at ${hole.water} m`
            : "Groundwater: not in the files"}
        </text>
        <rect
          x={col.depth}
          y={M.top - 24}
          width={col.end - col.depth}
          height={H - M.top - M.bottom + 24}
          fill="none"
          stroke="#888"
        />
        {[col.soil, col.desc, col.samp].map((x) => (
          <line
            key={x}
            x1={x}
            x2={x}
            y1={M.top - 24}
            y2={H - M.bottom}
            stroke="#888"
          />
        ))}
        <line x1={col.depth} x2={col.end} y1={M.top} y2={M.top} stroke="#888" />
        {head(col.depth, "Depth (m)")}
        {head(col.soil, "Legend")}
        {head(col.desc, "Description")}
        {head(col.samp, "Samples and tests")}
        {range(0, maxD, step).map((d) => (
          <g key={d}>
            <line
              x1={col.soil - 6}
              x2={col.soil}
              y1={y(d)}
              y2={y(d)}
              stroke="#888"
            />
            <text
              x={col.soil - 9}
              y={y(d) + 3}
              fontSize="9"
              fill={MUTED}
              textAnchor="end"
            >
              {d.toFixed(2)}
            </text>
          </g>
        ))}
        {hole.layers.map((l) => {
          const s = soilOf(l.description);
          const lines = wrap(l.description, 52);
          const room = Math.max(1, Math.floor((y(l.base) - y(l.top) - 4) / 11));
          return (
            <g key={`${l.top}-${l.base}`}>
              <rect
                x={col.soil}
                y={y(l.top)}
                width={col.desc - col.soil}
                height={Math.max(1, y(l.base) - y(l.top))}
                fill={s.fill}
                stroke="#666"
                strokeWidth="0.6"
              />
              <line
                x1={col.desc}
                x2={col.samp}
                y1={y(l.base)}
                y2={y(l.base)}
                stroke="#bbb"
              />
              {lines.slice(0, room).map((t, k) => (
                <text
                  key={k}
                  x={col.desc + 6}
                  y={y(l.top) + 12 + k * 11}
                  fontSize="9.5"
                  fill={INK}
                >
                  {k === room - 1 && lines.length > room ? `${t}…` : t}
                </text>
              ))}
            </g>
          );
        })}
        {hole.layers.length === 0 && (
          <text x={col.desc + 6} y={M.top + 16} fontSize="9.5" fill={MUTED}>
            {wrap(
              "The soil was not described in the files. Upload the field log sheet to fill this in.",
              52,
            ).map((t, k) => (
              <tspan key={k} x={col.desc + 6} dy={k ? 11 : 0}>
                {t}
              </tspan>
            ))}
          </text>
        )}
        {placed.map((s) => {
          const d = s.depth ?? 0;
          const tests = wrap(testsOf(s).join(", "), 30);
          return (
            <g key={s.code}>
              <rect
                x={col.samp + 5}
                y={y(d) - 4}
                width="8"
                height="8"
                fill={INK}
              />
              <text x={col.samp + 18} y={y(d) + 3} fontSize="9.5" fill={INK}>
                {d.toFixed(2)} m{tests.length ? `: ${tests[0]}` : ""}
              </text>
              {tests.slice(1, 3).map((t, k) => (
                <text
                  key={k}
                  x={col.samp + 18}
                  y={y(d) + 14 + k * 11}
                  fontSize="9.5"
                  fill={MUTED}
                >
                  {t}
                </text>
              ))}
            </g>
          );
        })}
        {hole.water !== null && (
          <g>
            <line
              x1={col.soil}
              x2={col.desc}
              y1={y(hole.water)}
              y2={y(hole.water)}
              stroke="#257de0"
              strokeWidth="2"
            />
            <text
              x={(col.soil + col.desc) / 2}
              y={y(hole.water) - 3}
              fontSize="10"
              fill="#257de0"
              textAnchor="middle"
            >
              ▼
            </text>
          </g>
        )}
      </svg>
    </figure>
  );
}
