import { generateUniqueCodes } from "./codegen";
import { getDb } from "./db";
import type { DepositInput, RecipientEntry, RedeemInput, VoucherDraft } from "./input";
import {
  APP_TIMEZONE,
  formatSofList,
  statusOf,
  todayStr,
  type Deposit,
  type GroupFund,
  type Redemption,
  type Voucher,
  type VoucherCode,
  type VoucherDenom,
} from "./voucher";
import { formatIDR } from "./format";

interface VoucherRow {
  id: number;
  code: string;
  group_id: number;
  group_name: string;
  value: number;
  quota: number;
  allocation: number | null;
  denoms_json: string | null;
  payment_sofs_json: string | null;
  disbursed: number;
  claimed: number;
  starts_at: string;
  ends_at: string;
  active: number;
  created_at: string;
}

interface RedemptionRow {
  id: number;
  voucher_id: number;
  voucher_code: string;
  group_name: string;
  customer: string;
  order_amount: number;
  discount: number;
  final_amount: number;
  created_at: string;
}

interface DepositRow {
  id: number;
  group_id: number;
  group_name: string;
  depositor: string;
  amount: number;
  created_at: string;
}

interface GroupFundRow {
  id: number;
  name: string;
  sort_order: number;
  deposited: number;
  allocated: number;
}

interface VoucherCodeRow {
  id: number;
  voucher_id: number;
  code: string;
  value: number | null;
  recipient_phone: string | null;
  disbursed_at: string | null;
  redeemed_at: string | null;
  redemption_id: number | null;
  created_at: string;
}

function mapVoucherCode(row: VoucherCodeRow): VoucherCode {
  return {
    id: Number(row.id),
    voucherId: Number(row.voucher_id),
    code: row.code,
    value: Number(row.value ?? 0),
    recipientPhone: row.recipient_phone,
    disbursedAt: row.disbursed_at,
    redeemedAt: row.redeemed_at,
    redemptionId: row.redemption_id !== null ? Number(row.redemption_id) : null,
    createdAt: row.created_at,
  };
}

function parseDenoms(row: VoucherRow): VoucherDenom[] {
  if (row.denoms_json) {
    try {
      const parsed = JSON.parse(row.denoms_json) as VoucherDenom[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((d) => ({
          value: Number(d.value),
          quota: Number(d.quota),
        }));
      }
    } catch {
      // fallback ke single denom
    }
  }
  return [{ value: Number(row.value), quota: Number(row.quota) }];
}

