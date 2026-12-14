"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Icon } from "@/components/Icon";
import { useSession } from "@/components/Session";
import { useProject } from "@/components/useProject";
import { api, errorText } from "@/lib/api";
import { GradingChart } from "@/components/GradingChart";
import type { DocValue, LabReport, ReportSample } from "@/lib/types";

const TESTS: { test: string; title: string; fields: [string, string][] }[] = [
  { test: "moisture", title: "Natural moisture content", fields: [["moisture_content", "w (%)"], ["tin_mass", "Tin (g)"], ["wet_tin_mass", "Wet + tin (g)"], ["dry_tin_mass", "Dry + tin (g)"]] },
  { test: "atterberg", title: "Atterberg limits", fields: [["liquid_limit", "LL (%)"], ["plastic_limit", "PL (%)"], ["plasticity_index", "PI (%)"]] },
  { test: "grading", title: "Particle size distribution", fields: [["percent_gravel", "Gravel (%)"], ["percent_sand", "Sand (%)"], ["percent_fines", "Fines (%)"]] },
  { test: "compaction", title: "Compaction", fields: [["max_dry_density", "MDD (Mg/m³)"], ["optimum_moisture", "OMC (%)"]] },
  { test: "shear_box", title: "Shear strength", fields: [["cohesion", "c′ (kPa)"], ["friction_angle", "φ′ (°)"], ["bulk_unit_weight", "γ (kN/m³)"]] },
  { test: "cbr", title: "California bearing ratio", fields: [["cbr", "CBR (%)"]] },
  { test: "consolidation", title: "Consolidation (oedometer)", fields: [["cv", "cv (m²/yr)"], ["mv", "mv (m²/MN)"]] },
  { test: "specific_gravity", title: "Specific gravity", fields: [["specific_gravity", "Gs"]] },
  { test: "spt", title: "Standard penetration test", fields: [["depth_top", "Depth (m)"], ["spt_n", "N"]] },
  { test: "water", title: "Groundwater", fields: [["water_strike", "Water struck (m)"]] },
];

function n(v: number | null, digits = 1) {
  if (v === null || v === undefined) return "–";
  const p = 10 ** digits;
  return String(Math.round(v * p) / p);
}

/** Samples worth a line in the classification table: those with grading or limits. */
function classified(samples: ReportSample[]) {
  return samples.filter((s) => s.curve.length > 0 || s.fines !== null || s.ll !== null);
}

// Gravel and sand by the standard's gravel boundary: 2 mm (BS 5930) or 4.75 mm (USCS).
function fractionsOf(s: ReportSample, gravelSize = 4.75) {
  if (gravelSize !== 2) return { gravel: s.gravel, sand: s.sand };
  const gravel = s.passing2 !== null ? Math.round((100 - s.passing2) * 10) / 10 : null;
  const sand = gravel !== null && s.fines !== null ? Math.round((100 - gravel - s.fines) * 10) / 10 : null;
  return { gravel, sand };
}

function depthOf(s: ReportSample) {
  return s.depth === null ? "–" : `${s.depth} m`;
}

/** Groups samples by hole so each grading chart stays readable (eight curves at most). */
function byHole(samples: ReportSample[]) {
  const out = new Map<string, ReportSample[]>();
  for (const s of samples) {
    if (s.curve.length < 2) continue;
    const key = s.hole || "Other";
    out.set(key, [...(out.get(key) ?? []), s]);
  }
  return [...out.entries()];
}

function sampleOf(v: DocValue) {
  return v.sampleCode || v.boreholeCode || "—";
}

