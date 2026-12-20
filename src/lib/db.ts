import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { generateUniqueCodes } from "./codegen";
import { seed } from "./seed";

declare global {
  var __voucherDb: DatabaseSync | undefined;
}

interface ColumnInfo {
  name: string;
}

function resetLegacySchema(db: DatabaseSync): void {
  const exists = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'vouchers'")
    .get();
  if (!exists) return;

  const columns = db.prepare("PRAGMA table_info(vouchers)").all() as unknown as ColumnInfo[];
  if (columns.some((c) => c.name === "group_id")) return;

  db.exec(`
    DROP TABLE IF EXISTS redemptions;
    DROP TABLE IF EXISTS vouchers;
    DROP TABLE IF EXISTS deposits;
    DROP TABLE IF EXISTS groups;
  `);
}

function openDatabase(): DatabaseSync {
  const dir = process.env.VERCEL
    ? path.join(os.tmpdir(), "voucher-engine")
    : path.join(process.cwd(), "data");
  fs.mkdirSync(dir, { recursive: true });

  const db = new DatabaseSync(path.join(dir, "voucher.db"));
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    PRAGMA foreign_keys = ON;
  `);

  resetLegacySchema(db);

  db.exec(`
    CREATE TABLE IF NOT EXISTS groups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS deposits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      group_id INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      depositor TEXT NOT NULL,
      amount INTEGER NOT NULL CHECK (amount > 0),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS vouchers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      group_id INTEGER NOT NULL REFERENCES groups(id),
      value INTEGER NOT NULL CHECK (value > 0),
      quota INTEGER NOT NULL CHECK (quota > 0),
      claimed INTEGER NOT NULL DEFAULT 0,
      starts_at TEXT NOT NULL,
      ends_at TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS redemptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      voucher_id INTEGER NOT NULL REFERENCES vouchers(id) ON DELETE CASCADE,
      customer TEXT NOT NULL,
      order_amount INTEGER NOT NULL,
      discount INTEGER NOT NULL,
      final_amount INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS voucher_codes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      voucher_id INTEGER NOT NULL REFERENCES vouchers(id) ON DELETE CASCADE,
      code TEXT NOT NULL UNIQUE,
      value INTEGER,
      recipient_phone TEXT,
      disbursed_at TEXT,
      redeemed_at TEXT,
      redemption_id INTEGER REFERENCES redemptions(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS voucher_sofs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      voucher_id INTEGER NOT NULL REFERENCES vouchers(id) ON DELETE CASCADE,
      group_id INTEGER NOT NULL REFERENCES groups(id),
      amount INTEGER NOT NULL CHECK (amount > 0)
    );

    CREATE INDEX IF NOT EXISTS idx_deposits_group
      ON deposits(group_id);
    CREATE INDEX IF NOT EXISTS idx_vouchers_group
      ON vouchers(group_id);
    CREATE INDEX IF NOT EXISTS idx_redemptions_voucher
      ON redemptions(voucher_id);
    CREATE INDEX IF NOT EXISTS idx_redemptions_created
      ON redemptions(created_at);
    CREATE INDEX IF NOT EXISTS idx_voucher_codes_voucher
      ON voucher_codes(voucher_id);
    CREATE INDEX IF NOT EXISTS idx_voucher_sofs_voucher
      ON voucher_sofs(voucher_id);
    CREATE INDEX IF NOT EXISTS idx_voucher_sofs_group
      ON voucher_sofs(group_id);
  `);

  migrateSchema(db);
  seed(db);
  backfillVoucherCodes(db);
  backfillVoucherSofs(db);
  return db;
}

function migrateSchema(db: DatabaseSync): void {
  const codeCols = new Set(
    (db.prepare("PRAGMA table_info(voucher_codes)").all() as unknown as ColumnInfo[]).map(
      (c) => c.name,
    ),
  );
  if (!codeCols.has("value")) {
    db.exec("ALTER TABLE voucher_codes ADD COLUMN value INTEGER");
  }
  if (!codeCols.has("recipient_phone")) {
    db.exec("ALTER TABLE voucher_codes ADD COLUMN recipient_phone TEXT");
  }
  if (!codeCols.has("disbursed_at")) {
    db.exec("ALTER TABLE voucher_codes ADD COLUMN disbursed_at TEXT");
  }
  db.exec(
    "CREATE INDEX IF NOT EXISTS idx_voucher_codes_phone ON voucher_codes(voucher_id, recipient_phone)",
  );

  const voucherCols = new Set(
    (db.prepare("PRAGMA table_info(vouchers)").all() as unknown as ColumnInfo[]).map(
      (c) => c.name,
    ),
  );
  if (!voucherCols.has("allocation")) {
    db.exec("ALTER TABLE vouchers ADD COLUMN allocation INTEGER");
  }
  if (!voucherCols.has("denoms_json")) {
    db.exec("ALTER TABLE vouchers ADD COLUMN denoms_json TEXT");
  }
  if (!voucherCols.has("payment_sofs_json")) {
    db.exec("ALTER TABLE vouchers ADD COLUMN payment_sofs_json TEXT");
  }

  db.exec(`
    UPDATE vouchers
    SET allocation = value * quota
    WHERE allocation IS NULL
  `);
  db.exec(`
    UPDATE voucher_codes
    SET value = (SELECT v.value FROM vouchers v WHERE v.id = voucher_codes.voucher_id)
    WHERE value IS NULL
  `);
}

function backfillVoucherSofs(db: DatabaseSync): void {
  db.exec(`
    INSERT INTO voucher_sofs (voucher_id, group_id, amount)
    SELECT v.id, v.group_id, COALESCE(v.allocation, v.value * v.quota)
    FROM vouchers v
    WHERE NOT EXISTS (
      SELECT 1 FROM voucher_sofs vs WHERE vs.voucher_id = v.id
    )
  `);
}

function backfillVoucherCodes(db: DatabaseSync): void {
  const missing = db
    .prepare(`
      SELECT v.id, v.code, v.value, v.quota, v.created_at
      FROM vouchers v
      WHERE NOT EXISTS (
        SELECT 1 FROM voucher_codes vc WHERE vc.voucher_id = v.id
      )
    `)
    .all() as unknown as {
    id: number;
    code: string;
    value: number;
    quota: number;
    created_at: string;
  }[];

  if (missing.length === 0) return;

  const insertCode = db.prepare(`
    INSERT INTO voucher_codes (voucher_id, code, value, redeemed_at, redemption_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const getRedemptions = db.prepare(`
    SELECT id, created_at
    FROM redemptions
    WHERE voucher_id = ?
    ORDER BY created_at ASC, id ASC
  `);

  db.exec("BEGIN IMMEDIATE");
  try {
    for (const v of missing) {
      const redemptions = getRedemptions.all(v.id) as unknown as {
        id: number;
        created_at: string;
      }[];
      const codes = generateUniqueCodes(v.code, Number(v.quota));
      for (let i = 0; i < codes.length; i++) {
        const r = redemptions[i];
        insertCode.run(
          v.id,
          codes[i],
          Number(v.value),
          r ? r.created_at : null,
          r ? r.id : null,
          v.created_at,
        );
      }
    }
    db.exec("COMMIT");
  } catch (error) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // transaksi sudah ditutup
    }
    throw error;
  }
}

export function getDb(): DatabaseSync {
  globalThis.__voucherDb ??= openDatabase();
  return globalThis.__voucherDb;
}
