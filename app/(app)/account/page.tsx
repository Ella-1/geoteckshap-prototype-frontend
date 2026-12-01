"use client";

import QRCode from "qrcode";
import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Field, FormError, useSubmit } from "@/components/Form";
import { Icon } from "@/components/Icon";
import { useSession } from "@/components/Session";
import { api, errorText, timeAgo } from "@/lib/api";

type TwoStep = { enabled: boolean; enabledAt: string | null; recoveryLeft: number; requiredByOrg: boolean };
type Device = { id: string; current: boolean; userAgent: string; ip: string; createdAt: string; lastActive: string };

function deviceName(ua: string) {
  const os = /iPhone|iPad/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : /Mac OS/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "Device";
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "browser";
  return `${browser} on ${os}`;
}

export default function AccountPage() {
  const { session } = useSession();
  return (
    <AppShell crumbs={<span>Account</span>}>
      <main className="page" style={{ maxWidth: 760 }}>
        <div>
          <h1>Account</h1>
          <p className="muted" style={{ marginTop: 6 }}>
            {session.user.name} · {session.user.email} · {session.organization?.name}
          </p>
        </div>
        <PasswordCard />
        <TwoStepCard />
        <DevicesCard />
      </main>
    </AppShell>
  );
}

function PasswordCard() {
  const { busy, run, fieldError, formError } = useSubmit();
  const [done, setDone] = useState(false);
  return (
    <form
      className="card pad stack"
      aria-labelledby="password-title"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const f = new FormData(form);
        setDone(false);
        run(async () => {
          await api("/me/password", { body: { current: f.get("current"), next: f.get("next") } });
          form.reset();
          setDone(true);
        });
      }}
    >
      <div className="row">
        <Icon name="Key" />
        <h2 id="password-title">Password</h2>
      </div>
      <p className="muted small">Got a temporary password from your admin? Replace it here with one only you know. Your other devices are signed out.</p>
      <div className="grid-2">
        <Field id="current" label="Current password" type="password" autoComplete="current-password" required error={fieldError("current")} />
        <Field id="next" label="New password" type="password" autoComplete="new-password" required minLength={10} hint="At least 10 characters, with a letter and a number." error={fieldError("password")} />
      </div>
      <FormError message={formError} />
      {done && (
        <div className="banner ok" role="status">
          <Icon name="TickCircle" /> Password changed.
        </div>
      )}
      <button className="btn primary" style={{ alignSelf: "flex-start" }} disabled={busy}>
        {busy ? "Saving…" : "Change password"}
      </button>
    </form>
  );
}

