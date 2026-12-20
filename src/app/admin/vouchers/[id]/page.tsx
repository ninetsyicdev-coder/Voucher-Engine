import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyButton } from "@/components/copy-button";
import { IconArrowLeft } from "@/components/icons";
import { VoucherCodesPanel } from "@/components/voucher-codes-panel";
import { VoucherDetailActions } from "@/components/voucher-detail-actions";
import { formatDateTime, formatIDR, formatPeriod } from "@/lib/format";
import { getVoucher, listVoucherCodes, redemptionsByVoucher } from "@/lib/repo";
import { formatSofList, STATUS_LABEL, statusOf } from "@/lib/voucher";

export const dynamic = "force-dynamic";

export default async function VoucherDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string }>;
}) {
  const { id } = await params;
  const { created } = await searchParams;
  const voucherId = Number(id);
  if (!Number.isInteger(voucherId) || voucherId < 1) notFound();

  const voucher = getVoucher(voucherId);
  if (!voucher) notFound();

  const status = statusOf(voucher);
  const codes = listVoucherCodes(voucher.id);
  const redemptions = redemptionsByVoucher(voucher.id);
  const usage = voucher.quota > 0 ? (voucher.claimed / voucher.quota) * 100 : 0;
  const disbursedCount = codes.filter((c) => c.recipientPhone !== null).length;
  const undisbursedCount = codes.filter(
    (c) => c.recipientPhone === null && c.redeemedAt === null,
  ).length;
  const disbursePct = voucher.quota > 0 ? (disbursedCount / voucher.quota) * 100 : 0;
  const allocation = voucher.allocation;

  return (
    <div className="content">
      <Link className="back" href="/admin/vouchers">
        <IconArrowLeft size={15} />
        Voucher
      </Link>

      {created === "1" && (
        <div className="success-banner">
          <strong>Program {voucher.code} berhasil dibuat!</strong>{" "}
          {codes.length.toLocaleString("id-ID")} kode voucher unik sudah tersimpan di
          database dan siap dipakai atau diuji di bawah ini.
        </div>
      )}

      <div className="detail-head">
        <div>
          <div className="code-hero">
            {voucher.code}
            <CopyButton text={voucher.code} />
          </div>
          <div className="detail-status">
            <span className={`status ${status}`}>{STATUS_LABEL[status]}</span>
          </div>
        </div>
        <VoucherDetailActions
          voucherId={voucher.id}
          code={voucher.code}
          active={voucher.active}
          claimed={voucher.claimed}
        />
      </div>

      <div className="meta-grid meta-grid-6">
        <div className="meta-card">
          <div className="label">Group</div>
          <div className="value">{voucher.groupName}</div>
        </div>
        <div className="meta-card">
          <div className="label">
            SOF ({voucher.paymentSofs.length > 1 ? "Multiple" : voucher.paymentSofs.length === 1 ? "Single" : "Semua"})
          </div>
          <div className="value">{formatSofList(voucher.paymentSofs)}</div>
        </div>
        <div className="meta-card">
          <div className="label">
            Denominasi ({voucher.denominations.length > 1 ? "Multiple" : "Single"})
          </div>
          <div className="value num">
            {voucher.denominations.length > 1
              ? `${voucher.denominations.length} denominasi`
              : formatIDR(voucher.value)}
          </div>
          <div className="sub">
            {voucher.denominations.length > 1
              ? voucher.denominations
                  .map((d) => `${formatIDR(d.value)} × ${d.quota}`)
                  .join(", ")
              : `Dana ${formatIDR(allocation)}`}
          </div>
          {voucher.denominations.length > 1 && (
            <div className="sub">Total dana {formatIDR(allocation)}</div>
          )}
        </div>
        <div className="meta-card">
          <div className="label">Disbursement</div>
          <div className="value num">
            {disbursedCount} / {voucher.quota}
          </div>
          <div className="progress">
            <div style={{ width: `${Math.min(disbursePct, 100)}%` }} />
          </div>
          <div className="sub">
            {undisbursedCount > 0
              ? `Tersisa ${undisbursedCount.toLocaleString("id-ID")} belum disburse`
              : "Semua voucher sudah ter-disburse"}
          </div>
        </div>
        <div className="meta-card">
          <div className="label">Pemakaian (Redeem)</div>
          <div className="value num">
            {voucher.claimed} / {voucher.quota}
          </div>
          <div className="progress">
            <div style={{ width: `${Math.min(usage, 100)}%` }} />
          </div>
          <div className="sub">
            Tersisa {(voucher.quota - voucher.claimed).toLocaleString("id-ID")} belum redeem
          </div>
        </div>
        <div className="meta-card">
          <div className="label">Masa aktif</div>
          <div className="value num">{formatPeriod(voucher.startsAt, voucher.endsAt)}</div>
        </div>
      </div>

      <VoucherCodesPanel voucherId={voucher.id} codes={codes} />

      <section className="card">
        <div className="card-head">
          <h2>Riwayat redeem</h2>
          <span className="hint">{redemptions.length} redeem</span>
        </div>
        {redemptions.length === 0 ? (
          <div className="empty">Belum ada redeem untuk voucher ini.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Waktu</th>
                  <th>Customer</th>
                  <th className="right">Belanja</th>
                  <th className="right">Potongan</th>
                  <th className="right">Dibayar</th>
                </tr>
              </thead>
              <tbody>
                {redemptions.map((r) => (
                  <tr key={r.id}>
                    <td className="sub" style={{ whiteSpace: "nowrap" }}>
                      {formatDateTime(r.createdAt)}
                    </td>
                    <td>{r.customer}</td>
                    <td className="num right">{formatIDR(r.orderAmount)}</td>
                    <td className="num right">−{formatIDR(r.discount)}</td>
                    <td className="num right">{formatIDR(r.finalAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
