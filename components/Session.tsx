"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import type { Session } from "@/lib/types";

type Ctx = { session: Session; reload: () => Promise<void>; isAdmin: boolean };
const SessionContext = createContext<Ctx | null>(null);

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession outside SessionGate");
  return ctx;
}

/** Loads the session; sends people who aren't signed in (or haven't finished setting up) to the right page. */
export function SessionGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const [session, setSession] = useState<Session | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const s = await api<Session>("/auth/session");
      if (!s.user.emailVerified) return router.replace("/verify");
      if (!s.actor) return router.replace("/workspace");
      // An organisation that requires two-step sign-in sends people without it to set it up first.
      const twoStep = await api<{ enabled: boolean; requiredByOrg: boolean }>("/account/two-step").catch(() => null);
      if (twoStep?.requiredByOrg && !twoStep.enabled && !window.location.pathname.startsWith("/account")) router.replace("/account?setup=two-step");
      setSession(s);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) router.replace(`/login?next=${encodeURIComponent(path)}`);
      else setFailed(e instanceof ApiError ? e.message : "Couldn't reach Geotekshap.");
    }
  }, [router, path]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the session once on mount
    load();
    const out = () => router.replace(`/login?next=${encodeURIComponent(window.location.pathname)}`);
    window.addEventListener("gs:signed-out", out);
    return () => window.removeEventListener("gs:signed-out", out);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (failed)
    return (
      <div className="empty" style={{ marginTop: "20vh" }}>
        <p>{failed}</p>
        <button className="btn" style={{ marginTop: 16 }} onClick={() => location.reload()}>
          Try again
        </button>
      </div>
    );
  if (!session)
    return (
      <div className="empty" style={{ marginTop: "30vh", display: "flex", justifyContent: "center" }} aria-busy="true">
        <span className="spinner" />
        <span className="sr-only">Loading</span>
      </div>
    );
  const isAdmin = !!session.actor?.roles.includes("admin");
  return <SessionContext.Provider value={{ session, reload: load, isAdmin }}>{children}</SessionContext.Provider>;
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}
