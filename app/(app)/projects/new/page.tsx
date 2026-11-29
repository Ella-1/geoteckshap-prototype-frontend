"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Field, FormError, useSubmit } from "@/components/Form";
import { Icon } from "@/components/Icon";
import { api } from "@/lib/api";
import { STRUCTURES } from "@/lib/types";

const STATES = ["Abuja (FCT)", "Abia", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi", "Bayelsa", "Benue", "Borno", "Cross River", "Delta", "Ebonyi", "Edo", "Ekiti", "Enugu", "Gombe", "Imo", "Jigawa", "Kaduna", "Kano", "Katsina", "Kebbi", "Kogi", "Kwara", "Lagos", "Nasarawa", "Niger", "Ogun", "Ondo", "Osun", "Oyo", "Plateau", "Rivers", "Sokoto", "Taraba", "Yobe", "Zamfara"];

export default function NewProject() {
  const router = useRouter();
  const { busy, run, fieldError, formError } = useSubmit();
  const [structure, setStructure] = useState("building");

  return (
    <AppShell crumbs={<><Link href="/">Projects</Link> / <span>New project</span></>}>
      <main className="page" style={{ maxWidth: 820 }}>
        <div>
          <h1>New project</h1>
          <p className="muted" style={{ marginTop: 6 }}>
            What is being built decides which tests the report needs. You can change it later.
          </p>
        </div>
        <form
          className="card pad stack"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const s = STRUCTURES.find((x) => x.id === structure)!;
            const v = (k: string) => String(f.get(k) ?? "").trim();
            run(async () => {
              const saved = await api<{ project: { id: string } }>("/projects", {
                body: {
                  entryMethod: "latlong",
                  values: {
                    projectId: v("projectId"),
                    projectName: v("projectName"),
                    client: v("client"),
                    projectType: s.projectType,
                    siteName: v("siteName"),
                    country: "Nigeria",
                    region: v("region"),
                    address: v("address") || v("siteName"),
                    coordinateSystem: "EPSG:4326",
                    datum: "WGS 84",
                  },
                },
              });
              await api(`/projects/${saved.project.id}/structure`, { method: "PUT", body: { structureType: structure } });
              router.replace(`/projects/${saved.project.id}`);
            });
          }}
        >
          <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="small muted" style={{ fontWeight: 500, marginBottom: 10 }}>
              What is being built?
            </legend>
            <div className="structures">
              {STRUCTURES.map((s) => (
                <label key={s.id} className={s.id === structure ? "structure on" : "structure"}>
                  <input type="radio" name="structure" value={s.id} checked={s.id === structure} onChange={() => setStructure(s.id)} className="sr-only" />
                  <Icon name={s.icon} size={24} />
                  {s.label}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid-2">
            <Field id="projectName" label="Project name" required placeholder="Two-storey classroom block" error={fieldError("projectName")} />
            <Field id="projectId" label="Project code" required placeholder="SGC-26-014" error={fieldError("projectId")} hint="Your own reference. Unique in your firm." />
            <Field id="client" label="Client" required placeholder="Kaduna State SUBEB" error={fieldError("client")} />
            <Field id="siteName" label="Site" required placeholder="GSS Tudun Wada" error={fieldError("siteName")} />
            <div className="field">
              <label htmlFor="region">State</label>
              <select id="region" name="region" className="input" defaultValue="Kaduna" required>
                {STATES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
            <Field id="address" label="Address or description (optional)" placeholder="Behind the admin block" error={fieldError("address")} />
          </div>
          <FormError message={formError} />
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <Link href="/" className="btn ghost">
              Cancel
            </Link>
            <button className="btn primary" disabled={busy}>
              {busy ? "Creating…" : "Create project"}
            </button>
          </div>
        </form>
      </main>
    </AppShell>
  );
}