function parsePaymentSofs(row: VoucherRow): string[] {
  if (!row.payment_sofs_json) return [];
  try {
    const parsed = JSON.parse(row.payment_sofs_json) as string[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function mapVoucher(row: VoucherRow): Voucher {
  const value = Number(row.value);
  const quota = Number(row.quota);
  const allocation = row.allocation !== null ? Number(row.allocation) : value * quota;

  return {
    id: Number(row.id),
    code: row.code,
    groupId: Number(row.group_id),
    groupName: row.group_name,
    value,
    quota,
    allocation,
    denominations: parseDenoms(row),
    paymentSofs: parsePaymentSofs(row),
    disbursed: Number(row.disbursed ?? 0),
    claimed: Number(row.claimed),
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    active: Boolean(row.active),
    createdAt: row.created_at,
  };
}

function mapRedemption(row: RedemptionRow): Redemption {
  return {
    id: Number(row.id),
    voucherId: Number(row.voucher_id),
    voucherCode: row.voucher_code,
    groupName: row.group_name,
    customer: row.customer,
    orderAmount: Number(row.order_amount),
    discount: Number(row.discount),
    finalAmount: Number(row.final_amount),
    createdAt: row.created_at,
  };
}

function mapDeposit(row: DepositRow): Deposit {
  return {
    id: Number(row.id),
    groupId: Number(row.group_id),
    groupName: row.group_name,
    depositor: row.depositor,
    amount: Number(row.amount),
    createdAt: row.created_at,
  };
}

function mapGroupFund(row: GroupFundRow): GroupFund {
  const deposited = Number(row.deposited);
  const allocated = Number(row.allocated);
  return {
    id: Number(row.id),
    name: row.name,
    sortOrder: Number(row.sort_order),
    deposited,
    allocated,
    balance: deposited - allocated,
  };
}

const VOUCHER_SELECT = `
  SELECT v.*, g.name AS group_name,
         (SELECT COUNT(*) FROM voucher_codes vc WHERE vc.voucher_id = v.id AND vc.recipient_phone IS NOT NULL) AS disbursed
  FROM vouchers v
  JOIN groups g ON g.id = v.group_id
`;

const GROUP_FUND_SELECT = `
  SELECT g.id, g.name, g.sort_order,
         COALESCE((SELECT SUM(d.amount) FROM deposits d WHERE d.group_id = g.id), 0) AS deposited,
         COALESCE((SELECT SUM(COALESCE(v.allocation, v.value * v.quota)) FROM vouchers v WHERE v.group_id = g.id), 0) AS allocated
  FROM groups g
`;

export function listVouchers(): Voucher[] {
  const rows = getDb()
    .prepare(`${VOUCHER_SELECT} ORDER BY v.created_at DESC, v.id DESC`)
    .all() as unknown as VoucherRow[];
  return rows.map(mapVoucher);
}

export function getVoucher(id: number): Voucher | null {
  const row = getDb()
    .prepare(`${VOUCHER_SELECT} WHERE v.id = ?`)
    .get(id) as unknown as VoucherRow | undefined;
  return row ? mapVoucher(row) : null;
}

export function groupFunds(): GroupFund[] {
  const rows = getDb()
    .prepare(`${GROUP_FUND_SELECT} ORDER BY g.sort_order, g.id`)
    .all() as unknown as GroupFundRow[];
  return rows.map(mapGroupFund);
}

export function getGroupFund(groupId: number): GroupFund | null {
  const row = getDb()
    .prepare(`${GROUP_FUND_SELECT} WHERE g.id = ?`)
    .get(groupId) as unknown as GroupFundRow | undefined;
  return row ? mapGroupFund(row) : null;
}

export function recentDeposits(limit = 6): Deposit[] {
  const rows = getDb()
    .prepare(`
      SELECT d.id, d.group_id, g.name AS group_name, d.depositor, d.amount, d.created_at
      FROM deposits d
      JOIN groups g ON g.id = d.group_id
      ORDER BY d.created_at DESC, d.id DESC
      LIMIT ?
    `)
    .all(limit) as unknown as DepositRow[];
  return rows.map(mapDeposit);
}

export type CreateVoucherResult =
  | { ok: true; voucher: Voucher }
  | { ok: false; error: string; status: number };

export function createVoucher(draft: VoucherDraft): CreateVoucherResult {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE");

  try {
    const existing = db
      .prepare("SELECT id FROM vouchers WHERE code = ?")
      .get(draft.code) as { id: number } | undefined;
    if (existing) {
      db.exec("ROLLBACK");
      return { ok: false, error: "ID Program sudah dipakai.", status: 409 };
    }

    const group = getGroupFund(draft.groupId);
    if (!group) {
      db.exec("ROLLBACK");
      return { ok: false, error: "Group partner tidak ditemukan.", status: 400 };
    }
    if (draft.allocation > group.balance) {
      db.exec("ROLLBACK");
      return {
        ok: false,
        error: `Sisa dana ${group.name} hanya ${formatIDR(group.balance)}.`,
        status: 409,
      };
    }

    const createdAt = new Date().toISOString();
    const info = db
      .prepare(`
        INSERT INTO vouchers
          (code, group_id, value, quota, allocation, denoms_json, payment_sofs_json, claimed, starts_at, ends_at, active, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, 1, ?)
      `)
      .run(
        draft.code,
        draft.groupId,
        draft.value,
        draft.quota,
        draft.allocation,
        JSON.stringify(draft.denominations),
        JSON.stringify(draft.paymentSofs),
        draft.startsAt,
        draft.endsAt,
        createdAt,
      );

    const voucherId = Number(info.lastInsertRowid);

    const uniqueCodes = generateUniqueCodes(draft.code, draft.quota);
    const insertCode = db.prepare(`
      INSERT INTO voucher_codes (voucher_id, code, value, created_at)
      VALUES (?, ?, ?, ?)
    `);
    let cursor = 0;
    for (const denom of draft.denominations) {
      for (let i = 0; i < denom.quota; i++) {
        insertCode.run(voucherId, uniqueCodes[cursor++], denom.value, createdAt);
      }
    }

    db.exec("COMMIT");
    return { ok: true, voucher: getVoucher(voucherId)! };
  } catch (error) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // transaksi sudah ditutup
    }
    throw error;
  }
}

export type AddDepositResult =
  | { ok: true; deposit: Deposit }
  | { ok: false; error: string; status: number };

export function addDeposit(input: DepositInput): AddDepositResult {
  const db = getDb();
  const group = db
    .prepare("SELECT name FROM groups WHERE id = ?")
    .get(input.groupId) as { name: string } | undefined;
  if (!group) {
    return { ok: false, error: "Group partner tidak ditemukan.", status: 400 };
  }

  const createdAt = new Date().toISOString();
  const info = db
    .prepare(`
      INSERT INTO deposits (group_id, depositor, amount, created_at)
      VALUES (?, ?, ?, ?)
    `)
    .run(input.groupId, input.depositor, input.amount, createdAt);

  return {
    ok: true,
    deposit: {
      id: Number(info.lastInsertRowid),
      groupId: input.groupId,
      groupName: group.name,
      depositor: input.depositor,
      amount: input.amount,
      createdAt,
    },
  };
}

export function setVoucherActive(id: number, active: boolean): boolean {
  const info = getDb()
    .prepare("UPDATE vouchers SET active = ? WHERE id = ?")
    .run(active ? 1 : 0, id);
  return Number(info.changes) > 0;
}

export type DeleteVoucherResult =
  | { ok: true }
  | { ok: false; error: string; status: number };

export function deleteVoucher(id: number): DeleteVoucherResult {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE");
  try {
    const voucher = db
      .prepare("SELECT id, claimed FROM vouchers WHERE id = ?")
      .get(id) as { id: number; claimed: number } | undefined;

    if (!voucher) {
      db.exec("ROLLBACK");
      return { ok: false, error: "Voucher tidak ditemukan.", status: 404 };
    }

    if (Number(voucher.claimed) > 0) {
      db.exec("ROLLBACK");
      return {
        ok: false,
        error:
          "Voucher yang sudah memiliki riwayat redeem tidak dapat dihapus. Nonaktifkan voucher sebagai gantinya.",
        status: 409,
      };
    }

    db.prepare("DELETE FROM vouchers WHERE id = ?").run(id);
    db.exec("COMMIT");
    return { ok: true };
  } catch (error) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // transaksi sudah ditutup
    }
    throw error;
  }
}

