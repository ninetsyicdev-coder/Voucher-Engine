import { redirect } from "next/navigation";
import { IconTicket } from "@/components/icons";
import { isAuthenticated } from "@/lib/auth";
import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await isAuthenticated()) redirect("/admin");

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="brand-mark">
            <IconTicket size={17} />
          </div>
          <div className="brand-name">Voucher Engine</div>
        </div>
        <h1>Masuk</h1>
        <p>Dashboard voucher admin.</p>
        <LoginForm />
      </div>
    </div>
  );
}
