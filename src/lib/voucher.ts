export type VoucherStatus = "active" | "inactive" | "scheduled" | "expired" | "exhausted";

export const APP_TIMEZONE = "Asia/Jakarta";

export const DENOMINATIONS = [5000, 10000, 20000, 25000, 50000, 100000, 200000];

export const PAYMENT_SOFS = [
  { id: "LINKAJA", label: "LinkAja" },
  { id: "GOPAY", label: "GoPay" },
  { id: "OVO", label: "OVO" },
  { id: "SHOPEEPAY", label: "ShopeePay" },
  { id: "DANA", label: "DANA" },
  { id: "QRIS", label: "QRIS" },
  { id: "CARD", label: "Kartu Debit / Kredit" },
  { id: "CASH", label: "Tunai" },
] as const;

export type PaymentSofId = (typeof PAYMENT_SOFS)[number]["id"];

export const PAYMENT_SOF_LABEL: Record<string, string> = Object.fromEntries(
  PAYMENT_SOFS.map((s) => [s.id, s.label]),
);

export function isPaymentSof(value: string): value is PaymentSofId {
  return PAYMENT_SOFS.some((s) => s.id === value);
}

export function formatSofList(sofs: string[]): string {
  if (sofs.length === 0) return "Semua SOF";
  return sofs.map((id) => PAYMENT_SOF_LABEL[id] ?? id).join(", ");
}

export interface Group {
  id: number;
  name: string;
  sortOrder: number;
}

export interface GroupFund extends Group {
  deposited: number;
  allocated: number;
  balance: number;
}

export interface VoucherDenom {
  value: number;
  quota: number;
}

export interface Voucher {
  id: number;
  code: string;
  groupId: number;
  groupName: string;
  value: number;
  quota: number;
  allocation: number;
  denominations: VoucherDenom[];
  paymentSofs: string[];
  disbursed: number;
  claimed: number;
  startsAt: string;
  endsAt: string;
  active: boolean;
  createdAt: string;
}

export interface Redemption {
  id: number;
  voucherId: number;
  voucherCode: string;
  groupName: string;
  customer: string;
  orderAmount: number;
  discount: number;
  finalAmount: number;
  createdAt: string;
}

export interface Deposit {
  id: number;
  groupId: number;
  groupName: string;
  depositor: string;
  amount: number;
  createdAt: string;
}

export interface VoucherCode {
  id: number;
  voucherId: number;
  code: string;
  value: number;
  recipientPhone: string | null;
  disbursedAt: string | null;
  redeemedAt: string | null;
  redemptionId: number | null;
  createdAt: string;
}

export const STATUS_LABEL: Record<VoucherStatus, string> = {
  active: "Aktif",
  inactive: "Nonaktif",
  scheduled: "Terjadwal",
  expired: "Kedaluwarsa",
  exhausted: "Habis",
};

const ymdFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: APP_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function todayStr(now = new Date()): string {
  return ymdFormatter.format(now);
}

export function statusOf(
  v: Pick<Voucher, "active" | "startsAt" | "endsAt" | "quota" | "claimed">,
  now = new Date(),
): VoucherStatus {
  if (!v.active) return "inactive";
  const today = todayStr(now);
  if (v.endsAt < today) return "expired";
  if (v.startsAt > today) return "scheduled";
  if (v.claimed >= v.quota) return "exhausted";
  return "active";
}

export function isDenomination(value: number): boolean {
  return DENOMINATIONS.includes(value);
}
