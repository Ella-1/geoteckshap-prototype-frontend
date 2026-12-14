"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { DocStatusChip } from "@/components/DocStatus";
import { Icon } from "@/components/Icon";
import { api, errorText } from "@/lib/api";
import { DOC_TYPES, type Doc, type DocValue } from "@/lib/types";

const TESTS: Record<string, string> = {
  moisture: "Moisture content",
  atterberg: "Atterberg limits",
  grading: "Particle size",
  compaction: "Compaction",
  shear_box: "Shear strength",
  cbr: "CBR",
  spt: "SPT",
  strata: "Strata",
  water: "Groundwater",
};

export default function DocumentPage() {
  const { id, docId } = useParams<{ id: string; docId: string }>();
  const router = useRouter();
  const [doc, setDoc] = useState<Doc | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [onlyOpen, setOnlyOpen] = useState(false);

  const load = useCallback(() => {
    api<Doc>(`/documents/${docId}`)
      .then((d) => {
        setDoc(d);
        setError(null);
      })
      .catch((e) => setError(errorText(e)));
  }, [docId]);

  useEffect(() => {
     
    load();
  }, [load]);
  useEffect(() => {
    if (doc?.status !== "reading") return;
    const t = setInterval(load, 2000);
    return () => clearInterval(t);
  }, [doc?.status, load]);

  if (!doc)
    return (
      <AppShell crumbs={<Link href={`/projects/${id}`}>Project</Link>}>
        <main className="page">{error ? <div className="banner bad">{error}</div> : <div className="empty"><span className="spinner" style={{ margin: "0 auto" }} /></div>}</main>
      </AppShell>
    );

  const values = (doc.values ?? []).filter((v) => !onlyOpen || v.status === "needs_you");
  const groups = new Map<string, DocValue[]>();
  for (const v of values) {
    const k = `${v.test}`;
    groups.set(k, [...(groups.get(k) ?? []), v]);
  }
  const open = (doc.values ?? []).filter((v) => v.status === "needs_you").length;

  function replace(v: DocValue) {
    setDoc((d) => {
      if (!d) return d;
      const list = d.values!.map((x) => (x.id === v.id ? v : x));
      return { ...d, values: list, counts: { total: list.filter((x) => x.status !== "rejected").length, needsYou: list.filter((x) => x.status === "needs_you").length } };
    });
  }

  return (
    <AppShell
      crumbs={
        <>
          <Link href={`/projects/${id}`}>Project</Link> / <span>{doc.name}</span>
        </>
      }
    >
      <main className="page">
        <div className="page-head">
          <div style={{ minWidth: 0 }}>
            <span className="muted small">
              {doc.reader === "ai" ? "Read by AI from a photo or scan" : doc.reader === "rules" ? "Read directly from the file" : "Document"}
              {doc.pages > 1 ? ` · ${doc.pages} pages` : ""}
            </span>
            <h1 style={{ marginTop: 4, wordBreak: "break-word" }}>{doc.name}</h1>
            <div className="row" style={{ marginTop: 10 }}>
              <DocStatusChip doc={doc} />
              {doc.matched.length > 0 && <span className="muted small">{doc.matched.join(", ")}</span>}
            </div>
          </div>
          <div className="row">
            <button
              className="btn"
              onClick={async () => {
                // Open the tab during the click (so it isn't blocked), then point it at the signed link.
                const w = window.open("", "_blank");
                if (w) w.opener = null;
                try {
                  const { url } = await api<{ url: string }>(`/documents/${docId}/url`, { query: { inline: "1" } });
                  if (w) w.location.href = url;
                  else window.location.href = url;
                } catch (e) {
                  w?.close();
                  setError(errorText(e));
                }
              }}
            >
              <Icon name="Eye" size={18} /> Open the original
            </button>
            <select
              className="input"
              style={{ width: "auto" }}
              aria-label="Document type"
              value={doc.docType}
              onChange={async (e) => {
                try {
                  const d = await api<Doc>(`/documents/${docId}/type`, { method: "PUT", body: { docType: e.target.value } });
                  setDoc((old) => (old ? { ...old, docType: d.docType } : d));
                } catch (err) {
                  setError(errorText(err));
                }
              }}
            >
              {Object.entries(DOC_TYPES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && <div className="banner bad">{error}</div>}
        {doc.status === "reading" && (
          <div className="banner">
            <span className="spinner" /> Reading the values. This page updates by itself.
          </div>
        )}
        {(doc.status === "failed" || doc.status === "needs_attention") && (
          <div className="banner warn">
            <Icon name="Warning2" />
            <span>
              {doc.problem}
              {doc.quality.issues.length > 0 && doc.status === "needs_attention" && ` ${doc.quality.issues.map((q) => q.message).join(" ")}`}
            </span>
          </div>
        )}
        {doc.status === "read" && doc.problem && (
          <div className="banner warn">
            <Icon name="Information" /> {doc.problem}
          </div>
        )}
        {doc.status === "read" && open > 0 && (
          <div className="banner warn">
            <Icon name="Warning2" />
            <span>
              <b>
                {open} value{open === 1 ? "" : "s"} need{open === 1 ? "s" : ""} you.
              </b>{" "}
              I won’t guess a value that changes the design. Check each against the sheet, then confirm or correct it.
            </span>
          </div>
        )}

        {doc.status === "read" && (doc.values?.length ?? 0) > 0 && (
          <div className="spread">
            <div className="row">
              <button className={onlyOpen ? "btn small" : "btn small primary"} onClick={() => setOnlyOpen(false)}>
                All {doc.values!.length}
              </button>
              <button className={onlyOpen ? "btn small primary" : "btn small"} onClick={() => setOnlyOpen(true)} disabled={!open}>
                To confirm {open}
              </button>
            </div>
            <span className="muted small">
              <span className="chip ok">checked</span> recalculated and agrees · <span className="chip warn">confirm</span> doesn’t add up or hard to read
            </span>
          </div>
        )}

        {[...groups.entries()].map(([test, list]) => (
          <section key={test} className="card" aria-label={TESTS[test] ?? test}>
            <div className="spread" style={{ padding: "16px 20px" }}>
              <h2>{TESTS[test] ?? test}</h2>
              <span className="muted small">{list.length} values</span>
            </div>
            <div className="value-row head muted small">
              <span>Sample</span>
              <span>Value</span>
              <span>Status</span>
              <span />
            </div>
            {list.map((v) => (
              <ValueRow key={v.id} docId={docId} v={v} onChange={replace} />
            ))}
          </section>
        ))}

        <div className="row no-print" style={{ justifyContent: "space-between" }}>
          <div className="row">
            {(doc.status === "failed" || doc.status === "read" || doc.status === "reading") && (
              <button
                className="btn"
                onClick={async () => {
                  try {
                    setDoc(await api<Doc>(`/documents/${docId}/retry`, { method: "POST" }));
                  } catch (e) {
                    setError(errorText(e));
                  }
                }}
              >
                <Icon name="Refresh2" size={18} /> Read again
              </button>
            )}
            <button
              className="btn danger"
              onClick={async () => {
                if (!confirm(`Delete “${doc.name}” and every value read from it?`)) return;
                try {
                  await api(`/documents/${docId}`, { method: "DELETE" });
                  router.replace(`/projects/${id}`);
                } catch (e) {
                  setError(errorText(e));
                }
              }}
            >
              <Icon name="Trash" size={18} /> Delete
            </button>
          </div>
          <Link href={`/projects/${id}`} className="btn primary">
            Back to the project
          </Link>
        </div>
      </main>
    </AppShell>
  );
}

function ValueRow({ docId, v, onChange }: { docId: string; v: DocValue; onChange: (v: DocValue) => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(v.value);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function act(action: "confirm" | "edit" | "reject", value?: string) {
    setBusy(true);
    setError(null);
    try {
      onChange(await api<DocValue>(`/documents/${docId}/values/${v.id}`, { method: "PATCH", body: { action, value } }));
      setEditing(false);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  const where = v.source?.calculated ? `worked out ${v.source.calculated}` : v.source?.row ? `row ${v.source.row}` : v.source?.page ? `page ${v.source.page}` : "";
  return (
    <div className={v.status === "needs_you" ? "value-row open" : v.status === "rejected" ? "value-row rejected" : "value-row"}>
      <span className="mono small">{v.sampleCode || v.boreholeCode || "—"}</span>
      <span style={{ minWidth: 0 }}>
        <span className="muted small" style={{ display: "block" }}>
          {v.label}
          {where && ` · ${where}`}
        </span>
        {editing ? (
          <form
            className="row"
            style={{ marginTop: 6 }}
            onSubmit={(e) => {
              e.preventDefault();
              act("edit", draft);
            }}
          >
            <input className="input" style={{ maxWidth: 160, minHeight: 38 }} value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus aria-label={`New value for ${v.label}`} />
            <button className="btn small primary" disabled={busy}>
              Save
            </button>
            <button type="button" className="btn small ghost" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </form>
        ) : (
          <b style={{ fontSize: 16 }}>
            {v.value}
            {v.unit && v.unit !== "%" && v.unit !== "°" ? ` ${v.unit}` : v.unit}
          </b>
        )}
        {v.originalValue && <span className="subtle small"> (was {v.originalValue})</span>}
        {v.note && v.status === "needs_you" && (
          <span className="small" style={{ display: "block", color: "var(--orange-light)", marginTop: 4 }}>
            {v.note}
          </span>
        )}
        {error && (
          <span className="small" style={{ display: "block", color: "var(--red)" }}>
            {error}
          </span>
        )}
      </span>
      <span>
        {v.status === "needs_you" && <span className="chip warn">Confirm</span>}
        {v.status === "checked" && <span className="chip ok">Checked</span>}
        {v.status === "sure" && <span className="chip">Read</span>}
        {v.status === "confirmed" && <span className="chip ok">Confirmed</span>}
        {v.status === "rejected" && <span className="chip bad">Rejected</span>}
      </span>
      <span className="row" style={{ justifyContent: "flex-end", gap: 6 }}>
        {v.status === "needs_you" && (
          <button className="btn small primary" disabled={busy} onClick={() => act("confirm")}>
            It’s right
          </button>
        )}
        {!editing && v.status !== "rejected" && (
          <button className="btn small" disabled={busy} onClick={() => (setDraft(v.value), setEditing(true))} aria-label={`Correct ${v.label} ${v.sampleCode}`}>
            <Icon name="Edit2" size={16} />
          </button>
        )}
        {v.status !== "rejected" && (
          <button className="btn small ghost" disabled={busy} onClick={() => act("reject")} aria-label={`Reject ${v.label} ${v.sampleCode}`} title="Not a real value">
            <Icon name="CloseCircle" size={16} />
          </button>
        )}
      </span>
    </div>
  );
}
