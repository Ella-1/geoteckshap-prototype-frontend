"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Field, FormError, useSubmit } from "@/components/Form";
import { api } from "@/lib/api";

export default function RegisterPage() {
  const router = useRouter();
  const { busy, run, fieldError, formError } = useSubmit();
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        run(async () => {
          await api("/auth/register", { body: { name: f.get("name"), email: f.get("email"), password: f.get("password") } });
          router.replace("/verify");
        });
      }}
    >
      <h1 style={{ fontSize: 26 }}>Start your free trial</h1>
      <p className="muted small">14 days, every feature, no card.</p>
      <Field id="name" label="Full name" autoComplete="name" required autoFocus error={fieldError("name")} />
      <Field id="email" label="Work email" type="email" autoComplete="email" required error={fieldError("email")} />
      <Field id="password" label="Password" type="password" autoComplete="new-password" required minLength={10} hint="At least 10 characters, with a letter and a number." error={fieldError("password")} />
      <FormError message={formError} />
      <button className="btn primary block" disabled={busy}>
        {busy ? "Creating your account…" : "Create account"}
      </button>
      <p className="muted small" style={{ textAlign: "center" }}>
        Already have an account? <Link href="/login">Sign in</Link>
      </p>
    </form>
  );
}