export function listVoucherCodes(voucherId: number): VoucherCode[] {
  const rows = getDb()
    .prepare(`
      SELECT id, voucher_id, code, value, recipient_phone, disbursed_at, redeemed_at, redemption_id, created_at
      FROM voucher_codes
      WHERE voucher_id = ?
      ORDER BY redeemed_at IS NOT NULL ASC, recipient_phone IS NULL ASC, id ASC
    `)
    .all(voucherId) as unknown as VoucherCodeRow[];
  return rows.map(mapVoucherCode);
}

export type DisburseResult =
  | {
      ok: true;
      assignedCount: number;
      skippedExisting: number;
      remainingUndisbursed: number;
      assigned: { code: string; phone: string; denomination: number }[];
    }
  | { ok: false; error: string; status: number };

export function disburseVoucherCodes(
  voucherId: number,
  recipients: RecipientEntry[],
  defaultDenomination?: number,
): DisburseResult {
  if (recipients.length === 0) {
    return { ok: false, error: "Tidak ada nomor penerima valid untuk didisburse.", status: 400 };
  }

  const db = getDb();
  db.exec("BEGIN IMMEDIATE");

  try {
    const voucher = db
      .prepare("SELECT id, code FROM vouchers WHERE id = ?")
      .get(voucherId) as { id: number; code: string } | undefined;

    if (!voucher) {
      db.exec("ROLLBACK");
      return { ok: false, error: "Voucher tidak ditemukan.", status: 404 };
    }

    const existingRows = db
      .prepare(
        "SELECT recipient_phone FROM voucher_codes WHERE voucher_id = ? AND recipient_phone IS NOT NULL",
      )
      .all(voucherId) as unknown as { recipient_phone: string }[];

    const existingPhones = new Set(existingRows.map((r) => r.recipient_phone));
    const newEntries = recipients.filter((r) => !existingPhones.has(r.phone));
    const skippedExisting = recipients.length - newEntries.length;

    if (newEntries.length === 0) {
      db.exec("ROLLBACK");
      return {
        ok: false,
        error: "Semua nomor yang diupload sudah pernah menerima voucher dari program ini.",
        status: 409,
      };
    }

    const availableCodes = db
      .prepare(`
        SELECT id, code, value
        FROM voucher_codes
        WHERE voucher_id = ? AND recipient_phone IS NULL AND redeemed_at IS NULL
        ORDER BY id ASC
      `)
      .all(voucherId) as unknown as { id: number; code: string; value: number }[];

    // Pool available codes by denomination
    const byDenom = new Map<number, { id: number; code: string; value: number }[]>();
    for (const c of availableCodes) {
      const val = Number(c.value);
      const list = byDenom.get(val) ?? [];
      list.push(c);
      byDenom.set(val, list);
    }

    // Validate counts per denomination before mutating
    const plan: { target: { id: number; code: string; value: number }; phone: string }[] = [];
    const fallbackQueue = [...availableCodes];
    const usedIds = new Set<number>();

    for (const entry of newEntries) {
      const requestedDenom = entry.denomination ?? defaultDenomination;
      if (requestedDenom !== undefined) {
        const pool = byDenom.get(requestedDenom);
        const next = pool?.find((c) => !usedIds.has(c.id));
        if (!next) {
          const totalAvail = pool?.length ?? 0;
          const totalNeeded = newEntries.filter(
            (e) => (e.denomination ?? defaultDenomination) === requestedDenom,
          ).length;
          db.exec("ROLLBACK");
          return {
            ok: false,
            error: `Sisa kode denominasi ${formatIDR(requestedDenom)} hanya ${totalAvail}, sedangkan nomor yang diminta ${totalNeeded}.`,
            status: 409,
          };
        }
        usedIds.add(next.id);
        plan.push({ target: next, phone: entry.phone });
      } else {
        const next = fallbackQueue.find((c) => !usedIds.has(c.id));
        if (!next) {
          db.exec("ROLLBACK");
          return {
            ok: false,
            error: `Sisa kode yang belum didisburse hanya ${availableCodes.length}, sedangkan nomor baru yang akan didisburse ${newEntries.length}.`,
            status: 409,
          };
        }
        usedIds.add(next.id);
        plan.push({ target: next, phone: entry.phone });
      }
    }

    const now = new Date().toISOString();
    const assignStmt = db.prepare(
      "UPDATE voucher_codes SET recipient_phone = ?, disbursed_at = ? WHERE id = ?",
    );

    const assigned: { code: string; phone: string; denomination: number }[] = [];
    for (const item of plan) {
      assignStmt.run(item.phone, now, item.target.id);
      assigned.push({
        code: item.target.code,
        phone: item.phone,
        denomination: Number(item.target.value),
      });
    }

    db.exec("COMMIT");
    return {
      ok: true,
      assignedCount: assigned.length,
      skippedExisting,
      remainingUndisbursed: availableCodes.length - assigned.length,
      assigned,
    };
  } catch (error) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // transaksi sudah ditutup
    }
    throw error;
  }
}

