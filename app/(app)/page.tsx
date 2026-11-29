"use client";

import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { Icon } from "@/components/Icon";
import { useSession } from "@/components/Session";
import { useProjects } from "@/components/useProjects";
import { timeAgo } from "@/lib/api";
import { STRUCTURES } from "@/lib/types";

export default function Dashboard() {
  const { session } = useSession();
  const { rows, error } = useProjects();
  const first = session.user.name.split(" ")[0];
  const waiting = rows?.reduce((n, r) => n + (r.checklist?.needsYou ?? 0), 0) ?? 0;
  const ready = rows?.filter((r) => r.checklist?.readyToReport).length ?? 0;

  return (
    <AppShell crumbs={<span>{session.organization?.name}</span>}>
      <main className="page">
        <div className="page-head">
          <div>
            <span className="muted">Hello {first}.</span>
            <h1 style={{ marginTop: 4 }}>Your projects</h1>
          </div>
          <Link href="/projects/new" className="btn primary">
            <Icon name="Add" size={18} /> New project
          </Link>
        </div>

        <div className="stats">
          <div className="stat lead">
            <span>Projects</span>
            <b>{rows?.length ?? "–"}</b>
            <span>{ready} ready to report</span>
          </div>
          <div className="card stat">
            <span className="muted">Waiting for you</span>
            <b style={{ color: waiting ? "var(--orange-light)" : undefined }}>{rows ? waiting : "–"}</b>
            <span className="muted">values to confirm</span>
          </div>
          <div className="card stat">
            <span className="muted">Still reading</span>
            <b>{rows ? rows.reduce((n, r) => n + (r.checklist?.reading ?? 0), 0) : "–"}</b>
            <span className="muted">documents</span>
          </div>
        </div>

        {error && <div className="banner bad">{error}</div>}
        <section className="card" aria-label="Projects">
          {rows === null && (
            <div className="empty">
              <span className="spinner" style={{ margin: "0 auto" }} />
            </div>
          )}
          {rows?.length === 0 && (
            <div className="empty stack" style={{ alignItems: "center" }}>
              <Icon name="DocumentUpload" size={36} />
              <p>No projects yet. Start one, then upload the lab results or snap the sheets.</p>
              <Link href="/projects/new" className="btn primary">
                Start a project
              </Link>
            </div>
          )}
          {rows?.map((p) => {
            const c = p.checklist;
            const s = STRUCTURES.find((x) => x.id === c?.structureType);
            const pct = c && c.total ? Math.round((c.done / c.total) * 100) : 0;
            return (
              <Link key={p.id} href={`/projects/${p.id}`} className="project-row">
                <span className="project-icon">
                  <Icon name={s?.icon ?? "Building"} />
                </span>
                <span style={{ minWidth: 0 }}>
                  <b>{p.values.projectName}</b>
                  <span className="muted small" style={{ display: "block" }}>
                    <span className="mono">{p.values.projectId}</span> · {p.values.client} · {s?.label ?? "Building"}
                  </span>
                </span>
                <span className="project-progress">
                  <span className="progress">
                    <i style={{ width: `${pct}%` }} />
                  </span>
                  <span className="small muted">{c ? `${c.done} of ${c.total} in` : "…"}</span>
                </span>
                <span className="project-state">
                  {c?.readyToReport ? (
                    <span className="chip ok">Ready to report</span>
                  ) : c?.needsYou ? (
                    <span className="chip warn">{c.needsYou} to confirm</span>
                  ) : c?.reading ? (
                    <span className="chip info">Reading</span>
                  ) : (
                    <span className="chip">In progress</span>
                  )}
                  <span className="subtle small">{timeAgo(p.updatedAt)}</span>
                </span>
              </Link>
            );
          })}
        </section>
      </main>
    </AppShell>
  );
}
