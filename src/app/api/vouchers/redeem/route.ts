import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import { parseRedeem } from "@/lib/input";
import { redeemVoucher } from "@/lib/repo";

export async function POST(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = parseRedeem(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const result = redeemVoucher(parsed.value);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(
    { redemption: result.redemption, voucher: result.voucher },
    { status: 201 },
  );
}
