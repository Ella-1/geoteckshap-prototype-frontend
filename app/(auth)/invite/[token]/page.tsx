"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Field, FormError, useSubmit } from "@/components/Form";
import { api, errorText } from "@/lib/api";
import type { Session } from "@/lib/types";

type Preview = {
  problem?: string;
  organizationName?: string;
  email?: string;
  roles?: string[];
  projectNames?: string[];
  accountExists: boolean;
  invitedByName?: string;
};

const ROLE: Record<string, string> = { admin: "admin", field_engineer: "engineer", reviewer: "reviewer" };

/** Opening an invitation link: create an account (no email code needed: the link proves the inbox),
 *  or sign in, then join the firm and open it. */
export default function InvitePage() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [loadError, setLoadError] = useState<string | null>(null);
  const { busy, run, fieldError, formError } = useSubmit();

  useEffect(() => {
    api<Preview>(`/invitations/${token}`).then(setPreview).catch((e) => setLoadError(errorText(e)));
    api<Session>("/auth/session")
      .then(setSession)
      .catch(() => setSession(null));
  }, [token]);

  async function join() {
    const r = await api<{ orgId: string }>(`/invitations/${token}/accept`, { method: "POST" });
    await api("/auth/workspace", { body: { orgId: r.orgId } });
    router.replace("/");
  }

  if (loadError) return <FormError message={loadError} />;
  if (!preview || session === undefined)
    return (
      <div className="empty">
        <span className="spinner" style={{ margin: "0 auto" }} />
      </div>
    );
  if (preview.problem)
    return (
      <div className="stack">
        <h1 style={{ fontSize: 24 }}>This invitation can’t be used</h1>
        <p className="muted">{preview.problem}</p>
        <Link href="/login" className="btn block">
          Go to sign in
        </Link>
      </div>
    );

  const roles = (preview.roles ?? []).map((r) => ROLE[r] ?? r).join(" and ");
  const intro = (
    <>
      <h1 style={{ fontSize: 24 }}>Join {preview.organizationName}</h1>
      <p className="muted">
        {preview.invitedByName ? `${preview.invitedByName} invited you` : "You’re invited"} as {roles || "a member"}
        {preview.projectNames?.length ? ` on ${preview.projectNames.join(", ")}` : ""}.
      </p>
    </>
  );

  // Signed in already: one click to join (the API checks it's the invited email).
  if (session)
    return (
      <div className="stack">
        {intro}
        <p className="small muted">Signed in as {session.user.email}.</p>
        <FormError message={formError} />
        <button className="btn primary block" disabled={busy} onClick={() => run(join)}>
          {busy ? "Joining…" : `Join ${preview.organizationName}`}
        </button>
      </div>
    );

  // Has an account: sign in, then come back here.
  if (preview.accountExists)
    return (
      <div className="stack">
        {intro}
        <p className="muted">You already have a Geotekshap account for {preview.email}. Sign in to accept.</p>
        <Link href={`/login?next=${encodeURIComponent(`/invite/${token}`)}`} className="btn primary block">
          Sign in to accept
        </Link>
      </div>
    );

  // New: create the account for the invited email, then join.
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        run(async () => {
          await api("/auth/register", { body: { name: f.get("name"), email: preview.email, password: f.get("password"), inviteToken: token } });
          await join();
        });
      }}
    >
      {intro}
      <Field id="email" label="Email" value={preview.email ?? ""} readOnly />
      <Field id="name" label="Full name" autoComplete="name" required autoFocus error={fieldError("name")} />
      <Field id="password" label="Choose a password" type="password" autoComplete="new-password" required minLength={10} hint="At least 10 characters, with a letter and a number." error={fieldError("password")} />
      <FormError message={formError} />
      <button className="btn primary block" disabled={busy}>
        {busy ? "Creating your account…" : "Create account and join"}
      </button>
    </form>
  );
}
