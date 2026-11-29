import Link from "next/link";
import { Logo } from "@/components/Logo";
import { WEBSITE_URL } from "@/lib/config";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ minHeight: "100dvh", display: "flex", flexDirection: "column", alignItems: "center", padding: "48px 16px" }}>
      <Link href={WEBSITE_URL} className="brand" style={{ display: "flex", gap: 10, alignItems: "center", color: "var(--text)", font: "600 20px var(--font-display)", marginBottom: 28 }}>
        <Logo size={36} /> Geotekshap
      </Link>
      <main className="card" style={{ width: "min(440px, 100%)", padding: 28 }}>
        {children}
      </main>
    </div>
  );
}
