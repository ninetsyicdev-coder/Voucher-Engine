import type { DatabaseSync } from "node:sqlite";

interface SeedDeposit {
  depositor: string;
  amount: number;
  daysAgo: number;
}

interface SeedGroup {
  name: string;
  deposits: SeedDeposit[];
}

interface SeedVoucher {
  code: string;
  group: string;
  value: number;
  quota: number;
  startsOffset: number;
  endsOffset: number;
  createdAgo: number;
}

interface SeedRedemption {
  daysAgo: number;
  code: string;
  customer: string;
  amount: number;
}

const GROUPS: SeedGroup[] = [
  {
    name: "B2C",
    deposits: [
      { depositor: "PT Energi Nusantara", amount: 12_000_000, daysAgo: 24 },
      { depositor: "PT Energi Nusantara", amount: 8_000_000, daysAgo: 10 },
    ],
  },
  {
    name: "EVM",
    deposits: [
      { depositor: "EV Mobility Fund", amount: 9_000_000, daysAgo: 30 },
      { depositor: "EV Mobility Fund", amount: 6_000_000, daysAgo: 16 },
    ],
  },
  {
    name: "B2B",
    deposits: [
      { depositor: "PT Logistik Prima", amount: 30_000_000, daysAgo: 40 },
      { depositor: "PT Logistik Prima", amount: 20_000_000, daysAgo: 12 },
    ],
  },
  {
    name: "DAD",
    deposits: [{ depositor: "Dana Abadi Daerah", amount: 8_000_000, daysAgo: 35 }],
  },
  {
    name: "Retail Fuel Sales",
    deposits: [
      { depositor: "SPBU Retail Jaya", amount: 20_000_000, daysAgo: 45 },
      { depositor: "SPBU Retail Jaya", amount: 15_000_000, daysAgo: 9 },
    ],
  },
];

const VOUCHERS: SeedVoucher[] = [
  { code: "BBM-B2C-5K", group: "B2C", value: 5_000, quota: 400, startsOffset: -30, endsOffset: 30, createdAgo: 30 },
  { code: "BBM-B2C-50K", group: "B2C", value: 50_000, quota: 60, startsOffset: -14, endsOffset: 45, createdAgo: 14 },
  { code: "BBM-EVM-10K", group: "EVM", value: 10_000, quota: 200, startsOffset: -20, endsOffset: 40, createdAgo: 20 },
  { code: "BBM-B2B-100K", group: "B2B", value: 100_000, quota: 120, startsOffset: -25, endsOffset: 60, createdAgo: 25 },
  { code: "BBM-B2B-25K", group: "B2B", value: 25_000, quota: 100, startsOffset: -10, endsOffset: 30, createdAgo: 10 },
  { code: "BBM-DAD-50K", group: "DAD", value: 50_000, quota: 40, startsOffset: 5, endsOffset: 35, createdAgo: 3 },
  { code: "BBM-DAD-10K", group: "DAD", value: 10_000, quota: 3, startsOffset: -20, endsOffset: 10, createdAgo: 20 },
  { code: "BBM-RFS-200K", group: "Retail Fuel Sales", value: 200_000, quota: 100, startsOffset: -18, endsOffset: 50, createdAgo: 18 },
  { code: "BBM-RFS-5K", group: "Retail Fuel Sales", value: 5_000, quota: 520, startsOffset: -90, endsOffset: -12, createdAgo: 90 },
];

