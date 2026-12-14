"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { DocStatusChip, kindLabel } from "@/components/DocStatus";
import { Icon } from "@/components/Icon";
import { useProject } from "@/components/useProject";
import { api, errorText, formatSize, timeAgo } from "@/lib/api";
import { DOC_TYPES, STRUCTURES } from "@/lib/types";

export default function ProjectPage() {
  const { id } = useParams<{ id: string }>();
  const { project, checklist, docs, error, reload } = useProject(id);
  const [structureError, setStructureError] = useState<string | null>(null);
  const [busyTest, setBusyTest] = useState<string | null>(null);

  async function setNotDone(test: string, notDone: boolean) {
    setBusyTest(test);
    setStructureError(null);
    try {
      await api(`/projects/${id}/checklist/${test}`, { method: "PUT", body: { notDone } });
      await reload();
    } catch (err) {
      setStructureError(errorText(err));
    } finally {
      setBusyTest(null);
    }
  }

  if (error && !project)
    return (
      <AppShell crumbs={<Link href="/">Projects</Link>}>
        <main className="page">
          <div className="banner bad">{error}</div>
        </main>
      </AppShell>
    );
  if (!project || !checklist)
    return (
      <AppShell crumbs={<Link href="/">Projects</Link>}>
        <main className="page">
          <div className="empty">
            <span className="spinner" style={{ margin: "0 auto" }} />
          </div>
        </main>
      </AppShell>
    );

  const pct = checklist.total ? Math.round((checklist.done / checklist.total) * 100) : 0;
  const missing = checklist.items.filter((i) => !i.done && !i.notDone);

  return (
    <AppShell
      crumbs={
        <>
          <Link href="/">Projects</Link> / <span>{project.values.projectName}</span>
        </>
      }
    >
      <main className="page">
        <div className="page-head">
          <div style={{ minWidth: 0 }}>
            <span className="muted mono small">{project.values.projectId}</span>
            <h1 style={{ marginTop: 4 }}>{project.values.projectName}</h1>
            <p className="muted" style={{ marginTop: 4 }}>
              {project.values.client} · {project.values.siteName}, {project.values.region}
            </p>
          </div>
          <div className="row">
            <Link href={`/projects/${id}/snap`} className="btn">
              <Icon name="Camera" size={18} /> Snap a sheet
            </Link>
            <Link href={`/projects/${id}/upload`} className="btn primary">
              <Icon name="DocumentUpload" size={18} /> Upload results
            </Link>
          </div>
        </div>

        <div className="project-grid">
          <section className="card pad stack" aria-labelledby="checklist-title">
            <div className="spread">
              <h2 id="checklist-title">What the report needs</h2>
              <select
                aria-label="What is being built"
                className="input"
                style={{ width: "auto", minHeight: 36, padding: "6px 10px" }}
                value={checklist.structureType}
                onChange={async (e) => {
                  setStructureError(null);
                  try {
                    await api(`/projects/${id}/structure`, { method: "PUT", body: { structureType: e.target.value } });
                    await reload();
                  } catch (err) {
                    setStructureError(errorText(err));
                  }
                }}
              >
                {STRUCTURES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            {structureError && <div className="banner bad">{structureError}</div>}
            <div className="row" style={{ gap: 14 }}>
              <div className="progress" style={{ flex: 1 }}>
                <i style={{ width: `${pct}%` }} />
              </div>
              <b>
                {checklist.done} of {checklist.total}
              </b>
            </div>
            <ul className="checklist">
              {checklist.items.map((it) => (
                <li key={it.test}>
                  <span className={it.done ? (it.needsYou ? "tick warn" : "tick ok") : it.notDone ? "tick skip" : "tick"} aria-hidden="true">
                    {it.done ? (it.needsYou ? "!" : "✓") : it.notDone ? "–" : ""}
                  </span>
                  <span style={{ minWidth: 0, flex: 1 }}>
                    <b style={{ fontWeight: 500 }}>{it.label}</b>
                    <span className="muted small" style={{ display: "block" }}>
                      {it.done
                        ? `${it.values} values · ${it.samples.slice(0, 6).join(", ")}${it.samples.length > 6 ? "…" : ""}${it.needsYou ? ` · ${it.needsYou} to confirm` : ""}`
                        : it.notDone
                          ? "Not done for this job"
                          : it.why}
                    </span>
                  </span>
                  {!it.done && !it.notDoneReason?.startsWith("Not needed") && (
                    <button
                      type="button"
                      className="btn ghost small"
                      disabled={busyTest === it.test}
                      onClick={() => setNotDone(it.test, !it.notDone)}
                      title={it.notDone ? "Put this test back on the list" : "This test wasn't done for this job"}
                    >
                      {it.notDone ? "Undo" : "Not done"}
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {checklist.readyToReport ? (
              <div className="banner ok">
                <Icon name="TickCircle" /> Everything this report needs is in and checked.
              </div>
            ) : checklist.needsYou > 0 ? (
              <div className="banner warn">
                <Icon name="Warning2" /> {checklist.needsYou} value{checklist.needsYou === 1 ? "" : "s"} need{checklist.needsYou === 1 ? "s" : ""} you before the report. Open the documents marked orange.
              </div>
            ) : missing.length > 0 ? (
              <div className="banner">
                <Icon name="Information" /> Still missing: {missing.map((m) => m.label.toLowerCase()).join(", ")}.
              </div>
            ) : null}
            <Link href={`/projects/${id}/results`} className="btn block">
              <Icon name="DocumentText" size={18} /> Results and report
            </Link>
          </section>

          <section className="card" aria-labelledby="docs-title">
            <div className="spread" style={{ padding: "18px 20px" }}>
              <h2 id="docs-title">Documents</h2>
              <span className="muted small">{docs?.length ?? 0}</span>
            </div>
            {docs?.length === 0 && (
              <div className="empty stack" style={{ alignItems: "center" }}>
                <p>Upload the lab’s Excel or PDF, or snap the sheets on your phone.</p>
              </div>
            )}
            {docs?.map((d) => (
              <Link key={d.id} href={`/projects/${id}/documents/${d.id}`} className="doc-row">
                <span className="kind">{kindLabel(d.kind)}</span>
                <span style={{ minWidth: 0 }}>
                  <b style={{ fontWeight: 500, display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{d.name}</b>
                  <span className="muted small">
                    {d.status === "read" ? DOC_TYPES[d.docType] ?? d.docType : formatSize(d.size)} · {d.reader === "ai" ? "read by AI" : d.reader === "rules" ? "read directly" : ""}{" "}
                    {timeAgo(d.createdAt)}
                  </span>
                </span>
                <DocStatusChip doc={d} />
              </Link>
            ))}
          </section>
        </div>
      </main>
    </AppShell>
  );
}
