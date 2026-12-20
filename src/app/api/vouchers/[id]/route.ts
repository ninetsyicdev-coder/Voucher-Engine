import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import { deleteVoucher, setVoucherActive } from "@/lib/repo";

type Context = { params: Promise<{ id: string }> };

function parseId(raw: string): number | null {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export async function PATCH(request: Request, context: Context) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const voucherId = parseId(id);
  if (voucherId === null) {
    return NextResponse.json({ error: "Voucher tidak ditemukan." }, { status: 404 });
  }

  const body = (await request.json().catch(() => ({}))) as { active?: unknown };
  if (typeof body.active !== "boolean") {
    return NextResponse.json({ error: "Status tidak valid." }, { status: 400 });
  }

  const updated = setVoucherActive(voucherId, body.active);
  if (!updated) {
    return NextResponse.json({ error: "Voucher tidak ditemukan." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(_request: Request, context: Context) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const voucherId = parseId(id);
  if (voucherId === null) {
    return NextResponse.json({ error: "Voucher tidak ditemukan." }, { status: 404 });
  }

  const result = deleteVoucher(voucherId);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ ok: true });
}