export default function ResultsPage() {
  const { id } = useParams<{ id: string }>();
  const { session } = useSession();
  const { project, checklist } = useProject(id);
  const [values, setValues] = useState<DocValue[] | null>(null);
  const [report, setReport] = useState<LabReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<DocValue[]>(`/projects/${id}/values`).then(setValues).catch((e) => setError(errorText(e)));
    api<LabReport>(`/projects/${id}/report`).then(setReport).catch((e) => setError(errorText(e)));
  }, [id]);

  const ready = checklist?.readyToReport ?? false;
  const strata = (values ?? []).filter((v) => v.test === "strata" && v.field === "description");

  return (
    <AppShell
      crumbs={
        <>
          <Link href={`/projects/${id}`}>{project?.values.projectName ?? "Project"}</Link> / <span>Results</span>
        </>
      }
    >
      <main className="page report">
        <div className="page-head no-print">
          <div>
            <span className="muted small">Results and report</span>
            <h1 style={{ marginTop: 4 }}>{ready ? "Ready to report" : "Report draft"}</h1>
          </div>
          <div className="row">
            <button className="btn" onClick={() => window.print()}>
              <Icon name="Printer" size={18} /> Print summary
            </button>
            <Link className="btn primary" href={`/projects/${id}/report`}>
              <Icon name="DocumentText" size={18} /> Full report
            </Link>
          </div>
        </div>
        {!ready && checklist && (
          <div className="banner warn no-print">
            <Icon name="Warning2" />
            <span>
              Not ready to issue: {checklist.needsYou > 0 && `${checklist.needsYou} values to confirm. `}
              {checklist.done < checklist.total && `${checklist.total - checklist.done} test${checklist.total - checklist.done === 1 ? "" : "s"} missing. `}
              {checklist.reading > 0 && "Still reading documents. "}
              The printout is marked DRAFT until this is done.
            </span>
          </div>
        )}
        {error && <div className="banner bad">{error}</div>}

        <article className="card pad stack sheet-print">
          {!ready && <div className="draft-mark">DRAFT</div>}
          <header className="report-head">
            <div>
              <span className="muted small">{session.organization?.name}</span>
              <h2 style={{ fontSize: 22, lineHeight: "28px", marginTop: 4 }}>Summary of laboratory test results</h2>
              <p className="muted">
                {project?.values.projectName} · {project?.values.siteName}, {project?.values.region}
              </p>
            </div>
            <dl className="report-meta">
              <dt>Project</dt>
              <dd className="mono">{project?.values.projectId}</dd>
              <dt>Client</dt>
              <dd>{project?.values.client}</dd>
              <dt>Prepared by</dt>
              <dd>{session.user.name}</dd>
              <dt>Date</dt>
              <dd>{new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</dd>
            </dl>
          </header>

          {values === null && <span className="spinner" />}
          {values?.length === 0 && <p className="muted">No values yet. Upload the lab results first.</p>}

          {report && report.samples.length + report.holes.length > 0 && (
            <>
              <section className="stack" style={{ gap: 8 }}>
                <h3>Summary</h3>
                <ul className="report-summary">
                  {report.summary.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </section>

              {classified(report.samples).length > 0 && (
                <section className="stack" style={{ gap: 8 }}>
                  <h3>Soil classification</h3>
                  <div style={{ overflowX: "auto" }}>
                    <table className="results">
                      <thead>
                        <tr>
                          <th>Sample</th>
                          <th>Depth</th>
                          <th>Gravel % &gt;{report.standard?.gravel ?? 4.75} mm</th>
                          <th>Sand %</th>
                          <th>Fines %</th>
                          <th>Cu</th>
                          <th>Cc</th>
                          <th>w %</th>
                          <th>LL %</th>
                          <th>PI %</th>
                          <th className="class-cell">{report.standard?.classification ?? "USCS"}</th>
                          <th className="class-cell">AASHTO</th>
                        </tr>
                      </thead>
                      <tbody>
                        {classified(report.samples).map((s) => (
                          <tr key={s.code}>
                            <th className="mono">{s.code}</th>
                            <td>{depthOf(s)}</td>
                            <td>{n(fractionsOf(s, report.standard?.gravel).gravel)}</td>
                            <td>{n(fractionsOf(s, report.standard?.gravel).sand)}</td>
                            <td>{n(s.fines)}</td>
                            <td>{n(s.cu)}</td>
                            <td>{n(s.cc, 2)}</td>
                            <td title={s.moistureN > 1 ? `Average of ${s.moistureN} determinations` : undefined}>{n(s.moisture)}</td>
                            <td>{n(s.ll)}</td>
                            <td>{s.nonPlastic ? "NP" : n(s.pi)}</td>
                            <td className="class-cell">
                              {s.class.symbol ? (
                                <>
                                  <b>{s.class.symbol}</b> {s.class.name}
                                </>
                              ) : (
                                "–"
                              )}
                              {s.class.note && <small>{s.class.note}</small>}
                            </td>
                            <td className="class-cell">
                              {s.aashto.symbol ? <b>{s.aashto.symbol}</b> : "–"}
                              {s.aashto.name && <small>{s.aashto.name}</small>}
                              {s.aashto.note && <small>{s.aashto.note}</small>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {byHole(report.samples).length > 0 && (
                <section className="stack" style={{ gap: 8 }}>
                  <h3>Particle size distribution</h3>
                  <div className="grading-grid">
                    {byHole(report.samples).map(([hole, list]) => (
                      <GradingChart key={hole} title={hole} samples={list} gravel={report.standard?.gravel} fines={report.standard?.fines} />
                    ))}
                  </div>
                </section>
              )}

              {report.samples.some((s) => s.cohesion !== null || s.mv !== null || s.cv !== null || s.gs !== null || s.mdd !== null) && (
                <section className="stack" style={{ gap: 8 }}>
                  <h3>Compaction, strength and compressibility</h3>
                  <div style={{ overflowX: "auto" }}>
                    <table className="results">
                      <thead>
                        <tr>
                          <th>Sample</th>
                          <th>MDD (Mg/m³)</th>
                          <th>OMC (%)</th>
                          <th>c′ (kPa)</th>
                          <th>φ′ (°)</th>
                          <th>γ (kN/m³)</th>
                          <th>cv (m²/yr)</th>
                          <th>mv (m²/MN)</th>
                          <th>Gs</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.samples
                          .filter((s) => s.cohesion !== null || s.mv !== null || s.cv !== null || s.gs !== null || s.mdd !== null)
                          .map((s) => (
                            <tr key={s.code}>
                              <th className="mono">{s.code}</th>
                              <td>{n(s.mdd, 3)}</td>
                              <td>{n(s.omc)}</td>
                              <td>{n(s.cohesion)}</td>
                              <td>{n(s.phi)}</td>
                              <td>{n(s.unitWeight, 2)}</td>
                              <td>{n(s.cv, 2)}</td>
                              <td>
                                {n(s.mv, 3)}
                                {s.mvTo !== null && (
                                  <span className="muted small">
                                    {" "}
                                    ({s.mvFrom !== null ? `${s.mvFrom}–` : "≤ "}
                                    {s.mvTo} kPa)
                                  </span>
                                )}
                              </td>
                              <td>{n(s.gs, 2)}</td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {report.foundation && (
                <section className="stack" style={{ gap: 8 }}>
                  <h3>Bearing capacity from the laboratory results</h3>
                  <p className="muted small">
                    For {report.foundation.footing} founded at each sample depth. {report.foundation.equation}, with c′ and φ′ from the shear box and γ from its bulk density.
                  </p>
                  <div style={{ overflowX: "auto" }}>
                    <table className="results">
                      <thead>
                        <tr>
                          <th>Sample</th>
                          <th>D (m)</th>
                          <th>c′ (kPa)</th>
                          <th>φ′ (°)</th>
                          <th>γ (kN/m³)</th>
                          <th>Nc</th>
                          <th>Nq</th>
                          <th>Nγ</th>
                          <th>q_ult (kPa)</th>
                          <th>{report.foundation.qaSymbol ?? "q_a"} (kPa)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.foundation.rows.map((r) => (
                          <tr key={r.sample}>
                            <th className="mono">{r.sample}</th>
                            <td>{r.depth}</td>
                            <td>{r.c}</td>
                            <td>{r.phi}</td>
                            <td>
                              {r.gamma}
                              {r.gammaAssumed ? "*" : ""}
                            </td>
                            <td>{r.nc}</td>
                            <td>{r.nq}</td>
                            <td>{r.ng}</td>
                            <td>{Math.round(r.qult)}</td>
                            <td>
                              <b>{Math.round(r.qa)}</b>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <ul className="report-summary">
                    {report.foundation.averages.map((a) => (
                      <li key={a.depth}>
                        Average {report.foundation?.qaName ?? "allowable bearing pressure"} at {a.label} m: <b>{Math.round(a.qa)} kPa</b> ({a.holes.join(", ")}).
                      </li>
                    ))}
                    {(report.foundation.settlement ?? []).map((c) => (
                      <li key={`s-${c.depth}`}>
                        Settlement at {c.depth} m under {Math.round(c.pressure)} kPa:{" "}
                        {c.total !== null ? (
                          <>
                            <b>{c.total} mm</b> (Σ mv·Δσ·H, mv {c.mv} m²/MN from {c.sources.join(", ")}). {c.note}
                          </>
                        ) : (
                          c.note
                        )}
                      </li>
                    ))}
                    {(report.foundation.notes ?? []).map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </section>
              )}

              {report.holes.some((h) => h.layers.length > 0) && (
                <section className="stack" style={{ gap: 8 }}>
                  <h3>Trial pit and borehole logs</h3>
                  <div className="pit-log">
                    {report.holes
                      .filter((h) => h.layers.length > 0)
                      .map((h) => (
                        <div key={h.code}>
                          <b className="mono">{h.code}</b>
                          <ol>
                            {h.layers.map((l) => (
                              <li key={`${l.top}-${l.base}`}>
                                <span>
                                  {l.top}–{l.base} m
                                </span>
                                {l.description}
                              </li>
                            ))}
                          </ol>
                        </div>
                      ))}
                  </div>
                </section>
              )}

              {report.samples.some((s) => s.remarks.length > 0) && (
                <section className="stack" style={{ gap: 8 }}>
                  <h3>Remarks by sample</h3>
                  <dl className="stack" style={{ gap: 10, margin: 0 }}>
                    {report.samples
                      .filter((s) => s.remarks.length > 0)
                      .map((s) => (
                        <div key={s.code}>
                          <dt className="mono" style={{ fontWeight: 600 }}>
                            {s.code}
                            {s.layer && <span className="muted"> · logged as {s.layer}</span>}
                          </dt>
                          <dd style={{ margin: "2px 0 0" }}>
                            <ul style={{ margin: 0, paddingLeft: 20 }}>
                              {s.remarks.map((r) => (
                                <li key={r}>{r}</li>
                              ))}
                            </ul>
                          </dd>
                        </div>
                      ))}
                  </dl>
                </section>
              )}

              <h3 style={{ marginTop: 8 }}>Test values as read</h3>
            </>
          )}

          {TESTS.map((t) => {
            const list = (values ?? []).filter((v) => v.test === t.test);
            if (list.length === 0) return null;
            const samples = [...new Set(list.map(sampleOf))].sort();
            const cols = t.fields.filter(([f]) => list.some((v) => v.field === f));
            return (
              <section key={t.test} className="stack" style={{ gap: 8 }}>
                <h3>{t.title}</h3>
                <div style={{ overflowX: "auto" }}>
                  <table className="results">
                    <thead>
                      <tr>
                        <th>Sample</th>
                        {cols.map(([f, label]) => (
                          <th key={f}>{label}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {samples.map((s) => (
                        <tr key={s}>
                          <th className="mono">{s}</th>
                          {cols.map(([f]) => {
                            const v = list.find((x) => sampleOf(x) === s && x.field === f);
                            return (
                              <td key={f} className={v?.status === "needs_you" ? "open" : undefined} title={v?.note || undefined}>
                                {v ? v.value : "–"}
                                {v?.status === "needs_you" && " ?"}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            );
          })}

          {strata.length > 0 && !report?.holes.some((h) => h.layers.length > 0) && (
            <section className="stack" style={{ gap: 8 }}>
              <h3>Soil descriptions</h3>
              <table className="results">
                <thead>
                  <tr>
                    <th>Hole</th>
                    <th>Description</th>
                  </tr>
                </thead>
                <tbody>
                  {strata.map((v) => (
                    <tr key={v.id}>
                      <th className="mono">{sampleOf(v)}</th>
                      <td style={{ textAlign: "left" }}>{v.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          <footer className="muted small" style={{ borderTop: "1px solid var(--line-soft)", paddingTop: 12 }}>
            Values marked “?” were not confirmed by an engineer at the time of printing. Moisture contents and plasticity indices are recalculated from the raw readings where they were given. {report?.standard?.classNote}
          </footer>
        </article>
      </main>
    </AppShell>
  );
}