export type CheckVoucherResult =
  | {
      ok: true;
      valid: boolean;
      reason: string | null;
      code: string;
      isIndividualCode: boolean;
      voucher: Voucher;
    }
  | { ok: false; error: string; status: number };

export function checkVoucherCode(rawCode: string): CheckVoucherResult {
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    return { ok: false, error: "Masukkan kode voucher.", status: 400 };
  }

  const db = getDb();
  const individual = db
    .prepare("SELECT id, voucher_id, code, value, redeemed_at FROM voucher_codes WHERE code = ?")
    .get(code) as
    | {
        id: number;
        voucher_id: number;
        code: string;
        value: number | null;
        redeemed_at: string | null;
      }
    | undefined;

  const row = individual
    ? (db
        .prepare(`${VOUCHER_SELECT} WHERE v.id = ?`)
        .get(individual.voucher_id) as unknown as VoucherRow | undefined)
    : (db
        .prepare(`${VOUCHER_SELECT} WHERE v.code = ?`)
        .get(code) as unknown as VoucherRow | undefined);

  if (!row) {
    return { ok: false, error: "Kode voucher tidak ditemukan.", status: 404 };
  }

  const baseVoucher = mapVoucher(row);
  const voucher: Voucher =
    individual && individual.value !== null
      ? { ...baseVoucher, value: Number(individual.value) }
      : baseVoucher;
  if (individual && individual.redeemed_at !== null) {
    return {
      ok: true,
      valid: false,
      reason: "Kode voucher unik ini sudah pernah digunakan.",
      code: individual.code,
      isIndividualCode: true,
      voucher,
    };
  }

  const st = statusOf(voucher);
  const reasonMap: Record<string, string | null> = {
    active: null,
    inactive: "Program voucher sedang nonaktif.",
    scheduled: "Program voucher belum memasuki masa aktif.",
    expired: "Program voucher sudah kedaluwarsa.",
    exhausted: "Kuota program voucher sudah habis.",
  };

  return {
    ok: true,
    valid: st === "active",
    reason: reasonMap[st] ?? null,
    code: individual ? individual.code : voucher.code,
    isIndividualCode: Boolean(individual),
    voucher,
  };
}

