"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Icon } from "@/components/Icon";
import { useSession } from "@/components/Session";
import { guideKey, SnapGuide } from "@/components/SnapGuide";
import { useProject } from "@/components/useProject";
import { api, ApiError, errorText, shrinkPhoto, uploadDocument } from "@/lib/api";
import type { Doc } from "@/lib/types";

type Shot = { id: string; preview: string; stage: "upload" | "check" | "reading" | "done" | "error"; doc?: Doc; error?: string };

export default function SnapPage() {
  const { id } = useParams<{ id: string }>();
  const { session } = useSession();
  const { project, checklist, reload } = useProject(id);
  const camera = useRef<HTMLInputElement>(null);
  const [guideDone, setGuideDone] = useState<boolean | null>(null);
  const [shots, setShots] = useState<Shot[]>([]);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from this device
      setGuideDone(localStorage.getItem(guideKey(session.user.id)) === "done");
    } catch {
      setGuideDone(false);
    }
  }, [session.user.id]);

  // Follow photos that are being read.
  const reading = shots.filter((s) => s.stage === "reading" && s.doc).map((s) => s.doc!.id).join(",");
  useEffect(() => {
    if (!reading) return;
    const t = setInterval(async () => {
      for (const docId of reading.split(",")) {
        const d = await api<Doc>(`/documents/${docId}`).catch(() => null);
        if (d && d.status !== "reading") {
          setShots((l) => l.map((s) => (s.doc?.id === docId ? { ...s, doc: d, stage: "done" } : s)));
          reload();
        }
      }
    }, 2000);
    return () => clearInterval(t);
  }, [reading, reload]);

  async function take(file: File | undefined) {
    if (!file) return;
    const shot: Shot = { id: crypto.randomUUID(), preview: URL.createObjectURL(file), stage: "upload" };
    setShots((l) => [shot, ...l]);
    const set = (p: Partial<Shot>) => setShots((l) => l.map((s) => (s.id === shot.id ? { ...s, ...p } : s)));
    try {
      const photo = await shrinkPhoto(file);
      const named = new File([photo], `Snap ${new Date().toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}.${photo.type === "image/png" ? "png" : "jpg"}`, { type: photo.type });
      const doc = await uploadDocument(id, named, (st) => st !== "fingerprint" && set({ stage: st }));
      set({ doc, stage: doc.status === "reading" ? "reading" : "done" });
    } catch (e) {
      set({ stage: "error", error: e instanceof ApiError && e.code === "duplicate" ? "You already sent this photo." : errorText(e) });
    }
  }

  const missing = checklist?.items.filter((i) => !i.done) ?? [];

  return (
    <AppShell
      crumbs={
        <>
          <Link href={`/projects/${id}`}>{project?.values.projectName ?? "Project"}</Link> / <span>Snap</span>
        </>
      }
    >
      <main className="page" style={{ maxWidth: 620 }}>
        {guideDone === false && (
          <SnapGuide
            onDone={() => {
              try {
                localStorage.setItem(guideKey(session.user.id), "done");
              } catch {}
              setGuideDone(true);
            }}
          />
        )}
        {guideDone && (
          <>
            <div>
              <span className="muted small mono">{project?.values.projectId}</span>
              <h1 style={{ marginTop: 4 }}>Snap a lab or field sheet</h1>
              <p className="muted" style={{ marginTop: 6 }}>
                One page per photo. Each photo is checked straight away; you’ll know in seconds if it needs taking again.
              </p>
            </div>
            <input ref={camera} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" hidden onChange={(e) => (take(e.target.files?.[0]), (e.target.value = ""))} />
            <button className="snap-btn" onClick={() => camera.current?.click()}>
              <Icon name="Camera" size={34} />
              Take a photo
            </button>
            {missing.length > 0 && (
              <div className="banner">
                <Icon name="Information" />
                <span>
                  Still needed for this {checklist?.structureType.replace("_", "-")}: {missing.map((m) => m.label.toLowerCase()).join(", ")}.
                </span>
              </div>
            )}
            {shots.map((s) => (
              <div key={s.id} className="card shot">
                {/* eslint-disable-next-line @next/next/no-img-element -- local preview */}
                <img src={s.preview} alt="" />
                <div style={{ minWidth: 0, flex: 1 }} role="status">
                  {s.stage === "upload" && <Busy text="Sending…" />}
                  {s.stage === "check" && <Busy text="Checking the photo…" />}
                  {s.stage === "reading" && <Busy text="Reading the values…" />}
                  {s.stage === "error" && <p style={{ color: "var(--orange-light)" }}>{s.error}</p>}
                  {s.stage === "done" && s.doc && <ShotResult doc={s.doc} projectId={id} onRetake={() => camera.current?.click()} />}
                </div>
              </div>
            ))}
            <p className="muted small" style={{ textAlign: "center" }}>
              Have the lab’s file instead? <Link href={`/projects/${id}/upload`}>Upload it</Link>; it’s always clearer than a photo.
            </p>
          </>
        )}
      </main>
    </AppShell>
  );
}

function Busy({ text }: { text: string }) {
  return (
    <span className="row muted">
      <span className="spinner" /> {text}
    </span>
  );
}

function ShotResult({ doc, projectId, onRetake }: { doc: Doc; projectId: string; onRetake: () => void }) {
  if (doc.status === "needs_attention")
    return (
      <div className="stack" style={{ gap: 8 }}>
        <b style={{ color: "var(--orange-light)" }}>Take this one again</b>
        <span className="small">{doc.quality.issues.map((q) => q.message).join(" ")}</span>
        <button className="btn small primary" onClick={onRetake}>
          Retake
        </button>
      </div>
    );
  if (doc.status === "failed")
    return (
      <div className="stack" style={{ gap: 8 }}>
        <b style={{ color: "var(--orange-light)" }}>Couldn’t read it</b>
        <span className="small">{doc.problem}</span>
      </div>
    );
  return (
    <div className="stack" style={{ gap: 8 }}>
      <b>
        {doc.counts.total} values read
        {doc.counts.needsYou > 0 && <span style={{ color: "var(--orange-light)" }}> · {doc.counts.needsYou} to confirm</span>}
      </b>
      {doc.quality.issues.length > 0 && <span className="small muted">{doc.quality.issues[0].message}</span>}
      {doc.problem && <span className="small muted">{doc.problem}</span>}
      <Link href={`/projects/${projectId}/documents/${doc.id}`} className="btn small">
        {doc.counts.needsYou > 0 ? "Confirm them" : "See the values"}
      </Link>
    </div>
  );
}
