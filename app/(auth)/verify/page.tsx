"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field, FormError, useSubmit } from "@/components/Form";
import { api } from "@/lib/api";

export default function VerifyPage() {
  const router = useRouter();
  const { busy, run, fieldError, formError } = useSubmit();
  const [sent, setSent] = useState(false);
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        const code = String(new FormData(e.currentTarget).get("code") ?? "").replace(/\s/g, "");
        run(async () => {
          const r = await api<{ hasOrganization: boolean }>("/auth/verify-email", { body: { code } });
          router.replace(r.hasOrganization ? "/" : "/workspace");
        });
      }}
    >
      <h1 style={{ fontSize: 26 }}>Check your email</h1>
      <p className="muted">We sent you a 6-digit code. It expires in 15 minutes.</p>
      <Field id="code" label="Code" inputMode="numeric" autoComplete="one-time-code" required autoFocus maxLength={7} error={fieldError("code")} />
      <FormError message={formError} />
      <button className="btn primary block" disabled={busy}>
        {busy ? "Checking…" : "Continue"}
      </button>
      <button
        type="button"
        className="btn ghost block"
        disabled={sent}
        onClick={() => run(async () => (await api("/auth/verify-email/resend", { method: "POST" }), setSent(true)))}
      >
        {sent ? "Sent. Check your inbox." : "Send a new code"}
      </button>
    </form>
  );
}
