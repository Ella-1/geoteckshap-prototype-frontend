"use client";

import { useRouter } from "next/navigation";
import { Field, FormError, useSubmit } from "@/components/Form";
import { api } from "@/lib/api";

export default function WorkspacePage() {
  const router = useRouter();
  const { busy, run, fieldError, formError } = useSubmit();
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        run(async () => {
          // The person who sets up the firm can do the work and review it; roles can be changed later in the admin console.
          await api("/organizations", { body: { kind: "company", name: f.get("name"), country: f.get("country"), alsoFieldEngineer: true, alsoReviewer: true } });
          router.replace("/");
        });
      }}
    >
      <h1 style={{ fontSize: 26 }}>Your firm or lab</h1>
      <p className="muted">Projects, people and reports live here. You can invite your team next.</p>
      <Field id="name" label="Name" required autoFocus placeholder="Savannah Geotechnical Ltd" error={fieldError("name")} />
      <div className="field">
        <label htmlFor="country">Country</label>
        <select id="country" name="country" className="input" defaultValue="Nigeria">
          {["Nigeria", "Ghana", "Kenya", "South Africa", "United Kingdom", "Other"].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>
      <FormError message={formError} />
      <button className="btn primary block" disabled={busy}>
        {busy ? "Setting up…" : "Continue"}
      </button>
    </form>
  );
}
