"use client";

import { useRef, useState } from "react";
import { api, errorText, shrinkPhoto } from "@/lib/api";
import type { SoilAnswer } from "@/lib/types";
import { Icon } from "./Icon";

/** "Name soil": a quick visual description from one photo, for logging on site. Always one tap away. */
export function SoilNamer() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="fab" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <Icon name="Scan" size={20} /> Name soil
      </button>
      {open && <SoilSheet onClose={() => setOpen(false)} />}
    </>
  );
}

function SoilSheet({ onClose }: { onClose: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [notes, setNotes] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState<SoilAnswer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function pick(file: File | undefined) {
    if (!file) return;
    setError(null);
    setAnswer(null);
    setBusy(true);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(URL.createObjectURL(file));
    try {
      const photo = await shrinkPhoto(file);
      setAnswer(await api<SoilAnswer>("/soil/name", { raw: photo, query: { notes } }));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="sheet-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="card sheet" role="dialog" aria-modal="true" aria-labelledby="soil-title">
        <div className="spread">
          <h2 id="soil-title">Name a soil</h2>
          <button className="icon-btn" aria-label="Close" onClick={onClose}>
            <Icon name="CloseSquare" />
          </button>
        </div>
        {!answer && (
          <p className="muted small">Hold the phone 20–30 cm from a freshly cut face, in daylight. A coin or pen beside it helps with scale.</p>
        )}
        <div className="field">
          <label htmlFor="soil-notes">Where (optional)</label>
          <input id="soil-notes" className="input" placeholder="TP1 · 1.20 m" value={notes} maxLength={300} onChange={(e) => setNotes(e.target.value)} />
        </div>
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element -- a local blob preview
          <img src={preview} alt="The soil photo" style={{ width: "100%", maxHeight: 220, objectFit: "cover", borderRadius: 12 }} />
        )}
        {busy && (
          <div className="row muted" role="status">
            <span className="spinner" /> Looking at the soil…
          </div>
        )}
        {error && (
          <div className="banner warn" role="alert">
            <Icon name="Warning2" /> {error}
          </div>
        )}
        {answer && (
          <div className="stack" role="status">
            <div>
              <span className="muted small">Looks like</span>
              <h2 style={{ fontSize: 24, lineHeight: "30px", marginTop: 4 }}>{answer.name}</h2>
              <div className="row" style={{ marginTop: 8 }}>
                <span className={answer.confidence >= 0.75 ? "chip ok" : answer.confidence >= 0.5 ? "chip info" : "chip warn"}>
                  {answer.confidence >= 0.75 ? "High" : answer.confidence >= 0.5 ? "Medium" : "Low"} confidence · {Math.round(answer.confidence * 100)}%
                </span>
                {answer.moisture && <span className="chip">{answer.moisture}</span>}
              </div>
            </div>
            {answer.why && (
              <p className="small">
                <span className="muted">What gave it away: </span>
                {answer.why}
              </p>
            )}
            {answer.tips.length > 0 && (
              <div className="small">
                <span className="muted">To be surer on site</span>
                <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                  {answer.tips.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </div>
            )}
            <button
              className="btn"
              onClick={async () => {
                await navigator.clipboard?.writeText(notes ? `${notes}: ${answer.name}` : answer.name).catch(() => {});
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              }}
            >
              <Icon name="Copy" size={18} /> {copied ? "Copied" : "Copy the name for the log"}
            </button>
          </div>
        )}
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" hidden onChange={(e) => pick(e.target.files?.[0])} />
        <button className="btn primary block" disabled={busy} onClick={() => input.current?.click()}>
          <Icon name="Camera" size={18} /> {answer ? "Name another" : "Take a photo"}
        </button>
        <p className="subtle small" style={{ textAlign: "center" }}>
          A visual name from a photo, not a lab classification.
        </p>
      </div>
    </div>
  );
}
