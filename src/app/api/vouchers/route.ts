import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import { parseVoucherDraft } from "@/lib/input";
import { createVoucher, listVouchers } from "@/lib/repo";

export async function GET() {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ vouchers: listVouchers() });
}

export async function POST(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = parseVoucherDraft(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const result = createVoucher(parsed.value);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ voucher: result.voucher }, { status: 201 });
}