export type RedeemVoucherResult =
  | { ok: true; redemption: Redemption; voucher: Voucher; usedCode: string | null }
  | { ok: false; error: string; status: number };

export function redeemVoucher(input: RedeemInput): RedeemVoucherResult {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE");

  try {
    // Cek apakah input adalah kode voucher unik individual terlebih dahulu
    const individual = db
      .prepare("SELECT id, voucher_id, code, value, redeemed_at FROM voucher_codes WHERE code = ?")
      .get(input.code) as
      | {
          id: number;
          voucher_id: number;
          code: string;
          value: number | null;
          redeemed_at: string | null;
        }
      | undefined;

    if (individual && individual.redeemed_at !== null) {
      db.exec("ROLLBACK");
      return { ok: false, error: "Kode voucher ini sudah pernah digunakan.", status: 409 };
    }

    const row = individual
      ? (db
          .prepare(`${VOUCHER_SELECT} WHERE v.id = ?`)
          .get(individual.voucher_id) as unknown as VoucherRow | undefined)
      : (db
          .prepare(`${VOUCHER_SELECT} WHERE v.code = ?`)
          .get(input.code) as unknown as VoucherRow | undefined);

    if (!row) {
      db.exec("ROLLBACK");
      return { ok: false, error: "Kode voucher tidak ditemukan.", status: 404 };
    }

    const voucher = mapVoucher(row);
    const status = statusOf(voucher);

    if (status === "inactive") {
      db.exec("ROLLBACK");
      return { ok: false, error: "Voucher sedang nonaktif.", status: 409 };
    }
    if (status === "scheduled") {
      db.exec("ROLLBACK");
      return { ok: false, error: "Voucher belum memasuki masa aktif.", status: 409 };
    }
    if (status === "expired") {
      db.exec("ROLLBACK");
      return { ok: false, error: "Voucher sudah kedaluwarsa.", status: 409 };
    }
    if (status === "exhausted") {
      db.exec("ROLLBACK");
      return { ok: false, error: "Kuota voucher sudah habis.", status: 409 };
    }

    if (voucher.paymentSofs.length > 0) {
      if (!input.paymentSof || !voucher.paymentSofs.includes(input.paymentSof)) {
        db.exec("ROLLBACK");
        return {
          ok: false,
          error: `Voucher ini hanya berlaku untuk pembayaran via ${formatSofList(voucher.paymentSofs)}.`,
          status: 409,
        };
      }
    }

    const targetCode =
      individual ??
      (db
        .prepare(
          "SELECT id, code, value FROM voucher_codes WHERE voucher_id = ? AND redeemed_at IS NULL ORDER BY id ASC LIMIT 1",
        )
        .get(voucher.id) as { id: number; code: string; value: number | null } | undefined);

    const effectiveValue =
      targetCode && targetCode.value !== null ? Number(targetCode.value) : voucher.value;
    const discount = Math.min(effectiveValue, input.orderAmount);
    const finalAmount = input.orderAmount - discount;
    const createdAt = new Date().toISOString();

    const info = db
      .prepare(`
        INSERT INTO redemptions
          (voucher_id, customer, order_amount, discount, final_amount, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `)
      .run(voucher.id, input.customer, input.orderAmount, discount, finalAmount, createdAt);

    const redemptionId = Number(info.lastInsertRowid);
    if (targetCode) {
      db.prepare(
        "UPDATE voucher_codes SET redeemed_at = ?, redemption_id = ? WHERE id = ?",
      ).run(createdAt, redemptionId, targetCode.id);
    }

    db.prepare("UPDATE vouchers SET claimed = claimed + 1 WHERE id = ?").run(voucher.id);
    db.exec("COMMIT");

    const updatedVoucher = getVoucher(voucher.id)!;
    return {
      ok: true,
      voucher: updatedVoucher,
      usedCode: targetCode?.code ?? null,
      redemption: {
        id: redemptionId,
        voucherId: voucher.id,
        voucherCode: targetCode?.code ?? voucher.code,
        groupName: voucher.groupName,
        customer: input.customer,
        orderAmount: input.orderAmount,
        discount,
        finalAmount,
        createdAt,
      },
    };
  } catch (error) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // transaksi sudah ditutup
    }
    throw error;
  }
}

