import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import { parseDeposit } from "@/lib/input";
import { addDeposit, recentDeposits } from "@/lib/repo";

export async function GET() {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ deposits: recentDeposits(20) });
}

export async function POST(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = parseDeposit(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const result = addDeposit(parsed.value);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ deposit: result.deposit }, { status: 201 });
}
