"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { ADMIN_URL } from "@/lib/config";
import { Icon, type IconName } from "./Icon";
import { Logo } from "./Logo";
import { Notifications } from "./Notifications";
import { initials, useSession } from "./Session";
import { SoilNamer } from "./SoilNamer";

const NAV: { href: string; label: string; icon: IconName; match: (p: string) => boolean }[] = [
  { href: "/", label: "Projects", icon: "Home2", match: (p) => p === "/" || (p.startsWith("/projects") && !p.endsWith("/snap")) },
  { href: "/snap", label: "Snap", icon: "Camera", match: (p) => p === "/snap" || p.endsWith("/snap") },
  { href: "/projects/new", label: "New project", icon: "Add", match: (p) => p === "/projects/new" },
  { href: "/account", label: "Account", icon: "Profile", match: (p) => p.startsWith("/account") },
];

export function AppShell({ crumbs, children }: { crumbs?: React.ReactNode; children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { session, isAdmin } = useSession();

  async function signOut() {
    await api("/auth/logout", { method: "POST" }).catch(() => {});
    router.replace("/login");
  }

  return (
    <div className="shell">
      <nav className="nav" aria-label="Main">
        <Link href="/" className="brand">
          <Logo size={32} /> Geotekshap
        </Link>
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className="item" aria-current={n.match(path) ? "page" : undefined}>
            <Icon name={n.icon} /> {n.label}
          </Link>
        ))}
        {isAdmin && (
          <>
            <span className="label">Organisation</span>
            <a className="item" href={ADMIN_URL}>
              <Icon name="Setting2" /> Admin console
            </a>
          </>
        )}
        <div className="me">
          <span className="avatar">{initials(session.user.name)}</span>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontWeight: 500, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{session.user.name}</div>
            <div className="subtle small" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {session.organization?.name}
            </div>
          </div>
          <button className="icon-btn" aria-label="Sign out" title="Sign out" onClick={signOut}>
            <Icon name="Logout" size={18} />
          </button>
        </div>
      </nav>
      <div className="main">
        <header className="top">
          <Link href="/" className="phone-brand" aria-label="Geotekshap home">
            <Logo size={30} />
          </Link>
          <div className="crumbs">{crumbs}</div>
          <Notifications />
        </header>
        {children}
      </div>
      <nav className="tabs" aria-label="Main">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} aria-current={n.match(path) ? "page" : undefined}>
            <Icon name={n.icon} size={22} />
            {n.label === "New project" ? "New" : n.label}
          </Link>
        ))}
      </nav>
      <SoilNamer />
    </div>
  );
}
