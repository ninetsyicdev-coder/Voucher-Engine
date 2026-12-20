import { isDenomination, isPaymentSof, type VoucherDenom } from "./voucher";

export interface VoucherDraft {
  code: string;
  groupId: number;
  value: number;
  quota: number;
  allocation: number;
  denominations: VoucherDenom[];
  paymentSofs: string[];
  startsAt: string;
  endsAt: string;
}

type ParseResult =
  | { ok: true; value: VoucherDraft }
  | { ok: false; error: string };

function toInt(value: unknown): number | null {
  const n =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value)
        : NaN;
  return Number.isSafeInteger(n) ? n : null;
}

function toDate(value: unknown): string | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) {
    return null;
  }
  return value;
}

export function parseVoucherDraft(body: unknown): ParseResult {
  const input = (body ?? {}) as Record<string, unknown>;

  const code = typeof input.code === "string" ? input.code.trim().toUpperCase() : "";
  if (!/^[A-Z0-9][A-Z0-9-]{2,23}$/.test(code)) {
    return { ok: false, error: "ID Program harus 3–24 karakter (huruf/angka/strip)." };
  }

  // Parse denominations (supports multiple denominations array OR legacy single value+quota)
  const denomMap = new Map<number, number>();
  if (Array.isArray(input.denominations) && input.denominations.length > 0) {
    for (const rawItem of input.denominations) {
      const item = (rawItem ?? {}) as Record<string, unknown>;
      const denomVal = toInt(item.value);
      const denomQuota = toInt(item.quota);
      if (denomVal === null || !isDenomination(denomVal)) {
        return { ok: false, error: "Terdapat denominasi voucher BBM yang tidak valid." };
      }
      if (denomQuota === null || denomQuota < 1) {
        return { ok: false, error: "Kuota setiap denominasi minimal 1." };
      }
      denomMap.set(denomVal, (denomMap.get(denomVal) ?? 0) + denomQuota);
    }
  } else {
    const value = toInt(input.value);
    if (value === null || !isDenomination(value)) {
      return { ok: false, error: "Pilih denominasi voucher BBM." };
    }
    const quota = toInt(input.quota);
    if (quota === null || quota < 1) {
      return { ok: false, error: "Kuota minimal 1." };
    }
    denomMap.set(value, quota);
  }

  const denominations: VoucherDenom[] = Array.from(denomMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([value, quota]) => ({ value, quota }));

  const totalQuota = denominations.reduce((sum, d) => sum + d.quota, 0);
  if (totalQuota < 1) {
    return { ok: false, error: "Total kuota minimal 1." };
  }
  if (totalQuota > 10_000) {
    return { ok: false, error: "Total kuota maksimal 10.000 kode per program." };
  }

  let totalAllocation = 0;
  for (const d of denominations) {
    const sub = d.value * d.quota;
    if (!Number.isSafeInteger(sub) || !Number.isSafeInteger(totalAllocation + sub)) {
      return { ok: false, error: "Nominal total dana terlalu besar." };
    }
    totalAllocation += sub;
  }

  // If caller also passed allocation explicitly (single-denom compatibility), verify match
  if (input.allocation !== undefined && input.allocation !== null && input.allocation !== "") {
    const explicitAlloc = toInt(input.allocation);
    if (explicitAlloc === null || explicitAlloc !== totalAllocation) {
      return {
        ok: false,
        error: "Nominal dana harus sama dengan total kuota dikali denominasi voucher.",
      };
    }
  }

  const groupId = toInt(input.groupId);
  if (groupId === null || groupId < 1) {
    return { ok: false, error: "Pilih group partner." };
  }

  // Parse payment SOFs ([] = Semua SOF, 1 item = Single SOF, >1 items = Multiple SOF)
  const paymentSofs: string[] = [];
  if (Array.isArray(input.paymentSofs)) {
    const seen = new Set<string>();
    for (const raw of input.paymentSofs) {
      const id = typeof raw === "string" ? raw.trim().toUpperCase() : "";
      if (!isPaymentSof(id)) {
        return { ok: false, error: `Source of Fund (SOF) '${raw}' tidak dikenal.` };
      }
      if (!seen.has(id)) {
        seen.add(id);
        paymentSofs.push(id);
      }
    }
  }

  const startsAt = toDate(input.startsAt);
  const endsAt = toDate(input.endsAt);
  if (!startsAt || !endsAt) {
    return { ok: false, error: "Tanggal masa aktif tidak valid." };
  }
  if (startsAt > endsAt) {
    return { ok: false, error: "Tanggal mulai harus sebelum tanggal berakhir." };
  }

  return {
    ok: true,
    value: {
      code,
      groupId,
      value: denominations[0].value,
      quota: totalQuota,
      allocation: totalAllocation,
      denominations,
      paymentSofs,
      startsAt,
      endsAt,
    },
  };
}

export interface DepositInput {
  groupId: number;
  depositor: string;
  amount: number;
}

type DepositParseResult =
  | { ok: true; value: DepositInput }
  | { ok: false; error: string };

