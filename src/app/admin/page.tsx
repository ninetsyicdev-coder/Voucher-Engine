import Link from "next/link";
import { IconActivity } from "@/components/icons";
import { formatDateTime, formatIDR } from "@/lib/format";
import {
  dailyRedeems,
  getStats,
  groupFunds,
  listVouchers,
  recentRedemptions,
} from "@/lib/repo";

export const dynamic = "force-dynamic";

export default function DashboardPage() {
  const funds = groupFunds();
  const vouchers = listVouchers();
  const stats = getStats(funds, vouchers);
  const daily = dailyRedeems(7);
  const recent = recentRedemptions(6);

  const max = Math.max(1, ...daily.map((d) => d.count));
  const weekTotal = daily.reduce((sum, d) => sum + d.count, 0);
  const weekDisbursed = daily.reduce((sum, d) => sum + d.amount, 0);
  const avgDaily = (weekTotal / Math.max(1, daily.length)).toFixed(1);

  const allocationPct =
    stats.deposited > 0
      ? Math.min(100, Math.round((stats.allocated / stats.deposited) * 100))
      : 0;
  const liquidityPct =
    stats.deposited > 0
      ? Math.max(0, Math.round((stats.balance / stats.deposited) * 100))
      : 0;

  return (
    <div className="content">
      {/* Wide Horizontal MyPertamina Engine Voucher Banner */}
      <header className="mp-banner">
        <div className="mp-banner-stripes" aria-hidden="true">
          <span className="stripe-red" />
          <span className="stripe-blue" />
          <span className="stripe-green" />
        </div>

        {/* Decorative floating voucher icons */}
        <div className="mp-banner-pattern" aria-hidden="true">
          <svg className="mp-bg-icon ic-1" viewBox="0 0 64 42" fill="none">
            <path d="M8 3H56C58.8 3 61 5.2 61 8V16C58.2 16 56 18.2 56 21C56 23.8 58.2 26 61 26V34C61 36.8 58.8 39 56 39H8C5.2 39 3 36.8 3 34V26C5.8 26 8 23.8 8 21C8 18.2 5.8 16 3 16V8C3 5.2 5.2 3 8 3Z" stroke="currentColor" strokeWidth="2.5" />
            <line x1="22" y1="9" x2="22" y2="33" stroke="currentColor" strokeWidth="2" strokeDasharray="3 3" />
            <circle cx="38" cy="16" r="2.2" fill="currentColor" />
            <circle cx="46" cy="26" r="2.2" fill="currentColor" />
            <line x1="46" y1="15" x2="38" y2="27" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          </svg>

          <svg className="mp-bg-icon ic-2" viewBox="0 0 64 42" fill="none">
            <path d="M8 3H56C58.8 3 61 5.2 61 8V16C58.2 16 56 18.2 56 21C56 23.8 58.2 26 61 26V34C61 36.8 58.8 39 56 39H8C5.2 39 3 36.8 3 34V26C5.8 26 8 23.8 8 21C8 18.2 5.8 16 3 16V8C3 5.2 5.2 3 8 3Z" stroke="currentColor" strokeWidth="2.5" />
            <line x1="42" y1="9" x2="42" y2="33" stroke="currentColor" strokeWidth="2" strokeDasharray="3 3" />
            <rect x="13" y="14" width="21" height="4" rx="2" fill="currentColor" />
            <rect x="13" y="23" width="14" height="4" rx="2" fill="currentColor" fillOpacity="0.6" />
          </svg>

          <svg className="mp-bg-icon ic-3" viewBox="0 0 64 42" fill="none">
            <path d="M8 3H56C58.8 3 61 5.2 61 8V16C58.2 16 56 18.2 56 21C56 23.8 58.2 26 61 26V34C61 36.8 58.8 39 56 39H8C5.2 39 3 36.8 3 34V26C5.8 26 8 23.8 8 21C8 18.2 5.8 16 3 16V8C3 5.2 5.2 3 8 3Z" stroke="currentColor" strokeWidth="2.5" />
            <line x1="24" y1="9" x2="24" y2="33" stroke="currentColor" strokeWidth="2" strokeDasharray="3 3" />
            <path d="M35 21L40 26L50 15" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>

          <svg className="mp-bg-icon ic-4" viewBox="0 0 64 42" fill="none">
            <path d="M8 3H56C58.8 3 61 5.2 61 8V16C58.2 16 56 18.2 56 21C56 23.8 58.2 26 61 26V34C61 36.8 58.8 39 56 39H8C5.2 39 3 36.8 3 34V26C5.8 26 8 23.8 8 21C8 18.2 5.8 16 3 16V8C3 5.2 5.2 3 8 3Z" stroke="currentColor" strokeWidth="2.5" />
            <line x1="22" y1="9" x2="22" y2="33" stroke="currentColor" strokeWidth="2" strokeDasharray="3 3" />
            <rect x="30" y="14" width="20" height="4" rx="2" fill="currentColor" />
            <rect x="30" y="23" width="13" height="4" rx="2" fill="currentColor" fillOpacity="0.6" />
          </svg>

          <svg className="mp-bg-icon ic-5" viewBox="0 0 64 42" fill="none">
            <path d="M8 3H56C58.8 3 61 5.2 61 8V16C58.2 16 56 18.2 56 21C56 23.8 58.2 26 61 26V34C61 36.8 58.8 39 56 39H8C5.2 39 3 36.8 3 34V26C5.8 26 8 23.8 8 21C8 18.2 5.8 16 3 16V8C3 5.2 5.2 3 8 3Z" stroke="currentColor" strokeWidth="2.5" />
            <line x1="22" y1="9" x2="22" y2="33" stroke="currentColor" strokeWidth="2" strokeDasharray="3 3" />
            <circle cx="38" cy="16" r="2.2" fill="currentColor" />
            <circle cx="46" cy="26" r="2.2" fill="currentColor" />
            <line x1="46" y1="15" x2="38" y2="27" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          </svg>

          <svg className="mp-bg-icon ic-6" viewBox="0 0 64 42" fill="none">
            <path d="M8 3H56C58.8 3 61 5.2 61 8V16C58.2 16 56 18.2 56 21C56 23.8 58.2 26 61 26V34C61 36.8 58.8 39 56 39H8C5.2 39 3 36.8 3 34V26C5.8 26 8 23.8 8 21C8 18.2 5.8 16 3 16V8C3 5.2 5.2 3 8 3Z" stroke="currentColor" strokeWidth="2.5" />
            <line x1="42" y1="9" x2="42" y2="33" stroke="currentColor" strokeWidth="2" strokeDasharray="3 3" />
            <rect x="13" y="14" width="20" height="4" rx="2" fill="currentColor" />
            <rect x="13" y="23" width="12" height="4" rx="2" fill="currentColor" fillOpacity="0.6" />
          </svg>

          <svg className="mp-bg-icon ic-7" viewBox="0 0 64 42" fill="none">
            <path d="M8 3H56C58.8 3 61 5.2 61 8V16C58.2 16 56 18.2 56 21C56 23.8 58.2 26 61 26V34C61 36.8 58.8 39 56 39H8C5.2 39 3 36.8 3 34V26C5.8 26 8 23.8 8 21C8 18.2 5.8 16 3 16V8C3 5.2 5.2 3 8 3Z" stroke="currentColor" strokeWidth="2.5" />
            <line x1="22" y1="9" x2="22" y2="33" stroke="currentColor" strokeWidth="2" strokeDasharray="3 3" />
            <circle cx="38" cy="16" r="2.2" fill="currentColor" />
            <circle cx="46" cy="26" r="2.2" fill="currentColor" />
            <line x1="46" y1="15" x2="38" y2="27" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          </svg>

          <svg className="mp-bg-icon ic-8" viewBox="0 0 64 42" fill="none">
            <path d="M8 3H56C58.8 3 61 5.2 61 8V16C58.2 16 56 18.2 56 21C56 23.8 58.2 26 61 26V34C61 36.8 58.8 39 56 39H8C5.2 39 3 36.8 3 34V26C5.8 26 8 23.8 8 21C8 18.2 5.8 16 3 16V8C3 5.2 5.2 3 8 3Z" stroke="currentColor" strokeWidth="2.5" />
            <line x1="24" y1="9" x2="24" y2="33" stroke="currentColor" strokeWidth="2" strokeDasharray="3 3" />
            <path d="M35 21L40 26L50 15" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>

        <div className="mp-banner-body">
          <div className="mp-banner-left">
            <div className="mp-brand-pill">
              <span className="mp-tri" aria-hidden="true">
                <i className="r" />
                <i className="g" />
                <i className="b" />
              </span>
              <span>MYPERTAMINA</span>
              <span className="sep">·</span>
              <span className="pulse-dot" />
              <span>ENGINE ACTIVE</span>
            </div>

            <h1>Engine Voucher MyPertamina</h1>
            <p>
              Platform manajemen dana partner, penerbitan e-voucher BBM multi-denom, dan
              distribusi kode unik secara real-time.
            </p>
          </div>
        </div>
      </header>

      {/* Clean 4-Card KPI Strip */}
      <section className="stat-grid mp-kpis">
        <div className="stat mp-kpi-blue">
          <div className="stat-top">
            <span className="label">Total Dana Masuk</span>
            <span className="kpi-chip neutral">{funds.length} pool</span>
          </div>
          <div className="value money">{formatIDR(stats.deposited)}</div>
          <div className="stat-foot">Akumulasi deposit seluruh partner</div>
        </div>

        <div className="stat mp-kpi-indigo">
          <div className="stat-top">
            <span className="label">Dana Teralokasi</span>
            <span className="kpi-chip accent">{allocationPct}%</span>
          </div>
          <div className="value money">{formatIDR(stats.allocated)}</div>
          <div className="progress kpi-bar">
            <div style={{ width: `${allocationPct}%` }} />
          </div>
        </div>

        <div className="stat mp-kpi-green">
          <div className="stat-top">
            <span className="label">Sisa Likuiditas</span>
            <span className="kpi-chip good">{liquidityPct}%</span>
          </div>
          <div className="value money">{formatIDR(stats.balance)}</div>
          <div className="stat-foot">Saldo siap dialokasikan ke program</div>
        </div>

        <div className="stat mp-kpi-red">
          <div className="stat-top">
            <span className="label">Total Redeem</span>
            <span className="kpi-chip neutral">{stats.activeVouchers} aktif</span>
          </div>
          <div className="value">
            {stats.redeemed}{" "}
            <span className="value-sub">/ {stats.totalQuota.toLocaleString("id-ID")}</span>
          </div>
          <div className="stat-foot">
            Nilai potongan <strong className="num">{formatIDR(stats.disbursed)}</strong>
          </div>
        </div>
      </section>

      {/* Clean Partner Liquidity Pools */}
      <section className="card funds">
        <div className="card-head">
          <div className="card-title-group">
            <h2>Saldo Pool Partner</h2>
          </div>
          <span className="hint num">
            Sisa {formatIDR(stats.balance)} dari {formatIDR(stats.deposited)}
          </span>
        </div>

        <div className="group-grid">
          {funds.map((group) => {
            const pct =
              group.deposited > 0
                ? Math.min((group.allocated / group.deposited) * 100, 100)
                : 0;
            const roundedPct = Math.round(pct);
            const tone =
              roundedPct >= 95 ? "critical" : roundedPct >= 80 ? "warn" : "normal";

            return (
              <div className="group-card engine-pool" key={group.id}>
                <div className="pool-head">
                  <div className="group-name">{group.name}</div>
                  <span className={`pool-pct ${tone}`}>{roundedPct}%</span>
                </div>

                <div className="group-balance num" style={{ marginTop: 10 }}>
                  {formatIDR(group.balance)}
                </div>
                <div className="sub" style={{ marginTop: 2 }}>
                  Sisa dana tersedia
                </div>

                <div className={`progress pool-bar ${tone}`}>
                  <div style={{ width: `${pct}%` }} />
                </div>

                <div className="pool-metrics">
                  <div>
                    <span>Terpakai</span>
                    <strong className="num">{formatIDR(group.allocated)}</strong>
                  </div>
                  <div>
                    <span>Deposit</span>
                    <strong className="num">{formatIDR(group.deposited)}</strong>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Simple & Clean 2-Column Analytics */}
      <div className="grid-main">
        <section className="card">
          <div className="card-head">
            <div className="card-title-group">
              <IconActivity size={16} className="head-icon" />
              <h2>Redeem 7 Hari Terakhir</h2>
            </div>
            <span className="hint num">{weekTotal} transaksi</span>
          </div>

          <div className="chart engine-chart">
            {daily.map((day) => (
              <div
                className="chart-col"
                key={day.date}
                title={`${day.date}: ${day.count} redeem (${formatIDR(day.amount)})`}
              >
                <div className="chart-bar-wrap">
                  <div className="chart-bar-stack">
                    <span className="chart-count">{day.count}</span>
                    <div
                      className={`chart-bar mp-bar${day.count === 0 ? " zero" : ""}`}
                      style={{
                        height:
                          day.count === 0
                            ? 4
                            : `${Math.round(14 + (day.count / max) * 74)}%`,
                      }}
                    />
                  </div>
                </div>
                <span className="chart-day">{day.label}</span>
              </div>
            ))}
          </div>

          <div className="chart-summary">
            <div>
              <span>Total 7 hari</span>
              <strong className="num">{weekTotal} redeem</strong>
            </div>
            <div>
              <span>Rata-rata / hari</span>
              <strong className="num">{avgDaily} tx</strong>
            </div>
            <div>
              <span>Potongan 7 hari</span>
              <strong className="num">{formatIDR(weekDisbursed)}</strong>
            </div>
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Redeem Terbaru</h2>
            <span className="hint">{recent.length} transaksi terakhir</span>
          </div>

          {recent.length === 0 ? (
            <div className="empty">Belum ada transaksi redeem.</div>
          ) : (
            <div className="activity">
              {recent.map((r) => (
                <div className="activity-item" key={r.id}>
                  <div className="activity-avatar">
                    {r.customer.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="activity-main">
                    <strong>{r.customer}</strong>
                    <span>
                      <Link href={`/admin/vouchers/${r.voucherId}`} className="code-pill">
                        {r.voucherCode}
                      </Link>{" "}
                      · {formatDateTime(r.createdAt)}
                    </span>
                  </div>
                  <div className="activity-right">
                    <div className="activity-discount num">−{formatIDR(r.discount)}</div>
                    <div className="activity-final num">Bayar {formatIDR(r.finalAmount)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
