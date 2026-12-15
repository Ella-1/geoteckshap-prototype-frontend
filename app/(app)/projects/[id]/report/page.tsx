"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Fragment, useEffect, useState, type ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import { Icon } from "@/components/Icon";
import { useSession } from "@/components/Session";
import { useProject } from "@/components/useProject";
import { GradingChart } from "@/components/GradingChart";
import { SiteEditor } from "@/components/report/SiteEditor";
import { SiteMap } from "@/components/report/SiteMap";
import {
  BearingChart,
  CompactionChart,
  ConsolidationChart,
  FlowCurveChart,
  HoleLog,
  PlasticityChart,
  ProfileChart,
  ShearBoxChart,
  ShearChart,
  SptChart,
  VoidRatioChart,
} from "@/components/report/Charts";
import { api, errorText } from "@/lib/api";
import type {
  DesignStandard,
  Foundation,
  LabReport,
  ReportHole,
  ReportSample,
} from "@/lib/types";

function n(v: number | null | undefined, digits = 1) {
  if (v === null || v === undefined) return "";
  const p = 10 ** digits;
  return String(Math.round(v * p) / p);
}

function groupBy<T>(list: T[], key: (t: T) => string) {
  const out = new Map<string, T[]>();
  for (const item of list)
    out.set(key(item), [...(out.get(key(item)) ?? []), item]);
  return [...out.entries()];
}

/** One printed page: running header and footer like a bound report. */
function Sheet({
  title,
  org,
  children,
  className,
}: {
  title: string;
  org: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`sheet ${className ?? ""}`}>
      <header className="sheet-head">{title}</header>
      <div className="sheet-body">{children}</div>
      <footer className="sheet-foot">Prepared by {org}</footer>
    </section>
  );
}

const TERMS: Record<Foundation["method"], [string, string, string]> = {
  terzaghi: ["γDNq", "cNc", "½γBNγ"],
  vesic: ["γDNq·sq·dq", "cNc·sc·dc", "½γBNγ·sγ"],
  ec7: ["q′Nq·sq", "c′d·Nc·sc", "½γ′BNγ·sγ"],
};

function BearingTable({ f }: { f: Foundation }) {
  const ec7 = f.method === "ec7";
  const [tq, tc, tg] = TERMS[f.method] ?? TERMS.terzaghi;
  return (
    <div className="table-wrap">
      <table className="paper-table num">
        <thead>
          <tr>
            <th rowSpan={2}>Location</th>
            <th colSpan={ec7 ? 10 : 8}>Basic parameters</th>
            <th colSpan={ec7 ? 4 : 5}>Bearing capacity (kN/m²)</th>
            <th rowSpan={2}>Sample</th>
          </tr>
          <tr>
            <th>Depth D (m)</th>
            <th>Width B (m)</th>
            <th>γ (kN/m³)</th>
            <th>{ec7 ? "c′k" : "c"} (kN/m²)</th>
            <th>{ec7 ? "φ′k" : "φ"} (°)</th>
            {ec7 && <th>c′d (kN/m²)</th>}
            {ec7 && <th>φ′d (°)</th>}
            <th>Nc</th>
            <th>Nq</th>
            <th>Nγ</th>
            <th>{tq}</th>
            <th>{tc}</th>
            <th>{tg}</th>
            {!ec7 && <th>q_ult</th>}
            <th>{ec7 ? "q_Rd" : `q_a (FOS ${f.fos})`}</th>
          </tr>
        </thead>
        <tbody>
          {groupBy(f.rows, (r) => r.hole).map(([hole, list]) =>
            list.map((r, i) => (
              <tr key={r.sample}>
                {i === 0 && (
                  <th rowSpan={list.length} className="loc">
                    {hole}
                  </th>
                )}
                <td>{n(r.depth, 2)}</td>
                <td>{f.width}</td>
                <td>
                  {n(r.gamma, 2)}
                  {r.gammaAssumed ? "*" : ""}
                </td>
                <td>{n(r.c, 1)}</td>
                <td>{n(r.phi, 1)}</td>
                {ec7 && <td>{n(r.cd ?? null, 2)}</td>}
                {ec7 && <td>{n(r.phiD ?? null, 2)}</td>}
                <td>{r.nc.toFixed(2)}</td>
                <td>{r.nq.toFixed(2)}</td>
                <td>{r.ng.toFixed(2)}</td>
                <td>{r.gDNq.toFixed(2)}</td>
                <td>{r.cNc.toFixed(2)}</td>
                <td>{r.halfGBNg.toFixed(2)}</td>
                {!ec7 && <td>{r.qult.toFixed(2)}</td>}
                <td>
                  <b>{r.qa.toFixed(2)}</b>
                </td>
                <td className="mono small">{r.sample}</td>
              </tr>
            )),
          )}
        </tbody>
      </table>
    </div>
  );
}