export function parseDeposit(body: unknown): DepositParseResult {
  const input = (body ?? {}) as Record<string, unknown>;

  const groupId = toInt(input.groupId);
  if (groupId === null || groupId < 1) {
    return { ok: false, error: "Pilih group partner." };
  }

  const depositor = typeof input.depositor === "string" ? input.depositor.trim() : "";
  if (!depositor || depositor.length > 100) {
    return { ok: false, error: "Masukkan nama pengirim dana (maksimal 100 karakter)." };
  }

  const amount = toInt(input.amount);
  if (amount === null || amount < 1) {
    return { ok: false, error: "Nominal transfer harus bilangan bulat positif." };
  }

  return { ok: true, value: { groupId, depositor, amount } };
}

export interface RedeemInput {
  code: string;
  customer: string;
  orderAmount: number;
  paymentSof?: string;
}

type RedeemParseResult =
  | { ok: true; value: RedeemInput }
  | { ok: false; error: string };

export function parseRedeem(body: unknown): RedeemParseResult {
  const input = (body ?? {}) as Record<string, unknown>;

  const code = typeof input.code === "string" ? input.code.trim().toUpperCase() : "";
  if (!code) {
    return { ok: false, error: "Masukkan ID Program voucher." };
  }

  const customer = typeof input.customer === "string" ? input.customer.trim() : "";
  if (!customer || customer.length > 100) {
    return { ok: false, error: "Masukkan nama customer (maksimal 100 karakter)." };
  }

  const orderAmount = toInt(input.orderAmount);
  if (orderAmount === null || orderAmount < 1) {
    return { ok: false, error: "Nominal belanja harus bilangan bulat positif." };
  }

  let paymentSof: string | undefined;
  if (typeof input.paymentSof === "string" && input.paymentSof.trim() !== "") {
    const sof = input.paymentSof.trim().toUpperCase();
    if (!isPaymentSof(sof)) {
      return { ok: false, error: "Metode pembayaran (SOF) tidak valid." };
    }
    paymentSof = sof;
  }

  return { ok: true, value: { code, customer, orderAmount, paymentSof } };
}

const PHONE_HEADER_RE = /^(phone|no_?hp|nomor|msisdn|hp|telp|telepon|whatsapp|wa)$/i;

export function normalizePhone(raw: string): string | null {
  const cleaned = raw.trim().replace(/[\s\-().]/g, "");
  if (!cleaned) return null;

  let digits = cleaned.startsWith("+") ? cleaned.slice(1) : cleaned;
  if (!/^\d+$/.test(digits)) return null;

  if (digits.startsWith("62")) {
    digits = `0${digits.slice(2)}`;
  } else if (digits.startsWith("8")) {
    digits = `0${digits}`;
  }

  if (!/^08\d{8,13}$/.test(digits)) {
    return null;
  }
  return digits;
}

export interface RecipientEntry {
  phone: string;
  denomination?: number;
}

export interface ParsedRecipients {
  phones: string[];
  entries: RecipientEntry[];
  invalid: string[];
  duplicatesInUpload: number;
}

function parseDenomToken(raw: string): number | null {
  const cleaned = raw.trim().toUpperCase().replace(/^RP\.?\s*/i, "").replace(/[._\s]/g, "");
  if (!cleaned) return null;
  if (/^\d+K$/.test(cleaned)) {
    const n = Number(cleaned.slice(0, -1)) * 1000;
    return Number.isSafeInteger(n) && n > 0 ? n : null;
  }
  const n = Number(cleaned);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export function parseRecipientText(rawText: string): ParsedRecipients {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const seen = new Set<string>();
  const phones: string[] = [];
  const entries: RecipientEntry[] = [];
  const invalid: string[] = [];
  let duplicatesInUpload = 0;

  lines.forEach((line, lineIdx) => {
    const parts = line
      .split(/[,;\t]+/)
      .map((t) => t.replace(/^["']|["']$/g, "").trim())
      .filter(Boolean);

    if (parts.length === 0) return;

    // Skip header row (e.g. "phone" or "phone,denom")
    if (lineIdx === 0 && PHONE_HEADER_RE.test(parts[0])) return;

    // Case 1: 2-column row "phone,denom"
    if (parts.length === 2) {
      const maybePhone = normalizePhone(parts[0]);
      const maybeDenom = parseDenomToken(parts[1]);
      if (maybePhone && maybeDenom !== null) {
        if (seen.has(maybePhone)) {
          duplicatesInUpload++;
          return;
        }
        seen.add(maybePhone);
        phones.push(maybePhone);
        entries.push({ phone: maybePhone, denomination: maybeDenom });
        return;
      }
    }

    // Case 2: one or more phone numbers on a single line (comma/semicolon separated)
    for (const token of parts) {
      const normalized = normalizePhone(token);
      if (!normalized) {
        invalid.push(token);
        continue;
      }
      if (seen.has(normalized)) {
        duplicatesInUpload++;
        continue;
      }
      seen.add(normalized);
      phones.push(normalized);
      entries.push({ phone: normalized });
    }
  });

  return { phones, entries, invalid, duplicatesInUpload };
}
