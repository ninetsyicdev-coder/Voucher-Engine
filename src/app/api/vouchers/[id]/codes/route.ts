import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import { getVoucher, listVoucherCodes } from "@/lib/repo";

type Context = { params: Promise<{ id: string }> };

function csvCell(value: string | number): string {
  const s = String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET(request: Request, context: Context) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const voucherId = Number(id);
  if (!Number.isInteger(voucherId) || voucherId < 1) {
    return NextResponse.json({ error: "Voucher tidak ditemukan." }, { status: 404 });
  }

  const voucher = getVoucher(voucherId);
  if (!voucher) {
    return NextResponse.json({ error: "Voucher tidak ditemukan." }, { status: 404 });
  }

  const codes = listVoucherCodes(voucherId);
  const url = new URL(request.url);

  if (url.searchParams.get("format") === "csv") {
    const lines = [
      "code,recipient_phone,program,group,denomination,status,disbursed_at,redeemed_at",
      ...codes.map((c) =>
        [
          csvCell(c.code),
          csvCell(c.recipientPhone ?? ""),
          csvCell(voucher.code),
          csvCell(voucher.groupName),
          c.value || voucher.value,
          c.redeemedAt ? "redeemed" : c.recipientPhone ? "disbursed" : "unassigned",
          csvCell(c.disbursedAt ?? ""),
          csvCell(c.redeemedAt ?? ""),
        ].join(","),
      ),
    ];

    return new NextResponse(lines.join("\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="vouchers-${voucher.code}.csv"`,
      },
    });
  }

  const redeemed = codes.filter((c) => c.redeemedAt !== null).length;
  const disbursed = codes.filter((c) => c.recipientPhone !== null).length;
  return NextResponse.json({
    voucher: voucher.code,
    total: codes.length,
    disbursed,
    undisbursed: codes.length - disbursed,
    available: codes.length - redeemed,
    redeemed,
    codes,
  });
}
