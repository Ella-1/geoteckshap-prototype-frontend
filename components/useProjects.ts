"use client";

import { useEffect, useState } from "react";
import { api, errorText } from "@/lib/api";
import type { Checklist, Project } from "@/lib/types";

export type ProjectRow = Project & { checklist?: Checklist };

/** Projects with their checklists, newest first. */
export function useProjects() {
  const [rows, setRows] = useState<ProjectRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const projects = await api<Project[]>("/projects");
        projects.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        if (!alive) return;
        setRows(projects);
        const lists = await Promise.all(projects.slice(0, 24).map((p) => api<Checklist>(`/projects/${p.id}/checklist`).catch(() => undefined)));
        if (alive) setRows(projects.map((p, i) => ({ ...p, checklist: lists[i] })));
      } catch (e) {
        if (alive) setError(errorText(e));
      }
    })();
    return () => {
      alive = false;
    };
  }, []);
  return { rows, error };
}
