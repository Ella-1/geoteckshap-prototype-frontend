"use client";

import { useRef, useState } from "react";
import type { ReportSample } from "@/lib/types";

// Categorical slots in fixed order (validated on the app's dark surface; print uses the light steps).
const SLOTS = 8;
const W = 520;
const H = 300;
const M = { top: 26, right: 16, bottom: 40, left: 44 };
const TICKS = [0.075, 0.15, 0.3, 0.6, 1.18, 2, 4.75, 10, 20, 37.5, 75];

function fmt(n: number) {
  return String(Math.round(n * 1000) / 1000);
}

/** Grading curves (% passing against sieve size, log scale) for up to eight samples. */
export function GradingChart({ samples, title, gravel = 4.75, fines = 0.075 }: { samples: ReportSample[]; title: string; gravel?: number; fines?: number }) {
  const list = samples.filter((s) => s.curve.length >= 2).slice(0, SLOTS);
  const box = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<{ x: number; y: number; code: string; size: number; passing: number } | null>(null);
  if (list.length === 0) return null;

  const sizes = list.flatMap((s) => s.curve.map((p) => p.size));
  const lo = Math.min(0.05, ...sizes);
  const hi = Math.max(10, ...sizes) * 1.15;
  const x = (mm: number) => M.left + ((Math.log10(mm) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo))) * (W - M.left - M.right);
  const y = (p: number) => M.top + (1 - p / 100) * (H - M.top - M.bottom);
  const points = list.flatMap((s, i) => s.curve.map((p) => ({ code: s.code, slot: i, size: p.size, passing: p.passing, px: x(p.size), py: y(p.passing) })));

  function move(e: React.PointerEvent<SVGSVGElement>) {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    const mx = ((e.clientX - r.left) / r.width) * W;
    const my = ((e.clientY - r.top) / r.height) * H;
    let best = null as (typeof points)[number] | null;
    let dist = 30;
    for (const p of points) {
      const d = Math.hypot(p.px - mx, p.py - my);
      if (d < dist) {
        dist = d;
        best = p;
      }
    }
    setHover(best ? { x: best.px, y: best.py, code: best.code, size: best.size, passing: best.passing } : null);
  }

  return (
    <figure className="grading">
      <figcaption>
        <b>{title}</b>
        <span className="grading-legend">
          {list.map((s, i) => (
            <span key={s.code}>
              <i className={`sw s${i + 1}`} aria-hidden="true" />
              {s.code}
            </span>
          ))}
        </span>
      </figcaption>
      <div className="grading-plot">
        <svg ref={box} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Grading curves: ${list.map((s) => s.code).join(", ")}`} onPointerMove={move} onPointerLeave={() => setHover(null)}>
          {[0, 20, 40, 60, 80, 100].map((p) => (
            <g key={p}>
              <line className="grid" x1={M.left} x2={W - M.right} y1={y(p)} y2={y(p)} />
              <text className="tick" x={M.left - 8} y={y(p) + 4} textAnchor="end">
                {p}
              </text>
            </g>
          ))}
          {TICKS.filter((t) => t >= lo && t <= hi).map((t) => (
            <text key={t} className="tick" x={x(t)} y={H - M.bottom + 16} textAnchor="middle">
              {t}
            </text>
          ))}
          {/* Boundaries by the standard: BS 5930 fines < 0.063 mm < sand < 2 mm < gravel; USCS 0.075 and 4.75 mm */}
          {[fines, gravel].map((b) => (
            <line key={b} className="bound" x1={x(b)} x2={x(b)} y1={M.top} y2={H - M.bottom} />
          ))}
          <text className="zone" x={(M.left + x(fines)) / 2} y={M.top - 8} textAnchor="middle">
            Fines
          </text>
          <text className="zone" x={(x(fines) + x(gravel)) / 2} y={M.top - 8} textAnchor="middle">
            Sand
          </text>
          <text className="zone" x={(x(gravel) + W - M.right) / 2} y={M.top - 8} textAnchor="middle">
            Gravel
          </text>
          <text className="tick" x={(M.left + W - M.right) / 2} y={H - 6} textAnchor="middle">
            Sieve size (mm, log scale)
          </text>
          <text className="tick" transform={`translate(12 ${(M.top + H - M.bottom) / 2}) rotate(-90)`} textAnchor="middle">
            % passing
          </text>
          {list.map((s, i) => (
            <g key={s.code} className={`series s${i + 1}`}>
              <polyline points={s.curve.map((p) => `${x(p.size)},${y(p.passing)}`).join(" ")} />
              {s.curve.map((p) => (
                <circle key={p.size} cx={x(p.size)} cy={y(p.passing)} r={4} />
              ))}
            </g>
          ))}
          {hover && <line className="cross" x1={hover.x} x2={hover.x} y1={M.top} y2={H - M.bottom} />}
        </svg>
        {hover && (
          <div className="grading-tip" style={{ left: `${(hover.x / W) * 100}%`, top: `${(hover.y / H) * 100}%` }}>
            <b>{hover.code}</b>
            <span>
              {fmt(hover.size)} mm: {fmt(hover.passing)}% passing
            </span>
          </div>
        )}
      </div>
      <details className="no-print">
        <summary className="muted small">Show as a table</summary>
        <SieveTable samples={list} />
      </details>
    </figure>
  );
}

export function SieveTable({ samples }: { samples: ReportSample[] }) {
  const sizes = [...new Set(samples.flatMap((s) => s.curve.map((p) => p.size)))].sort((a, b) => b - a);
  return (
    <div style={{ overflowX: "auto" }}>
      <table className="results">
        <thead>
          <tr>
            <th>Sieve (mm)</th>
            {samples.map((s) => (
              <th key={s.code}>{s.code}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sizes.map((mm) => (
            <tr key={mm}>
              <th className="mono">{fmt(mm)}</th>
              {samples.map((s) => {
                const p = s.curve.find((c) => c.size === mm);
                return <td key={s.code}>{p ? fmt(p.passing) : "–"}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
