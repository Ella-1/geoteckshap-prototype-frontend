"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Field, FormError, useSubmit } from "@/components/Form";
import { api } from "@/lib/api";

type Result = { next: "dashboard" | "verify" | "organization" | "two_step"; twoStepToken?: string };

function safeNext(n: string | null) {
  return n && n.startsWith("/") && !n.startsWith("//") ? n : "/";
}

function Login() {
  const router = useRouter();
  const params = useSearchParams();
  const { busy, run, fieldError, formError } = useSubmit();
  const [pending, setPending] = useState<string | null>(null);

  function go(r: Result) {
    if (r.next === "two_step" && r.twoStepToken) return setPending(r.twoStepToken);
    if (r.next === "verify") return router.replace("/verify");
    if (r.next === "organization") return router.replace("/workspace");
    router.replace(safeNext(params.get("next")));
  }

  if (pending)
    return (
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          const code = String(new FormData(e.currentTarget).get("code") ?? "");
          run(async () => go(await api<Result>("/auth/two-step", { body: { token: pending, code } })));
        }}
      >
        <h1 style={{ fontSize: 24 }}>Enter your code</h1>
        <p className="muted">Open your authenticator app and type the 6-digit code for Geotekshap. Lost your phone? Use a recovery code.</p>
        <Field id="code" label="Code" inputMode="numeric" autoComplete="one-time-code" autoFocus required maxLength={9} placeholder="123 456" error={fieldError("code")} />
        <FormError message={formError} />
        <button className="btn primary block" disabled={busy}>
          {busy ? "Checking…" : "Sign in"}
        </button>
        <button type="button" className="btn ghost block" onClick={() => setPending(null)}>
          Use a different account
        </button>
      </form>
    );

  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        run(async () => go(await api<Result>("/auth/login", { body: { email: f.get("email"), password: f.get("password") } })));
      }}
    >
      <h1 style={{ fontSize: 26 }}>Sign in</h1>
      <Field id="email" label="Work email" type="email" autoComplete="email" required autoFocus error={fieldError("email")} />
      <Field id="password" label="Password" type="password" autoComplete="current-password" required error={fieldError("password")} />
      <FormError message={formError} />
      <button className="btn primary block" disabled={busy}>
        {busy ? "Signing in…" : "Sign in"}
      </button>
      <p className="muted small" style={{ textAlign: "center" }}>
        New to Geotekshap? <Link href="/register">Start a free trial</Link>
      </p>
    </form>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <Login />
    </Suspense>
  );
}
