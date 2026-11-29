import Link from "next/link";
import { Logo } from "@/components/Logo";
import { WEBSITE_URL } from "@/lib/config";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="auth">
      <Link href={WEBSITE_URL} className="auth-brand">
        <Logo size={40} /> Geotekshap
      </Link>
      <main className="card auth-card">{children}</main>
    </div>
  );
}
