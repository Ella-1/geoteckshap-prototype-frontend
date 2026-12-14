"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { kindLabel } from "@/components/DocStatus";
import { Icon } from "@/components/Icon";
import { useProject } from "@/components/useProject";
import { ACCEPT, stageText, useUploads, type Item } from "@/components/useUploads";
import { api, formatSize } from "@/lib/api";
import { DOC_TYPES, type Checklist } from "@/lib/types";

const STEPS = ["Choose files", "Upload and check", "Sort and match", "Confirm"];

function extKind(name: string) {
  const ext = name.toLowerCase().split(".").pop() ?? "";
  return kindLabel(ext === "jpg" ? "jpeg" : ext);
}

export default function UploadPage() {
  const { id } = useParams<{ id: string }>();
  const { project } = useProject(id);
  const up = useUploads(id);
  const [step, setStep] = useState(0);
  const [drag, setDrag] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const [checklist, setChecklist] = useState<Checklist | null>(null);

  const valid = up.items.filter((i) => i.stage !== "error");
  useEffect(() => {
    if (step === 1 && up.finished) {
      const t = setTimeout(() => setStep(2), 700);
      return () => clearTimeout(t);
    }
  }, [step, up.finished]);
  useEffect(() => {
    if (step === 3) api<Checklist>(`/projects/${id}/checklist`).then(setChecklist).catch(() => {});
  }, [step, id]);

  const done = up.items.filter((i) => i.doc && i.stage === "done");
  const toConfirm = done.reduce((n, i) => n + (i.doc!.counts.needsYou ?? 0), 0);
  const firstToConfirm = done.find((i) => i.doc!.counts.needsYou > 0)?.doc;

  return (
    <AppShell
      crumbs={
        <>
          <Link href="/">Projects</Link> / <Link href={`/projects/${id}`}>{project?.values.projectName ?? "Project"}</Link> / <span>Upload</span>
        </>
      }
    >
      <main className="page" style={{ maxWidth: 980 }}>
        <ol className="stepper" aria-label="Upload steps">
          {STEPS.map((s, i) => (
            <li key={s} className={i < step ? "done" : i === step ? "now" : ""} aria-current={i === step ? "step" : undefined}>
              <span>{i < step ? "✓" : i + 1}</span> {s}
            </li>
          ))}
        </ol>

        {step === 0 && (
          <>
            <div>
              <span className="muted small">Upload · step 1 of 4</span>
              <h1 style={{ marginTop: 4 }}>Upload your results</h1>
              <p className="muted" style={{ marginTop: 6 }}>
                Lab reports, results spreadsheets, borehole and trial pit logs, photos of sheets. Any mix, in any order.
              </p>
            </div>
            <div
              className={drag ? "drop on" : "drop"}
              onDragOver={(e) => {
                e.preventDefault();
                setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDrag(false);
                up.add(Array.from(e.dataTransfer.files));
              }}
            >
              <Icon name="DocumentUpload" size={40} />
              <b style={{ fontSize: 18 }}>Drag your files here</b>
              <span className="muted small">PDF, Excel (.xlsx, .xls), CSV, AGS 4, Word (.docx) or photos: lab sheets, SPT records and logs · up to 50 MB each</span>
              <button className="btn primary" onClick={() => picker.current?.click()}>
                Browse your computer
              </button>
              <input ref={picker} type="file" multiple accept={ACCEPT} hidden onChange={(e) => (up.add(Array.from(e.target.files ?? [])), (e.target.value = ""))} />
            </div>
            {up.items.length > 0 && (
              <section className="card">
                <div className="spread" style={{ padding: "14px 20px" }}>
                  <b>
                    {up.items.length} file{up.items.length === 1 ? "" : "s"} selected
                  </b>
                  <button className="btn ghost small" onClick={() => up.setItems([])}>
                    Clear
                  </button>
                </div>
                {up.items.map((i) => (
                  <FileRow key={i.key} item={i} onRemove={() => up.remove(i.key)} />
                ))}
              </section>
            )}
            <div className="spread">
              <Link href={`/projects/${id}`} className="btn ghost">
                ← Back
              </Link>
              <button
                className="btn primary"
                disabled={valid.length === 0}
                onClick={() => {
                  setStep(1);
                  up.start(up.items);
                }}
              >
                Upload and check {valid.length || ""} file{valid.length === 1 ? "" : "s"} →
              </button>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <div>
              <span className="muted small">Upload · step 2 of 4</span>
              <h1 style={{ marginTop: 4 }}>Uploading and checking</h1>
              <p className="muted" style={{ marginTop: 6 }}>
                Each file is checked for quality as it arrives, before anything is read.
              </p>
            </div>
            <section className="card">
              {up.items.map((i) => (
                <FileRow key={i.key} item={i} />
              ))}
            </section>
            {up.items
              .filter((i) => i.doc?.quality?.issues?.length && i.doc.status !== "needs_attention")
              .map((i) => (
                <div key={i.key} className="banner warn">
                  <Icon name="Warning2" />
                  <span>
                    <b>{i.file.name}</b>: {i.doc!.quality.issues.map((q) => q.message).join(" ")}
                  </span>
                </div>
              ))}
            <div className="spread">
              <span className="muted small" role="status">
                {up.finished
                  ? "All files are in."
                  : up.sending
                    ? "Keep this page open until every file is uploaded. Files not yet sent stop if you close it."
                    : "Every file is uploaded. You can leave this page; reading carries on and you’ll get a notification."}
              </span>
              <button className="btn primary" disabled={!up.finished} onClick={() => setStep(2)}>
                Continue →
              </button>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div>
              <span className="muted small">Upload · step 3 of 4</span>
              <h1 style={{ marginTop: 4 }}>We sorted your files</h1>
              <p className="muted" style={{ marginTop: 6 }}>
                Each file is matched to a test and to boreholes or samples. Check it looks right; change the type if it doesn’t.
              </p>
            </div>
            <section className="card">
              <div className="sort-row head muted small">
                <span>File</span>
                <span>We think it is</span>
                <span>Belongs to</span>
                <span>Values</span>
              </div>
              {up.items.map((i) => (
                <SortRow key={i.key} item={i} onType={(doc) => up.update(i.key, { doc })} />
              ))}
            </section>
            <div className="spread">
              <button className="btn ghost" onClick={() => setStep(0)}>
                ← Add more files
              </button>
              <button className="btn primary" onClick={() => setStep(3)}>
                Looks right · continue →
              </button>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <div>
              <span className="muted small">Upload · step 4 of 4</span>
              <h1 style={{ marginTop: 4 }}>{toConfirm ? `${toConfirm} value${toConfirm === 1 ? "" : "s"} need you` : "All checked"}</h1>
              <p className="muted" style={{ marginTop: 6 }}>
                Here’s what the project now covers. Nothing doubtful goes into the report until you’ve looked at it.
              </p>
            </div>
            <section className="card pad stack">
              <div className="spread">
                <b>What the report needs</b>
                {checklist && (
                  <span className="muted">
                    {checklist.done} of {checklist.total}
                  </span>
                )}
              </div>
              {checklist?.items.map((it) => (
                <div key={it.test} className="row" style={{ gap: 12 }}>
                  <span className={it.done ? (it.needsYou ? "tick warn" : "tick ok") : "tick"}>{it.done ? (it.needsYou ? "!" : "✓") : ""}</span>
                  <span style={{ flex: 1 }}>{it.label}</span>
                  <span className="muted small">{it.done ? `${it.values} values` : "Not added yet"}</span>
                </div>
              ))}
            </section>
            <div className="spread">
              <Link href={`/projects/${id}`} className="btn ghost">
                Back to the project
              </Link>
              {firstToConfirm ? (
                <Link href={`/projects/${id}/documents/${firstToConfirm.id}`} className="btn primary">
                  Confirm the values →
                </Link>
              ) : (
                <Link href={`/projects/${id}/results`} className="btn primary">
                  See the results →
                </Link>
              )}
            </div>
          </>
        )}
      </main>
    </AppShell>
  );
}