function LabSummary({
  samples,
  classLabel,
}: {
  samples: ReportSample[];
  classLabel: string;
}) {
  const rows = samples.filter(
    (s) =>
      s.gs !== null ||
      s.ll !== null ||
      s.nonPlastic ||
      s.fines !== null ||
      s.cv !== null ||
      s.mv !== null ||
      s.unitWeight !== null ||
      s.cohesion !== null ||
      s.moisture !== null ||
      s.mdd !== null,
  );
  if (rows.length === 0) return <p>No laboratory results yet.</p>;
  const np = (s: ReportSample, v: number | null, d = 1) =>
    s.nonPlastic ? "NP" : n(v, d);
  const us = classLabel === "USCS";
  // Only the tests that were run get a column.
  type Col = {
    group: string;
    head: string;
    cell: (s: ReportSample) => string;
  };
  const all: Col[] = [
    { group: "", head: "w (%)", cell: (s) => n(s.moisture, 1) },
    { group: "", head: "Gs", cell: (s) => n(s.gs, 2) },
    { group: "Atterberg limits", head: "LL (%)", cell: (s) => np(s, s.ll) },
    { group: "Atterberg limits", head: "PL (%)", cell: (s) => np(s, s.pl) },
    { group: "Atterberg limits", head: "PI (%)", cell: (s) => np(s, s.pi) },
    {
      group: "% passing",
      head: us ? "#10 (2 mm)" : "2 mm",
      cell: (s) => n(s.passing2, 1),
    },
    {
      group: "% passing",
      head: us ? "#40 (425 µm)" : "425 µm",
      cell: (s) => n(s.passing425, 1),
    },
    {
      group: "% passing",
      head: us ? "#200 (75 µm)" : "75 µm",
      cell: (s) => n(s.fines, 1),
    },
    { group: "Consolidation", head: "Cv (m²/yr)", cell: (s) => n(s.cv, 1) },
    { group: "Consolidation", head: "Mv (m²/MN)", cell: (s) => n(s.mv, 3) },
    { group: "", head: "γ (kN/m³)", cell: (s) => n(s.unitWeight, 2) },
    { group: "Shear box", head: "C (kN/m²)", cell: (s) => n(s.cohesion, 0) },
    { group: "Shear box", head: "φ (°)", cell: (s) => n(s.phi, 0) },
    { group: "Compaction", head: "MDD (Mg/m³)", cell: (s) => n(s.mdd, 2) },
    { group: "Compaction", head: "OMC (%)", cell: (s) => n(s.omc, 1) },
  ];
  const cols = all.filter((c) =>
    rows.some((s) => !["", "–", "-"].includes(c.cell(s))),
  );
  const hasDesc = rows.some((s) => s.layer || s.class.name);
  const hasClass = rows.some((s) => s.class.symbol);
  const groups: { name: string; span: number; head: string }[] = [];
  for (const c of cols) {
    const last = groups[groups.length - 1];
    if (c.group && last && last.name === c.group) last.span++;
    else groups.push({ name: c.group, span: 1, head: c.head });
  }
  return (
    <div className="table-wrap">
      <table className="paper-table num tight">
        <thead>
          <tr>
            <th rowSpan={2}>S/N</th>
            <th rowSpan={2}>Location</th>
            <th rowSpan={2}>Depth (m)</th>
            {hasDesc && <th rowSpan={2}>Description</th>}
            {groups.map((g) =>
              g.name ? (
                <th key={g.name} colSpan={g.span}>
                  {g.name}
                </th>
              ) : (
                <th key={g.head} rowSpan={2}>
                  {g.head}
                </th>
              ),
            )}
            {hasClass && <th rowSpan={2}>{classLabel}</th>}
          </tr>
          <tr>
            {cols
              .filter((c) => c.group)
              .map((c) => (
                <th key={c.head}>{c.head}</th>
              ))}
          </tr>
        </thead>
        <tbody>
          {groupBy(rows, (s) => s.hole || "–").map(([hole, list]) =>
            list.map((s, i) => (
              <tr key={s.code}>
                <td>{i + 1}</td>
                {i === 0 && (
                  <th rowSpan={list.length} className="loc">
                    {hole}
                  </th>
                )}
                <td>{s.depth ?? ""}</td>
                {hasDesc && <td className="text">{s.layer || s.class.name}</td>}
                {cols.map((c) => (
                  <td key={c.head}>{c.cell(s)}</td>
                ))}
                {hasClass && <td>{s.class.symbol}</td>}
              </tr>
            )),
          )}
        </tbody>
      </table>
    </div>
  );
}

