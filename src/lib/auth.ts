import crypto from "node:crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "ve_session";

let warnedDefaultPassword = false;

export function getAdminPassword(): string {
  const configured = process.env.ADMIN_PASSWORD;
  if (configured && configured.length > 0) return configured;

  if (process.env.NODE_ENV === "production" && !warnedDefaultPassword) {
    warnedDefaultPassword = true;
    console.warn(
      "[voucher-engine] ADMIN_PASSWORD is not set in production. Falling back to default password.",
    );
  }
  return "admin123";
}

export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

export function sessionToken(): string {
  const secret = process.env.SESSION_SECRET || getAdminPassword();
  return crypto
    .createHmac("sha256", secret)
    .update(`voucher-engine:session:${getAdminPassword()}`)
    .digest("hex");
}

export async function isAuthenticated(): Promise<boolean> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return false;
  return safeEqual(token, sessionToken());
}