export interface Stats {
  deposited: number;
  allocated: number;
  balance: number;
  redeemed: number;
  disbursed: number;
  totalVouchers: number;
  activeVouchers: number;
  totalQuota: number;
  totalClaimed: number;
}

export function getStats(preloadedFunds?: GroupFund[], preloadedVouchers?: Voucher[]): Stats {
  const funds = preloadedFunds ?? groupFunds();
  const vouchers = preloadedVouchers ?? listVouchers();
  const totals = getDb()
    .prepare(
      "SELECT COUNT(*) AS redeemed, COALESCE(SUM(discount), 0) AS disbursed FROM redemptions",
    )
    .get() as unknown as { redeemed: number; disbursed: number };

  let activeVouchers = 0;
  let totalQuota = 0;
  let totalClaimed = 0;
  for (const v of vouchers) {
    if (statusOf(v) === "active") activeVouchers++;
    totalQuota += v.quota;
    totalClaimed += v.claimed;
  }

  return {
    deposited: funds.reduce((sum, group) => sum + group.deposited, 0),
    allocated: funds.reduce((sum, group) => sum + group.allocated, 0),
    balance: funds.reduce((sum, group) => sum + group.balance, 0),
    redeemed: Number(totals.redeemed),
    disbursed: Number(totals.disbursed),
    totalVouchers: vouchers.length,
    activeVouchers,
    totalQuota,
    totalClaimed,
  };
}

export function recentRedemptions(limit = 6): Redemption[] {
  const rows = getDb()
    .prepare(`
      SELECT r.id, r.voucher_id, v.code AS voucher_code, g.name AS group_name,
             r.customer, r.order_amount, r.discount, r.final_amount, r.created_at
      FROM redemptions r
      JOIN vouchers v ON v.id = r.voucher_id
      JOIN groups g ON g.id = v.group_id
      ORDER BY r.created_at DESC, r.id DESC
      LIMIT ?
    `)
    .all(limit) as unknown as RedemptionRow[];
  return rows.map(mapRedemption);
}

export function redemptionsByVoucher(voucherId: number): Redemption[] {
  const rows = getDb()
    .prepare(`
      SELECT r.id, r.voucher_id, v.code AS voucher_code, g.name AS group_name,
             r.customer, r.order_amount, r.discount, r.final_amount, r.created_at
      FROM redemptions r
      JOIN vouchers v ON v.id = r.voucher_id
      JOIN groups g ON g.id = v.group_id
      WHERE r.voucher_id = ?
      ORDER BY r.created_at DESC, r.id DESC
    `)
    .all(voucherId) as unknown as RedemptionRow[];
  return rows.map(mapRedemption);
}

export interface DailyCount {
  date: string;
  label: string;
  count: number;
  amount: number;
}

export function dailyRedeems(days = 7): DailyCount[] {
  const now = new Date();
  const cutoff = new Date(now.getTime() - (days + 1) * 24 * 60 * 60 * 1000).toISOString();

  const rows = getDb()
    .prepare("SELECT created_at, discount FROM redemptions WHERE created_at >= ?")
    .all(cutoff) as unknown as { created_at: string; discount: number }[];

  const buckets = new Map<string, { count: number; amount: number }>();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    buckets.set(todayStr(d), { count: 0, amount: 0 });
  }

  for (const row of rows) {
    const key = todayStr(new Date(row.created_at));
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.count += 1;
      bucket.amount += Number(row.discount);
    }
  }

  const weekday = new Intl.DateTimeFormat("id-ID", {
    timeZone: APP_TIMEZONE,
    weekday: "short",
  });
  const result: DailyCount[] = [];
  for (const [key, data] of buckets) {
    const [y, m, d] = key.split("-").map(Number);
    result.push({
      date: key,
      label: weekday.format(new Date(Date.UTC(y, m - 1, d, 12, 0, 0))),
      count: data.count,
      amount: data.amount,
    });
  }
  return result;
}
