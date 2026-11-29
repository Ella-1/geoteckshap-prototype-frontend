"use client";

import { useCallback, useEffect, useState } from "react";
import { api, errorText } from "@/lib/api";
import type { Checklist, Doc, Project } from "@/lib/types";

/** A project with its checklist and documents. Polls every 2 s while anything is being read. */
export function useProject(id: string) {
  const [project, setProject] = useState<Project | null>(null);
  const [checklist, setChecklist] = useState<Checklist | null>(null);
  const [docs, setDocs] = useState<Doc[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const [p, c, d] = await Promise.all([api<Project>(`/projects/${id}`), api<Checklist>(`/projects/${id}/checklist`), api<Doc[]>(`/projects/${id}/documents`)]);
      setProject(p);
      setChecklist(c);
      setDocs(d);
      setError(null);
    } catch (e) {
      setError(errorText(e));
    }
  }, [id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- first load
    reload();
  }, [reload]);

  const reading = docs?.some((d) => d.status === "reading" || d.status === "checking") ?? false;
  useEffect(() => {
    if (!reading) return;
    const t = setInterval(reload, 2000);
    return () => clearInterval(t);
  }, [reading, reload]);

  return { project, checklist, docs, error, reload };
}
