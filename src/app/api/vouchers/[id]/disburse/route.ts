import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import {
  normalizePhone,
  parseRecipientText,
  type RecipientEntry,
} from "@/lib/input";
import { disburseVoucherCodes } from "@/lib/repo";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const voucherId = Number(id);
  if (!Number.isInteger(voucherId) || voucherId < 1) {
    return NextResponse.json({ error: "Voucher tidak ditemukan." }, { status: 404 });
  }

  const body = (await request.json().catch(() => null)) as {
    text?: unknown;
    phones?: unknown;
    entries?: unknown;
    denomination?: unknown;
  } | null;

  const defaultDenomination =
    typeof body?.denomination === "number" && Number.isSafeInteger(body.denomination) && body.denomination > 0
      ? body.denomination
      : undefined;

  let entries: RecipientEntry[] = [];
  let invalid: string[] = [];
  let duplicatesInUpload = 0;

  if (Array.isArray(body?.entries)) {
    const seen = new Set<string>();
    for (const rawItem of body.entries) {
      const item = (rawItem ?? {}) as { phone?: unknown; denomination?: unknown };
      const rawPhone = typeof item.phone === "string" ? item.phone : String(item.phone ?? "");
      const norm = normalizePhone(rawPhone);
      if (!norm) {
        if (rawPhone.trim()) invalid.push(rawPhone.trim());
        continue;
      }
      if (seen.has(norm)) {
        duplicatesInUpload++;
        continue;
      }
      seen.add(norm);
      const denom =
        typeof item.denomination === "number" &&
        Number.isSafeInteger(item.denomination) &&
        item.denomination > 0
          ? item.denomination
          : undefined;
      entries.push({ phone: norm, denomination: denom });
    }
  } else if (typeof body?.text === "string") {
    const parsed = parseRecipientText(body.text);
    entries = parsed.entries;
    invalid = parsed.invalid;
    duplicatesInUpload = parsed.duplicatesInUpload;
  } else if (Array.isArray(body?.phones)) {
    const seen = new Set<string>();
    for (const item of body.phones) {
      const raw = typeof item === "string" ? item : String(item ?? "");
      const norm = normalizePhone(raw);
      if (!norm) {
        if (raw.trim()) invalid.push(raw.trim());
        continue;
      }
      if (seen.has(norm)) {
        duplicatesInUpload++;
        continue;
      }
      seen.add(norm);
      entries.push({ phone: norm });
    }
  } else {
    return NextResponse.json(
      { error: "Kirim daftar nomor HP melalui field 'entries', 'text', atau 'phones'." },
      { status: 400 },
    );
  }

  if (entries.length === 0) {
    return NextResponse.json(
      {
        error:
          invalid.length > 0
            ? `Tidak ada nomor HP Indonesia yang valid (contoh format: 081234567890). Ditemukan ${invalid.length} baris tidak valid.`
            : "Masukkan minimal 1 nomor HP penerima.",
        invalid: invalid.slice(0, 10),
      },
      { status: 400 },
    );
  }

  const result = disburseVoucherCodes(voucherId, entries, defaultDenomination);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    ...result,
    invalidCount: invalid.length,
    duplicatesInUpload,
  });
}