export default function FullReportPage() {
  const { id } = useParams<{ id: string }>();
  const { session } = useSession();
  const { project, checklist, reload } = useProject(id);
  const [report, setReport] = useState<LabReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  useEffect(() => {
    api<LabReport>(`/projects/${id}/report`)
      .then(setReport)
      .catch((e) => setError(errorText(e)));
  }, [id]);
  const chooseStandard = async (code: DesignStandard | "") => {
    setSaving(true);
    setError(null);
    try {
      await api(`/projects/${id}/standard`, {
        method: "PUT",
        body: { designStandard: code },
      });
      setReport(await api<LabReport>(`/projects/${id}/report`));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setSaving(false);
    }
  };

  const ready = checklist?.readyToReport ?? false;
  const org = session.organization?.name ?? "the consultant";
  const v = project?.values;
  const where = [v?.siteName, v?.region].filter(Boolean).join(", ");
  const title = `Geotechnical investigation for ${v?.projectName ?? "the project"}${where ? `, ${where}` : ""}`;
  const month = new Date()
    .toLocaleDateString("en-GB", { month: "long", year: "numeric" })
    .toUpperCase();
  const r = report;
  const f = r?.foundation ?? null;
  const nar = r?.narrative;
  const sptHoles =
    r?.holes.filter((h) => h.spt.some((p) => p.depth !== null)) ?? [];
  const gradingHoles = r
    ? groupBy(
        r.samples.filter((s) => s.curve.length >= 2),
        (s) => s.hole || "Other",
      )
    : [];
  const hasLimits =
    r?.samples.some((s) => s.ll !== null && !s.nonPlastic) ?? false;
  const hasShear = r?.samples.some((s) => s.cohesion !== null) ?? false;
  const hasLogs = r?.holes.some((h) => h.layers.length > 0) ?? false;
  const lat = Number(v?.latitude);
  const lng = Number(v?.longitude);
  const located =
    !!v?.latitude?.trim() &&
    !!v?.longitude?.trim() &&
    Number.isFinite(lat) &&
    Number.isFinite(lng);
  const hasSite = located || !!(v?.description || v?.topography || v?.geology);
  const holeList: ReportHole[] = r
    ? [
        ...r.holes,
        ...[...new Set(r.samples.map((s) => s.hole).filter(Boolean))]
          .filter((code) => !r.holes.some((h) => h.code === code))
          .map((code) => ({ code, layers: [], spt: [], water: null })),
      ]
    : [];
  const logHoles = holeList.filter((h) => h.layers.length > 0);
  // Shallow pits share a sheet two at a time; a deep hole gets a sheet to itself.
  const logPages: ReportHole[][] = [];
  let shared = false; // the last sheet has room for one more shallow pit
  for (const h of logHoles) {
    const deep =
      Math.max(
        0,
        ...h.layers.map((l) => l.base),
        ...(r?.samples ?? [])
          .filter((s) => s.hole === h.code)
          .map((s) => s.depth ?? 0),
      ) > 3.5;
    if (!deep && shared) {
      logPages[logPages.length - 1].push(h);
      shared = false;
    } else {
      logPages.push([h]);
      shared = !deep;
    }
  }
  const mgSamples =
    r?.samples.filter((s) => s.moisture !== null || s.gs !== null) ?? [];

  // Numbered like a practice report; sections without data are left out and the numbers close up.
  const mgHas = {
    w: mgSamples.some((s) => s.moisture !== null),
    gs: mgSamples.some((s) => s.gs !== null),
    n: mgSamples.some((s) => s.moistureN > 1),
  };
  const hasSubsoil =
    (nar?.stratigraphy.length ?? 0) > 0 ||
    (nar?.groundwater.length ?? 0) > 0 ||
    hasLogs;
  // Figures are numbered in the order they appear.
  const figs = [
    ...(located ? ["map"] : []),
    ...(hasLogs ? ["profile"] : []),
    "bearing",
  ];
  const fno = (key: string) => figs.indexOf(key) + 1;
  const settled = f?.settlement?.filter((c) => c.total !== null) ?? [];
  const sections: { key: string; title: string }[] = [
    { key: "intro", title: "Introduction" },
    ...(hasSite
      ? [{ key: "site", title: "Site location, topography and geology" }]
      : []),
    { key: "field", title: "Geotechnical investigations" },
    ...(hasSubsoil
      ? [{ key: "subsoil", title: "Subsoil conditions and groundwater" }]
      : []),
    { key: "lab", title: "Laboratory testing" },
    ...(f ? [{ key: "bearing", title: "Bearing capacity values" }] : []),
    ...(settled.length
      ? [{ key: "settle", title: "Settlement analysis" }]
      : []),
    { key: "disc", title: "Foundation discussion and recommendations" },
  ];
  const num = (key: string) =>
    `${sections.findIndex((s) => s.key === key) + 1}.0`;
  const flowSamples =
    r?.samples.filter((s) => (s.flowCurve?.length ?? 0) >= 2) ?? [];
  const compSamples =
    r?.samples.filter((s) => (s.compactionCurve?.length ?? 0) >= 2) ?? [];
  const shearSamples =
    r?.samples.filter((s) => (s.shearPoints?.length ?? 0) >= 2) ?? [];
  const consolSamples =
    r?.samples.filter(
      (s) =>
        (s.consolTime?.length ?? 0) >= 3 || (s.voidRatio?.length ?? 0) >= 2,
    ) ?? [];
  const appendices: { key: string; title: string; show: boolean }[] = [
    { key: "sum", title: "Summary of laboratory test results", show: true },
    {
      key: "logs",
      title: "Trial pit and borehole logs",
      show: logHoles.length > 0,
    },
    {
      key: "mg",
      title: "Natural moisture content and specific gravity",
      show: mgSamples.length > 0,
    },
    {
      key: "spt",
      title: "Standard Penetration Test: N-values against depth",
      show: sptHoles.length > 0,
    },
    {
      key: "psd",
      title: "Particle size distribution curves",
      show: gradingHoles.length > 0,
    },
    { key: "pl", title: "Plasticity chart", show: hasLimits },
    {
      key: "flow",
      title: "Liquid limit flow curves",
      show: flowSamples.length > 0,
    },
    { key: "comp", title: "Compaction curves", show: compSamples.length > 0 },
    { key: "sh", title: "Shear strength (direct shear box)", show: hasShear },
    {
      key: "shb",
      title: "Shear box test graphs",
      show: shearSamples.length > 0,
    },
    {
      key: "con",
      title: "Consolidation test graphs",
      show: consolSamples.length > 0,
    },
  ].filter((a) => a.show);
  const app = (key: string) =>
    String.fromCharCode(65 + appendices.findIndex((a) => a.key === key));
  const hasClass =
    r?.samples.some((s) => s.class.symbol || s.aashto.symbol) ?? false;
  const std = r?.standard;
  const bsGrading = (std?.gravel ?? 4.75) === 2;
  // Gravel, sand and fines by the standard's boundaries (BS: 2 mm; USCS: 4.75 mm).
  const fractions = (s: ReportSample) => {
    const gravel = bsGrading
      ? s.passing2 !== null
        ? Math.round((100 - s.passing2) * 10) / 10
        : null
      : s.gravel;
    const sand = !bsGrading
      ? s.sand
      : gravel !== null && s.fines !== null
        ? Math.round((100 - gravel - s.fines) * 10) / 10
        : null;
    return { gravel, sand };
  };
  const tables = [
    ...((nar?.stratigraphy.length ?? 0) > 0 ? ["strata"] : []),
    ...((nar?.groundwater.length ?? 0) > 0 ? ["water"] : []),
    ...(hasClass ? ["class"] : []),
    ...(f ? ["bearing"] : []),
  ];
  const tno = (key: string) => tables.indexOf(key) + 1;

  return (
    <AppShell
      crumbs={
        <>
          <Link href={`/projects/${id}`}>{v?.projectName ?? "Project"}</Link> /{" "}
          <Link href={`/projects/${id}/results`}>Results</Link> /{" "}
          <span>Full report</span>
        </>
      }
    >
      <main className="page paper-page">
        <div className="page-head no-print">
          <div>
            <span className="muted small">Full report</span>
            <h1 style={{ marginTop: 4 }}>
              {ready ? "Site investigation report" : "Report draft"}
            </h1>
          </div>
          <label className="field compact no-print std-pick">
            <span className="small muted">Design standard</span>
            <select
              className="input"
              value={std?.project ? std.code : ""}
              disabled={!std || saving}
              onChange={(e) =>
                chooseStandard(e.target.value as DesignStandard | "")
              }
            >
              <option value="">
                Firm default
                {std && !std.project ? ` (${std.name})` : ""}
              </option>
              <option value="BS8004">
                British Standards (BS 5930, BS 1377, BS 8004)
              </option>
              <option value="EC7">Eurocode 7</option>
              <option value="ASTM">US practice (ASTM, USCS)</option>
            </select>
          </label>
          <div className="row">
            <button
              className="btn"
              disabled={!report || exporting}
              onClick={async () => {
                const paper = document.querySelector<HTMLElement>(".paper");
                if (!paper) return;
                setExporting(true);
                setError(null);
                try {
                  const { exportReportDocx } = await import("@/lib/exportDocx");
                  await exportReportDocx(paper, {
                    title,
                    org,
                    fileName: `${(v?.projectId || v?.projectName || "report").replace(/[^\w.-]+/g, "_")}_geotechnical_report.docx`,
                  });
                } catch (e) {
                  setError(`The Word file could not be made: ${errorText(e)}`);
                } finally {
                  setExporting(false);
                }
              }}
            >
              <Icon name="DocumentText" size={18} />{" "}
              {exporting ? "Making Word file…" : "Download Word"}
            </button>
            <button className="btn primary" onClick={() => window.print()}>
              <Icon name="Printer" size={18} /> Print or save as PDF
            </button>
          </div>
        </div>
        {!ready && checklist && (
          <div className="banner warn no-print">
            <Icon name="Warning2" />
            <span>
              Draft:{" "}
              {checklist.needsYou > 0 &&
                `${checklist.needsYou} values to confirm. `}
              {checklist.done < checklist.total &&
                `${checklist.total - checklist.done} test${checklist.total - checklist.done === 1 ? "" : "s"} missing. `}
              The printout is marked DRAFT until this is done.
            </span>
          </div>
        )}
        {error && <div className="banner bad">{error}</div>}
        {project && (
          <SiteEditor
            key={project.version}
            project={project}
            onSaved={reload}
          />
        )}
        {!r && !error && <span className="spinner" />}

        {r && nar && (
          <div className="paper">
            {/* Cover */}
            <section className="sheet cover">
              {!ready && <div className="draft-mark">DRAFT</div>}
              <h1>Geotechnical investigation report</h1>
              <p className="for">for</p>
              <h2>
                {v?.projectName}
                {where && (
                  <>
                    <br />
                    {where}
                  </>
                )}
              </h2>
              <dl className="cover-meta">
                {v?.client && (
                  <>
                    <dt>Client</dt>
                    <dd>{v.client}</dd>
                  </>
                )}
                {v?.address && (
                  <>
                    <dt>Site</dt>
                    <dd>{v.address}</dd>
                  </>
                )}
                <dt>Project number</dt>
                <dd className="mono">{v?.projectId}</dd>
                <dt>Prepared by</dt>
                <dd>
                  {org}
                  <br />
                  {session.user.name}
                </dd>
              </dl>
              <p className="cover-date">{month}</p>
            </section>

            {/* Contents and overview */}
            <Sheet title={title} org={org}>
              <h3>Contents</h3>
              <ol className="contents">
                <li>Overview</li>
                {sections.map((s) => (
                  <li key={s.key}>
                    {num(s.key)} {s.title}
                  </li>
                ))}
              </ol>
              <h4>Appendices</h4>
              <ol className="contents">
                {appendices.map((a) => (
                  <li key={a.key}>
                    Appendix {app(a.key)}: {a.title}
                  </li>
                ))}
              </ol>
              <h3>Overview</h3>
              {nar.overview.map((p) => (
                <p key={p}>{p}</p>
              ))}
              {nar.recommendations[0] && <p>{nar.recommendations[0]}</p>}
            </Sheet>

            <Sheet title={title} org={org}>
              <h3>{num("intro")} Introduction</h3>
              <p>
                The report of the geotechnical investigation for{" "}
                {v?.projectName}
                {where ? ` at ${where}` : ""} is presented herein.
              </p>
              <h4>Scope of work</h4>
              <p>The objectives of the investigation were as follows:</p>
              <ol className="roman">
                {nar.scope.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>

              {hasSite && (
                <>
                  <h3>{num("site")} Site location, topography and geology</h3>
                  {(v?.description || located) && (
                    <h4>Site location and description</h4>
                  )}
                  {v?.description?.split(/\n\s*\n/).map((p) => (
                    <p key={p}>{p}</p>
                  ))}
                  {located && (
                    <>
                      <p>
                        The site is at latitude {lat}°{lat >= 0 ? "N" : "S"},
                        longitude {Math.abs(lng)}°{lng >= 0 ? "E" : "W"}
                        {v?.address ? ` (${v.address})` : ""}.
                      </p>
                      <SiteMap
                        lat={lat}
                        lng={lng}
                        caption={`Fig. ${fno("map")}: Site location plan`}
                      />
                    </>
                  )}
                  {v?.topography && (
                    <>
                      <h4>Topography and drainage</h4>
                      {v.topography.split(/\n\s*\n/).map((p) => (
                        <p key={p}>{p}</p>
                      ))}
                    </>
                  )}
                  {v?.geology && (
                    <>
                      <h4>Geology</h4>
                      {v.geology.split(/\n\s*\n/).map((p) => (
                        <p key={p}>{p}</p>
                      ))}
                    </>
                  )}
                </>
              )}

              <h3>{num("field")} Geotechnical investigations</h3>
              {nar.fieldWork.map((p) => (
                <p key={p}>{p}</p>
              ))}

              {hasSubsoil && (
                <h3>{num("subsoil")} Subsoil conditions and groundwater</h3>
              )}
              {nar.stratigraphy.length > 0 && (
                <>
                  <p>
                    The stratigraphy of the subsurface deposits, as logged in
                    the holes, is summarised in Table {tno("strata")}.
                  </p>
                  <p className="caption">Table {tno("strata")}: Stratigraphy</p>
                  <table className="paper-table">
                    <thead>
                      <tr>
                        <th>Depth (m)</th>
                        <th>General lithology</th>
                        <th>Location</th>
                      </tr>
                    </thead>
                    <tbody>
                      {nar.stratigraphy.map((s) => (
                        <tr key={`${s.depth}-${s.lithology}-${s.holes}`}>
                          <td className="nowrap">{s.depth}</td>
                          <td>{s.lithology}</td>
                          <td>{s.holes}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
              {nar.groundwater.length > 0 && (
                <>
                  <p className="caption">
                    Table {tno("water")}: Groundwater level
                  </p>
                  <table className="paper-table">
                    <thead>
                      <tr>
                        <th>Location</th>
                        <th>Depth of water level</th>
                      </tr>
                    </thead>
                    <tbody>
                      {nar.groundwater.map((g) => (
                        <tr key={g.hole}>
                          <td>{g.hole}</td>
                          <td>{g.level}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
              {hasLogs && (
                <>
                  <ProfileChart holes={r.holes} />
                  <p className="caption">
                    Fig. {fno("profile")}: Borehole and trial pit profiles
                  </p>
                </>
              )}
            </Sheet>

            <Sheet title={title} org={org}>
              <h3>{num("lab")} Laboratory testing</h3>
              <p>
                Laboratory tests were carried out on the samples from the
                boreholes and trial pits to confirm the field identification and
                to measure the properties used in design. The tests carried out
                include:
              </p>
              <ul className="bullets">
                {nar.tests.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
              <p>
                The tests were carried out in accordance with{" "}
                {r.standard.code === "ASTM"
                  ? "the relevant ASTM standards"
                  : "BS 1377"}
                , and the soils are classified by{" "}
                {r.standard.classification === "USCS"
                  ? "the Unified Soil Classification System (ASTM D2487)"
                  : "the British Soil Classification System (BS 5930)"}{" "}
                and AASHTO M 145. The results are summarised in Appendix A.
              </p>
              {hasClass && (
                <>
                  <p className="caption">
                    Table {tno("class")}: Soil classification
                  </p>
                  <table className="paper-table num">
                    <thead>
                      <tr>
                        <th>Sample</th>
                        <th>Gravel (%) &gt;{std?.gravel} mm</th>
                        <th>Sand (%)</th>
                        <th>Fines (%)</th>
                        <th>Cu</th>
                        <th>Cc</th>
                        <th>LL</th>
                        <th>PI</th>
                        <th>{std?.classification}</th>
                        <th>AASHTO</th>
                      </tr>
                    </thead>
                    <tbody>
                      {r.samples
                        .filter((s) => s.class.symbol || s.aashto.symbol)
                        .map((s) => (
                          <tr key={s.code}>
                            <td className="mono">{s.code}</td>
                            <td>{n(fractions(s).gravel)}</td>
                            <td>{n(fractions(s).sand)}</td>
                            <td>{n(s.fines)}</td>
                            <td>{n(s.cu)}</td>
                            <td>{n(s.cc, 2)}</td>
                            <td>{s.nonPlastic ? "NP" : n(s.ll)}</td>
                            <td>{s.nonPlastic ? "NP" : n(s.pi)}</td>
                            <td className="text">
                              <b>{s.class.symbol}</b> {s.class.name}
                            </td>
                            <td>{s.aashto.symbol}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </>
              )}
            </Sheet>

            {f && (
              <Sheet title={title} org={org} className="wide">
                <h3>{num("bearing")} Bearing capacity values</h3>
                <p>
                  The {f.qaName} depends on the shear strength of the soil and
                  on the depth and size of the foundation. It is worked out from
                  the laboratory shear box results at each sample depth for a{" "}
                  {f.footing.replace(/^footing /, "footing ")}:
                </p>
                <p className="equation">{f.equation}</p>
                {(f.notes ?? []).length > 0 && (
                  <ul className="bullets small">
                    {(f.notes ?? []).map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                )}
                <p className="caption">
                  Table {tno("bearing")}: Bearing capacity analysis from
                  laboratory results
                </p>
                <BearingTable f={f} />
                {f.rows.some((x) => x.gammaAssumed) && (
                  <p className="small">
                    * Unit weight assumed: not measured for this sample.
                  </p>
                )}
                <BearingChart
                  rows={f.rows}
                  averages={f.averages}
                  label={`${f.qaName.charAt(0).toUpperCase()}${f.qaName.slice(1)} ${f.qaSymbol} (kN/m²)`}
                />
                <p className="caption">
                  Fig. {fno("bearing")}:{" "}
                  {f.qaName.charAt(0).toUpperCase() + f.qaName.slice(1)} against
                  depth
                </p>
                <p>
                  The average {f.qaName} is{" "}
                  {f.averages.map((a, i) => (
                    <span key={a.depth}>
                      {i > 0 && (i === f.averages.length - 1 ? " and " : ", ")}
                      <b>{a.qa.toFixed(2)} kN/m²</b> at {a.label} m (
                      {a.holes.join(", ")})
                    </span>
                  ))}
                  .
                </p>
              </Sheet>
            )}

            {f && settled.length > 0 && (
              <Sheet title={title} org={org}>
                <h3>{num("settle")} Settlement analysis</h3>
                <p>
                  Consolidation settlement is the volume reduction of the soil
                  as pore water is squeezed out under the foundation load. It is
                  worked out for an isolated pad footing {f.padWidth} m ×{" "}
                  {f.padWidth} m as ρc = Σ mv·Δσ·H over a depth of 2B below the
                  footing, with the stress Δσ spread at 2 vertical to 1
                  horizontal. For pad footings the usual limits are 50 mm total
                  and 25 mm differential settlement (about half the total).
                </p>
                {settled.map((c) => (
                  <div key={c.depth} className="settle">
                    <h4>Foundation level {c.depth} m</h4>
                    <dl className="kv">
                      <dt>Average applied pressure</dt>
                      <dd>{c.pressure.toFixed(2)} kN/m²</dd>
                      <dt>Net pressure qn</dt>
                      <dd>{c.net.toFixed(1)} kN/m²</dd>
                      <dt>mv from</dt>
                      <dd>{c.sources.join(", ")}</dd>
                    </dl>
                    {c.total !== null && c.layers && (
                      <table className="paper-table num">
                        <thead>
                          <tr>
                            <th>Layer (m)</th>
                            <th>mv (m²/MN)</th>
                            <th>Δσ (kN/m²)</th>
                            <th>H (m)</th>
                            <th>ρ (mm)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {c.layers.map((l) => (
                            <tr key={l.from}>
                              <td>
                                {l.from} – {l.to}
                              </td>
                              <td>{l.mv}</td>
                              <td>{l.dSigma}</td>
                              <td>{n(l.to - l.from, 2)}</td>
                              <td>{l.rho.toFixed(2)}</td>
                            </tr>
                          ))}
                          <tr className="total">
                            <th colSpan={4}>Consolidation settlement ρc</th>
                            <td>
                              <b>{c.total.toFixed(1)}</b>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    )}
                    <p>
                      {c.total !== null && (
                        <>
                          Total settlement {c.total.toFixed(1)} mm; differential
                          about {(c.total / 2).toFixed(1)} mm.{" "}
                        </>
                      )}
                      {c.note}
                    </p>
                  </div>
                ))}
              </Sheet>
            )}

            <Sheet title={title} org={org}>
              <h3>{num("disc")} Foundation discussion and recommendations</h3>
              <h4>Discussion</h4>
              {nar.discussion.map((p) => (
                <p key={p}>{p}</p>
              ))}
              {nar.recommendations.length > 0 && (
                <>
                  <h4>Recommendations</h4>
                  <ol className="bullets">
                    {nar.recommendations.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ol>
                </>
              )}
              <p className="small muted">
                {r.standard.classNote}{" "}
                {f
                  ? {
                      terzaghi:
                        "Bearing capacity: Terzaghi (1943), Nγ after Kumbhojkar (1993), to BS 8004.",
                      vesic:
                        "Bearing capacity: Vesić (1973), shape factors after De Beer and depth factors after Hansen.",
                      ec7: "Bearing resistance: EN 1997-1 Annex D, Design Approach 1 Combination 2.",
                    }[f.method]
                  : ""}{" "}
              </p>
              <h4>References</h4>
              <ol className="refs small">
                {r.standard.references.map((ref) => (
                  <li key={ref}>{ref}</li>
                ))}
              </ol>
            </Sheet>

            {/* Appendices */}
            <Sheet title={title} org={org} className="wide">
              <h3>Appendix {app("sum")}: Summary of laboratory test results</h3>
              <LabSummary
                samples={r.samples}
                classLabel={r.standard.classification}
              />
            </Sheet>

            {logPages.map((list, i) => (
              <Sheet key={`log${i}`} title={title} org={org}>
                <h3>
                  Appendix {app("logs")}: Trial pit and borehole logs
                  {i > 0 ? " (continued)" : ""}
                </h3>
                {list.map((h) => (
                  <HoleLog
                    key={h.code}
                    hole={h}
                    samples={r.samples.filter((s) => s.hole === h.code)}
                  />
                ))}
                {i === 0 && (
                  <p className="small">
                    ■ sample position. w = natural moisture content; PSD =
                    particle size distribution; LL/PL = Atterberg limits; Gs =
                    specific gravity.
                  </p>
                )}
              </Sheet>
            ))}

            {mgSamples.length > 0 && (
              <Sheet title={title} org={org}>
                <h3>
                  Appendix {app("mg")}: Natural moisture content and specific
                  gravity
                </h3>
                <table className="paper-table">
                  <thead>
                    <tr>
                      <th>Location</th>
                      <th>Sample</th>
                      <th>Depth (m)</th>
                      {mgHas.w && <th>Natural moisture content (%)</th>}
                      {mgHas.n && <th>Determinations</th>}
                      {mgHas.gs && <th>Specific gravity Gs</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {mgSamples.map((s) => (
                      <tr key={s.code}>
                        <td>{s.hole || "–"}</td>
                        <td>{s.code}</td>
                        <td>{s.depth ?? "–"}</td>
                        {mgHas.w && <td>{s.moisture ?? "–"}</td>}
                        {mgHas.n && (
                          <td>
                            {s.moisture !== null ? s.moistureN || 1 : "–"}
                          </td>
                        )}
                        {mgHas.gs && <td>{s.gs ?? "–"}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="small">
                  Moisture content by oven drying at 105–110 °C and specific
                  gravity by the density bottle method (
                  {r.standard.code === "ASTM"
                    ? "ASTM D2216 and D854"
                    : "BS 1377-2:1990"}
                  ).
                  {mgHas.n &&
                    " Where more than one determination was made the mean is given."}
                </p>
              </Sheet>
            )}

            {sptHoles.length > 0 && (
              <Sheet title={title} org={org}>
                <h3>
                  Appendix {app("spt")}: Standard Penetration Test, N-values
                  against depth
                </h3>
                <div className="chart-grid">
                  {sptHoles.map((h) => (
                    <SptChart key={h.code} hole={h} />
                  ))}
                </div>
              </Sheet>
            )}

            {gradingHoles.length > 0 && (
              <Sheet title={title} org={org}>
                <h3>
                  Appendix {app("psd")}: Particle size distribution curves
                </h3>
                <div className="chart-stack">
                  {gradingHoles.map(([hole, list]) => (
                    <GradingChart
                      key={hole}
                      samples={list}
                      title={hole}
                      gravel={r.standard.gravel}
                      fines={r.standard.fines}
                    />
                  ))}
                </div>
              </Sheet>
            )}

            {hasLimits && (
              <Sheet title={title} org={org}>
                <h3>Appendix {app("pl")}: Plasticity chart</h3>
                <PlasticityChart
                  samples={r.samples}
                  bs={r.standard.classification !== "USCS"}
                />
                <p className="small">
                  A-line: PI = 0.73 (LL − 20). Samples above the A-line are
                  clays (C), below it silts (M).{" "}
                  {r.standard.classification === "USCS"
                    ? "LL ≥ 50% is high plasticity (H)."
                    : "Plasticity by liquid limit (BS 5930): L below 35%, I 35–50%, H 50–70%, V 70–90%, E above 90%."}
                </p>
              </Sheet>
            )}

            {pages(flowSamples, 6).map((list, i) => (
              <Sheet key={`flow${i}`} title={title} org={org}>
                <h3>
                  Appendix {app("flow")}: Liquid limit flow curves
                  {i > 0 ? " (continued)" : ""}
                </h3>
                <div className="chart-pair">
                  {list.map((s) => (
                    <FlowCurveChart key={s.code} sample={s} />
                  ))}
                </div>
                {i === 0 && (
                  <p className="small">
                    Casagrande trials as recorded by the lab. The line is the
                    best fit of water content against log N; the liquid limit is
                    read at 25 blows.
                  </p>
                )}
              </Sheet>
            ))}

            {pages(compSamples, 6).map((list, i) => (
              <Sheet key={`comp${i}`} title={title} org={org}>
                <h3>
                  Appendix {app("comp")}: Compaction curves
                  {i > 0 ? " (continued)" : ""}
                </h3>
                <div className="chart-pair">
                  {list.map((s) => (
                    <CompactionChart key={s.code} sample={s} />
                  ))}
                </div>
                {i === 0 && (
                  <p className="small">
                    Dry density against moisture content for each compaction
                    point; the dashed lines mark the maximum dry density and
                    optimum moisture content.
                  </p>
                )}
              </Sheet>
            ))}

            {hasShear && (
              <Sheet title={title} org={org}>
                <h3>Appendix {app("sh")}: Shear strength (direct shear box)</h3>
                <ShearChart samples={r.samples} />
                <p className="small">
                  Failure envelopes τ = c + σ·tan φ from the shear box results.
                </p>
              </Sheet>
            )}

            {pages(shearSamples, 6).map((list, i) => (
              <Sheet key={`shb${i}`} title={title} org={org}>
                <h3>
                  Appendix {app("shb")}: Shear box test graphs
                  {i > 0 ? " (continued)" : ""}
                </h3>
                <div className="chart-pair">
                  {list.map((s) => (
                    <ShearBoxChart key={s.code} sample={s} />
                  ))}
                </div>
                {i === 0 && (
                  <p className="small">
                    Shear stress at failure against normal stress for each
                    specimen, with the line of best fit τ = c + σ·tan φ. The
                    intercept is the cohesion c and the slope gives the angle of
                    friction φ.
                  </p>
                )}
              </Sheet>
            ))}

            {pages(consolSamples, 3).map((list, i) => (
              <Sheet key={`con${i}`} title={title} org={org}>
                <h3>
                  Appendix {app("con")}: Consolidation test graphs
                  {i > 0 ? " (continued)" : ""}
                </h3>
                <div className="chart-pair">
                  {list.map((s) => (
                    <Fragment key={s.code}>
                      <ConsolidationChart sample={s} />
                      <VoidRatioChart sample={s} />
                    </Fragment>
                  ))}
                </div>
                {i === 0 && (
                  <p className="small">
                    Oedometer readings: compression against the square root of
                    time for each load step (Taylor&apos;s method, from which
                    t90 and cv are read)
                    {consolSamples.some((s) => (s.voidRatio?.length ?? 0) >= 2)
                      ? ", and void ratio against pressure on a log scale."
                      : "."}
                  </p>
                )}
              </Sheet>
            ))}
          </div>
        )}
      </main>
    </AppShell>
  );
}

function pages<T>(list: T[], size: number) {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}