function TwoStepCard() {
  const [status, setStatus] = useState<TwoStep | null>(null);
  const [setup, setSetup] = useState<{ secret: string; uri: string; qr: string } | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [turningOff, setTurningOff] = useState(false);
  const { busy, run, fieldError, formError } = useSubmit();

  const load = useCallback(() => api<TwoStep>("/account/two-step").then(setStatus).catch(() => {}), []);
  useEffect(() => {
    load();
  }, [load]);

  return (
    <section className="card pad stack" aria-labelledby="two-step-title">
      <div className="spread">
        <div className="row">
          <Icon name="ShieldTick" />
          <h2 id="two-step-title">Two-step sign-in</h2>
        </div>
        {status && <span className={status.enabled ? "chip ok" : "chip"}>{status.enabled ? "On" : "Off"}</span>}
      </div>
      {status?.requiredByOrg && !status.enabled && <div className="banner warn">Your organisation requires two-step sign-in. Turn it on now.</div>}

      {codes && (
        <div className="banner ok stack" style={{ gap: 10 }}>
          <b>Two-step sign-in is on. Save these recovery codes.</b>
          <span className="small">Each works once if you lose your phone. They won’t be shown again.</span>
          <div className="codes mono">
            {codes.map((c) => (
              <span key={c}>{c}</span>
            ))}
          </div>
          <button className="btn small" onClick={() => navigator.clipboard?.writeText(codes.join("\n"))}>
            <Icon name="Copy" size={16} /> Copy them
          </button>
        </div>
      )}

      {status && !status.enabled && !setup && (
        <>
          <p className="muted">Each time you sign in on a new device, you’ll also enter a code from an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password…).</p>
          <button
            className="btn primary"
            style={{ alignSelf: "flex-start" }}
            disabled={busy}
            onClick={() =>
              run(async () => {
                const s = await api<{ secret: string; uri: string }>("/account/two-step/start", { method: "POST" });
                setSetup({ ...s, qr: await QRCode.toDataURL(s.uri, { margin: 1, width: 220 }) });
              })
            }
          >
            Turn on two-step sign-in
          </button>
        </>
      )}

      {setup && (
        <form
          className="two-step-setup"
          onSubmit={(e) => {
            e.preventDefault();
            const code = String(new FormData(e.currentTarget).get("code") ?? "");
            run(async () => {
              const r = await api<{ recoveryCodes: string[] }>("/account/two-step/confirm", { body: { code } });
              setCodes(r.recoveryCodes);
              setSetup(null);
              await load();
            });
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- generated QR code */}
          <img src={setup.qr} alt="QR code to scan with your authenticator app" width={220} height={220} style={{ borderRadius: 10, background: "#fff" }} />
          <div className="stack" style={{ flex: 1, minWidth: 220 }}>
            <p>1. Scan this with your authenticator app.</p>
            <p className="muted small">
              Can’t scan? Type this key: <span className="mono" style={{ wordBreak: "break-all" }}>{setup.secret}</span>
              {" · "}
              <a href={setup.uri}>open in the app</a>
            </p>
            <p>2. Enter the 6-digit code it shows.</p>
            <Field id="code" label="Code" inputMode="numeric" autoComplete="one-time-code" required maxLength={7} error={fieldError("code")} />
            <FormError message={formError} />
            <div className="row">
              <button className="btn primary" disabled={busy}>
                {busy ? "Checking…" : "Turn it on"}
              </button>
              <button type="button" className="btn ghost" onClick={() => setSetup(null)}>
                Cancel
              </button>
            </div>
          </div>
        </form>
      )}

      {status?.enabled && !codes && (
        <>
          <p className="muted">
            On since {status.enabledAt ? new Date(status.enabledAt).toLocaleDateString("en-GB") : "–"} · {status.recoveryLeft} recovery codes left.
          </p>
          {!status.requiredByOrg &&
            (turningOff ? (
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  const code = String(new FormData(e.currentTarget).get("code") ?? "");
                  run(async () => {
                    await api("/account/two-step/disable", { body: { code } });
                    setTurningOff(false);
                    await load();
                  });
                }}
              >
                <Field id="code" label="A code from your app, or a recovery code" required error={fieldError("code")} />
                <FormError message={formError} />
                <div className="row">
                  <button className="btn danger" disabled={busy}>
                    Turn it off
                  </button>
                  <button type="button" className="btn ghost" onClick={() => setTurningOff(false)}>
                    Keep it on
                  </button>
                </div>
              </form>
            ) : (
              <button className="btn" style={{ alignSelf: "flex-start" }} onClick={() => setTurningOff(true)}>
                Turn off
              </button>
            ))}
        </>
      )}
      {!status?.enabled && !setup && formError && <FormError message={formError} />}
    </section>
  );
}

function DevicesCard() {
  const [devices, setDevices] = useState<Device[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => api<Device[]>("/account/devices").then(setDevices).catch((e) => setError(errorText(e))), []);
  useEffect(() => {
    load();
  }, [load]);

  async function signOut(id?: string) {
    try {
      await api("/account/devices/sign-out", { body: id ? { id } : {} });
      await load();
    } catch (e) {
      setError(errorText(e));
    }
  }

  const others = devices?.filter((d) => !d.current).length ?? 0;
  return (
    <section className="card" aria-labelledby="devices-title">
      <div className="spread" style={{ padding: "18px 20px" }}>
        <div className="row">
          <Icon name="Monitor" />
          <h2 id="devices-title">Signed-in devices</h2>
        </div>
        {others > 0 && (
          <button className="btn small" onClick={() => signOut()}>
            Sign out all others
          </button>
        )}
      </div>
      {error && <div className="banner bad" style={{ margin: "0 20px 16px" }}>{error}</div>}
      {devices?.map((d) => (
        <div key={d.id} className="doc-row" style={{ cursor: "default" }}>
          <span className="project-icon">
            <Icon name={/iPhone|Android/.test(d.userAgent) ? "Mobile" : "Monitor"} />
          </span>
          <span>
            <b style={{ fontWeight: 500 }}>{deviceName(d.userAgent)}</b>
            <span className="muted small" style={{ display: "block" }}>
              {d.current ? "This device" : `Last active ${timeAgo(d.lastActive)}`} · {d.ip || "unknown address"}
            </span>
          </span>
          {d.current ? (
            <span className="chip ok">This device</span>
          ) : (
            <button className="btn small" onClick={() => signOut(d.id)}>
              Sign out
            </button>
          )}
        </div>
      ))}
    </section>
  );
}