function FileRow({ item, onRemove }: { item: Item; onRemove?: () => void }) {
  const bad = item.stage === "error" || item.doc?.status === "needs_attention" || item.doc?.status === "failed";
  const busy = ["fingerprint", "upload", "check", "reading"].includes(item.stage);
  return (
    <div className="doc-row" style={{ cursor: "default" }}>
      <span className="kind">{extKind(item.file.name)}</span>
      <span style={{ minWidth: 0 }}>
        <b style={{ fontWeight: 500, display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.file.name}</b>
        <span className={bad ? "small" : "muted small"} style={{ color: bad ? "var(--orange-light)" : undefined }}>
          {formatSize(item.file.size)} · {item.doc?.status === "needs_attention" || item.doc?.status === "failed" ? item.doc.problem : stageText(item)}
          {item.duplicate && " Already in this project."}
        </span>
      </span>
      {onRemove ? (
        <button className="icon-btn" aria-label={`Remove ${item.file.name}`} onClick={onRemove}>
          <Icon name="Trash" size={18} />
        </button>
      ) : busy ? (
        <span className="spinner" />
      ) : bad ? (
        <Icon name="Warning2" color="var(--orange-light)" />
      ) : (
        <Icon name="TickCircle" color="var(--teal)" />
      )}
    </div>
  );
}

function SortRow({ item, onType }: { item: Item; onType: (d: import("@/lib/types").Doc) => void }) {
  const d = item.doc;
  if (!d || d.status !== "read")
    return (
      <div className="sort-row">
        <span className="ellipsis">{item.file.name}</span>
        <span className="muted small" style={{ gridColumn: "span 3" }}>
          {d?.problem || item.error || "Not read"}
        </span>
      </div>
    );
  return (
    <div className="sort-row">
      <span className="ellipsis" title={d.name}>
        {d.name}
      </span>
      <select
        className="input"
        style={{ minHeight: 36, padding: "6px 10px" }}
        aria-label={`Type of ${d.name}`}
        value={d.docType}
        onChange={async (e) => onType(await api(`/documents/${d.id}/type`, { method: "PUT", body: { docType: e.target.value } }))}
      >
        {Object.entries(DOC_TYPES).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
      <span className="small muted ellipsis">{d.matched.length ? d.matched.join(", ") : "No codes found"}</span>
      <span className="small">
        {d.counts.total}
        {d.counts.needsYou > 0 && <span className="chip warn" style={{ marginLeft: 8 }}>{d.counts.needsYou} to confirm</span>}
      </span>
    </div>
  );
}
