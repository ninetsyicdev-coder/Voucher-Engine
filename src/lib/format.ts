import { APP_TIMEZONE } from "./voucher";

export function formatIDR(n: number): string {
  return `Rp ${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(n)}`;
}

export function formatDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(y, m - 1, d));
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: APP_TIMEZONE,
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function formatPeriod(start: string, end: string): string {
  const [sy, sm, sd] = start.split("-").map(Number);
  const [ey, em, ed] = end.split("-").map(Number);
  if (sy === ey && sm === em) {
    const month = new Intl.DateTimeFormat("id-ID", { month: "short" }).format(
      new Date(sy, sm - 1, 1),
    );
    return `${sd}–${ed} ${month} ${ey}`;
  }
  if (sy === ey) {
    const short = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" });
    return `${short.format(new Date(sy, sm - 1, sd))} – ${short.format(
      new Date(ey, em - 1, ed),
    )} ${ey}`;
  }
  return `${formatDate(start)} – ${formatDate(end)}`;
}
