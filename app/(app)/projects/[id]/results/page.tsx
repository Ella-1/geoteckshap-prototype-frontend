"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Icon } from "@/components/Icon";
import { useSession } from "@/components/Session";
import { useProject } from "@/components/useProject";
import { api, errorText } from "@/lib/api";
import type { DocValue } from "@/lib/types";

const TESTS: { test: string; title: string; fields: [string, string][] }[] = [
  { test: "moisture", title: "Natural moisture content", fields: [["moisture_content", "w (%)"], ["tin_mass", "Tin (g)"], ["wet_tin_mass", "Wet + tin (g)"], ["dry_tin_mass", "Dry + tin (g)"]] },
  { test: "atterberg", title: "Atterberg limits", fields: [["liquid_limit", "LL (%)"], ["plastic_limit", "PL (%)"], ["plasticity_index", "PI (%)"]] },
  { test: "grading", title: "Particle size distribution", fields: [["percent_gravel", "Gravel (%)"], ["percent_sand", "Sand (%)"], ["percent_fines", "Fines (%)"]] },
  { test: "compaction", title: "Compaction", fields: [["max_dry_density", "MDD (Mg/m³)"], ["optimum_moisture", "OMC (%)"]] },
  { test: "shear_box", title: "Shear strength", fields: [["cohesion", "c′ (kPa)"], ["friction_angle", "φ′ (°)"]] },
  { test: "cbr", title: "California bearing ratio", fields: [["cbr", "CBR (%)"]] },
  { test: "spt", title: "Standard penetration test", fields: [["depth_top", "Depth (m)"], ["spt_n", "N"]] },
  { test: "water", title: "Groundwater", fields: [["water_strike", "Water struck (m)"]] },
];

function sampleOf(v: DocValue) {
  return v.sampleCode || v.boreholeCode || "—";
}

export default function ResultsPage() {
  const { id } = useParams<{ id: string }>();
  const { session } = useSession();
  const { project, checklist } = useProject(id);
  const [values, setValues] = useState<DocValue[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<DocValue[]>(`/projects/${id}/values`).then(setValues).catch((e) => setError(errorText(e)));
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
          <button className="btn primary" onClick={() => window.print()}>
            <Icon name="Printer" size={18} /> Print or save as PDF
          </button>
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

          {strata.length > 0 && (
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
            Values marked “?” were not confirmed by an engineer at the time of printing. Moisture contents and plasticity indices are recalculated from the raw readings where they were given.
          </footer>
        </article>
      </main>
    </AppShell>
  );
}
