"use client";

import { useState } from "react";
import { api, errorText } from "@/lib/api";
import type { Project } from "@/lib/types";

// The parts of the report the lab files cannot supply: where the site is, what it looks like and
// its geology. Saved on the project; the report updates as soon as they are saved.
export function SiteEditor({
  project,
  onSaved,
}: {
  project: Project;
  onSaved: () => Promise<void> | void;
}) {
  const v = project.values;
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    description: v.description ?? "",
    topography: v.topography ?? "",
    geology: v.geology ?? "",
    latitude: v.latitude ?? "",
    longitude: v.longitude ?? "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));
  const missing = [
    !v.description && "site description",
    !v.topography && "topography",
    !v.geology && "geology",
    !v.latitude && "location",
  ].filter(Boolean) as string[];

  if (!open)
    return (
      <div className="banner no-print site-prompt">
        <span>
          {missing.length
            ? `Add the ${missing.join(", ")} so the report can describe the site.`
            : "Site description, topography, geology and location are in the report."}
        </span>
        <button className="btn" onClick={() => setOpen(true)}>
          {missing.length ? "Add site details" : "Edit site details"}
        </button>
      </div>
    );

  return (
    <form
      className="card site-editor no-print"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
          await api(`/projects/${project.id}/site`, {
            method: "PUT",
            body: form,
          });
          await onSaved();
          setOpen(false);
        } catch (err) {
          setError(errorText(err));
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2>Site details</h2>
      <p className="muted small">
        The lab files cannot tell the app about the site itself. What you write
        here goes into the report as written.
      </p>
      <label className="field">
        <span>Site location and description</span>
        <textarea
          className="input"
          rows={3}
          value={form.description}
          onChange={set("description")}
          placeholder="e.g. The site lies about 2 km east of Kaoje town on the Bagudo road. It is open farmland with scattered shrubs and no existing structures."
        />
      </label>
      <label className="field">
        <span>Topography and drainage</span>
        <textarea
          className="input"
          rows={2}
          value={form.topography}
          onChange={set("topography")}
          placeholder="e.g. The ground is gently undulating and falls towards the River Niger to the west. Surface water drains freely."
        />
      </label>
      <label className="field">
        <span>Geology</span>
        <textarea
          className="input"
          rows={3}
          value={form.geology}
          onChange={set("geology")}
          placeholder="e.g. The site is underlain by the sediments of the Sokoto Basin (Gundumi and Illo formations): sands, clays and laterite over sandstone."
        />
      </label>
      <div className="row site-coords">
        <label className="field">
          <span>Latitude</span>
          <input
            className="input"
            inputMode="decimal"
            value={form.latitude}
            onChange={set("latitude")}
            placeholder="11.85"
          />
        </label>
        <label className="field">
          <span>Longitude</span>
          <input
            className="input"
            inputMode="decimal"
            value={form.longitude}
            onChange={set("longitude")}
            placeholder="4.12"
          />
        </label>
        <button
          type="button"
          className="btn"
          onClick={() =>
            navigator.geolocation?.getCurrentPosition(
              (p) =>
                setForm((f) => ({
                  ...f,
                  latitude: p.coords.latitude.toFixed(6),
                  longitude: p.coords.longitude.toFixed(6),
                })),
              () => setError("Your location could not be read."),
            )
          }
        >
          I am on site: use my location
        </button>
      </div>
      <p className="muted small">
        With a latitude and longitude the report gets a site location plan.
      </p>
      {error && <div className="banner bad">{error}</div>}
      <div className="row">
        <button className="btn primary" disabled={busy}>
          {busy ? "Saving…" : "Save site details"}
        </button>
        <button type="button" className="btn" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}
