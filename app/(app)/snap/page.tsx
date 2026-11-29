"use client";

import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { Icon } from "@/components/Icon";
import { useProjects } from "@/components/useProjects";

export default function SnapChooser() {
  const { rows } = useProjects();
  return (
    <AppShell crumbs={<span>Snap</span>}>
      <main className="page" style={{ maxWidth: 620 }}>
        <h1>Which project?</h1>
        <section className="card">
          {rows === null && (
            <div className="empty">
              <span className="spinner" style={{ margin: "0 auto" }} />
            </div>
          )}
          {rows?.length === 0 && (
            <p className="empty">
              No projects yet. <Link href="/projects/new">Start one</Link>.
            </p>
          )}
          {rows?.map((p) => (
            <Link key={p.id} href={`/projects/${p.id}/snap`} className="doc-row">
              <span className="project-icon">
                <Icon name="Camera" />
              </span>
              <span style={{ minWidth: 0 }}>
                <b style={{ fontWeight: 500 }}>{p.values.projectName}</b>
                <span className="muted small" style={{ display: "block" }}>
                  {p.values.projectId} · {p.values.siteName}
                </span>
              </span>
              <Icon name="ArrowRight" />
            </Link>
          ))}
        </section>
      </main>
    </AppShell>
  );
}