const REDEMPTIONS: SeedRedemption[] = [
  { daysAgo: 0, code: "BBM-B2C-5K", customer: "Rina", amount: 85_000 },
  { daysAgo: 0, code: "BBM-B2C-50K", customer: "Budi", amount: 320_000 },
  { daysAgo: 1, code: "BBM-B2C-5K", customer: "Sari", amount: 60_000 },
  { daysAgo: 1, code: "BBM-EVM-10K", customer: "Andi", amount: 120_000 },
  { daysAgo: 1, code: "BBM-B2B-100K", customer: "PT Trans Logistic", amount: 750_000 },
  { daysAgo: 2, code: "BBM-RFS-200K", customer: "Dimas", amount: 900_000 },
  { daysAgo: 2, code: "BBM-B2C-5K", customer: "Putri", amount: 55_000 },
  { daysAgo: 2, code: "BBM-B2B-25K", customer: "Fajar", amount: 150_000 },
  { daysAgo: 3, code: "BBM-B2C-50K", customer: "Nadia", amount: 260_000 },
  { daysAgo: 3, code: "BBM-EVM-10K", customer: "Yoga", amount: 95_000 },
  { daysAgo: 3, code: "BBM-RFS-200K", customer: "PT Karya Tambang", amount: 1_200_000 },
  { daysAgo: 4, code: "BBM-B2C-5K", customer: "Intan", amount: 70_000 },
  { daysAgo: 4, code: "BBM-B2B-100K", customer: "Raka", amount: 680_000 },
  { daysAgo: 4, code: "BBM-DAD-10K", customer: "Dewi", amount: 45_000 },
  { daysAgo: 5, code: "BBM-RFS-200K", customer: "Arif", amount: 850_000 },
  { daysAgo: 5, code: "BBM-B2C-5K", customer: "Tika", amount: 50_000 },
  { daysAgo: 5, code: "BBM-EVM-10K", customer: "Laras", amount: 110_000 },
  { daysAgo: 6, code: "BBM-B2C-5K", customer: "Bayu", amount: 65_000 },
  { daysAgo: 6, code: "BBM-B2B-25K", customer: "Sinta", amount: 175_000 },
  { daysAgo: 6, code: "BBM-B2B-100K", customer: "Hendra", amount: 950_000 },
  { daysAgo: 8, code: "BBM-DAD-10K", customer: "Mega", amount: 62_000 },
  { daysAgo: 9, code: "BBM-DAD-10K", customer: "Surya", amount: 58_000 },
  { daysAgo: 10, code: "BBM-B2C-5K", customer: "Wulan", amount: 48_000 },
  { daysAgo: 20, code: "BBM-RFS-5K", customer: "Joko", amount: 52_000 },
  { daysAgo: 22, code: "BBM-RFS-5K", customer: "Lina", amount: 47_000 },
  { daysAgo: 25, code: "BBM-RFS-5K", customer: "Agus", amount: 60_000 },
];

function ymd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function daysBefore(today: Date, days: number, hour = 9): Date {
  const date = new Date(today);
  date.setDate(date.getDate() - days);
  date.setHours(hour, 0, 0, 0);
  return date;
}

export function seed(db: DatabaseSync): void {
  const row = db.prepare("SELECT COUNT(*) AS total FROM groups").get() as
    | { total: number | bigint }
    | undefined;
  if (row && Number(row.total) > 0) return;

  const today = new Date();

  const insertGroup = db.prepare("INSERT INTO groups (name, sort_order) VALUES (?, ?)");
  const insertDeposit = db.prepare(`
    INSERT INTO deposits (group_id, depositor, amount, created_at)
    VALUES ((SELECT id FROM groups WHERE name = ?), ?, ?, ?)
  `);
  const insertVoucher = db.prepare(`
    INSERT INTO vouchers
      (code, group_id, value, quota, claimed, starts_at, ends_at, active, created_at)
    VALUES (?, (SELECT id FROM groups WHERE name = ?), ?, ?, 0, ?, ?, 1, ?)
  `);
  const insertRedemption = db.prepare(`
    INSERT INTO redemptions
      (voucher_id, customer, order_amount, discount, final_amount, created_at)
    VALUES ((SELECT id FROM vouchers WHERE code = ?), ?, ?, ?, ?, ?)
  `);

  db.exec("BEGIN");
  try {
    GROUPS.forEach((group, index) => {
      insertGroup.run(group.name, index);
      for (const deposit of group.deposits) {
        insertDeposit.run(
          group.name,
          deposit.depositor,
          deposit.amount,
          daysBefore(today, deposit.daysAgo).toISOString(),
        );
      }
    });

    for (const v of VOUCHERS) {
      const starts = new Date(today);
      starts.setDate(starts.getDate() + v.startsOffset);
      const ends = new Date(today);
      ends.setDate(ends.getDate() + v.endsOffset);

      insertVoucher.run(
        v.code,
        v.group,
        v.value,
        v.quota,
        ymd(starts),
        ymd(ends),
        daysBefore(today, v.createdAgo).toISOString(),
      );
    }

    REDEMPTIONS.forEach((r, index) => {
      const voucher = VOUCHERS.find((v) => v.code === r.code);
      if (!voucher) return;

      const discount = Math.min(voucher.value, r.amount);
      const createdAt = daysBefore(today, r.daysAgo, 10 + (index % 8));
      createdAt.setMinutes((index * 11) % 60, 0, 0);

      insertRedemption.run(
        r.code,
        r.customer,
        r.amount,
        discount,
        r.amount - discount,
        createdAt.toISOString(),
      );
    });

    db.exec(`
      UPDATE vouchers
      SET claimed = (
        SELECT COUNT(*) FROM redemptions WHERE redemptions.voucher_id = vouchers.id
      )
    `);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
