import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import { checkVoucherCode } from "@/lib/repo";

export async function GET(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const code = url.searchParams.get("code") ?? "";
  const result = checkVoucherCode(code);

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(result);
}
