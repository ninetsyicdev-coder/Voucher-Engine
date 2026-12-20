import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getAdminPassword, safeEqual, SESSION_COOKIE, sessionToken } from "@/lib/auth";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { password?: unknown };
  const password = typeof body.password === "string" ? body.password : "";
  const expected = getAdminPassword();

  if (!safeEqual(password, expected)) {
    return NextResponse.json({ error: "Kata sandi salah." }, { status: 401 });
  }

  const store = await cookies();
  store.set(SESSION_COOKIE, sessionToken(), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
    secure: process.env.NODE_ENV === "production",
  });

  return NextResponse.json({ ok: true });
}
