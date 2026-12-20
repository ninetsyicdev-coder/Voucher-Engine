"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { formatDateTime, formatIDR, formatPeriod } from "@/lib/format";
import {
  formatSofList,
  PAYMENT_SOFS,
  type Redemption,
  type Voucher,
} from "@/lib/voucher";
import { IconCheck, IconSearch, IconZap } from "./icons";

interface CheckResponse {
  valid: boolean;
  reason: string | null;
  code: string;
  isIndividualCode: boolean;
  voucher: Voucher;
}

export function RedeemTerminal({ initialCode = "" }: { initialCode?: string }) {
  const router = useRouter();
  const [code, setCode] = useState(initialCode.toUpperCase());
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [checked, setChecked] = useState<CheckResponse | null>(null);

  const [customer, setCustomer] = useState("");
  const [orderAmount, setOrderAmount] = useState("100000");
  const [paymentSof, setPaymentSof] = useState<string>(PAYMENT_SOFS[1].id);
  const [redeeming, setRedeeming] = useState(false);
  const [redeemError, setRedeemError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{
    redemption: Redemption;
    voucher: Voucher;
  } | null>(null);

  async function runCheck(targetCode: string) {
    const trimmed = targetCode.trim().toUpperCase();
    if (!trimmed) return;

    setChecking(true);
    setCheckError(null);
    setRedeemError(null);
    setReceipt(null);

    try {
      const res = await fetch(
        `/api/vouchers/check?code=${encodeURIComponent(trimmed)}`,
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setChecked(null);
        setCheckError(data.error ?? "Kode voucher tidak ditemukan.");
        return;
      }
      setChecked(data as CheckResponse);
    } catch {
      setChecked(null);
      setCheckError("Koneksi ke server gagal.");
    } finally {
      setChecking(false);
    }
  }

  useEffect(() => {
    if (initialCode) {
      void runCheck(initialCode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCode]);

  async function onCheckSubmit(e: React.FormEvent) {
    e.preventDefault();
    await runCheck(code);
  }

  async function onRedeemSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!checked || !checked.valid) return;

    setRedeeming(true);
    setRedeemError(null);
    try {
      const res = await fetch("/api/vouchers/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: checked.code,
          customer,
          orderAmount: Number(orderAmount),
          paymentSof,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setRedeemError(data.error ?? "Gagal memproses redeem.");
        return;
      }
      setReceipt({
        redemption: data.redemption as Redemption,
        voucher: data.voucher as Voucher,
      });
      setChecked(null);
      setCustomer("");
      router.refresh();
    } catch {
      setRedeemError("Koneksi ke server gagal.");
    } finally {
      setRedeeming(false);
    }
  }

  const orderNum = Number(orderAmount) || 0;
  const previewDiscount = checked ? Math.min(checked.voucher.value, orderNum) : 0;
  const previewFinal = Math.max(0, orderNum - previewDiscount);

  return (
    <div className="redeem-layout">
      <section className="card card-pad">
        <h2 style={{ fontSize: 15, marginBottom: 4 }}>1. Cek Kode Voucher</h2>
        <p className="sub" style={{ marginBottom: 14 }}>
          Tempel kode voucher unik (misal <code>BBM-B2C-5K-7K9P2M</code>) untuk memvalidasi sebelum digunakan.
        </p>

        <form onSubmit={onCheckSubmit} className="input-with-action">
          <input
            className="input code"
            value={code}
            onChange={(e) =>
              setCode(
                e.target.value
                  .toUpperCase()
                  .replace(/[^A-Z0-9-]/g, "")
                  .slice(0, 36),
              )
            }
            placeholder="Tempel kode voucher unik..."
            required
            autoFocus
          />
          <button type="submit" className="btn" disabled={checking}>
            <IconSearch size={15} />
            {checking ? "Mengecek..." : "Cek kode"}
          </button>
        </form>

        {checkError && <div className="form-error">{checkError}</div>}

        {checked && (
          <div className={`check-result ${checked.valid ? "valid" : "invalid"}`}>
            <div className="check-head">
              <div>
                <div className="code" style={{ fontSize: 15 }}>
                  {checked.code}
                </div>
                <div className="sub">
                  Program{" "}
                  <Link
                    href={`/admin/vouchers/${checked.voucher.id}`}
                    className="link-more"
                  >
                    {checked.voucher.code}
                  </Link>{" "}
                  · {checked.voucher.groupName}
                </div>
              </div>
              <span className={`kpi-chip ${checked.valid ? "good" : "neutral"}`}>
                {checked.valid ? "VALID · SIAP DIPAKAI" : "TIDAK VALID"}
              </span>
            </div>

            {checked.reason && (
              <div className="form-error" style={{ marginTop: 12 }}>
                {checked.reason}
              </div>
            )}

            <div className="check-meta">
              <div>
                <span>Denominasi</span>
                <strong className="num">{formatIDR(checked.voucher.value)}</strong>
              </div>
              <div>
                <span>Sisa Kuota Program</span>
                <strong className="num">
                  {checked.voucher.quota - checked.voucher.claimed} /{" "}
                  {checked.voucher.quota}
                </strong>
              </div>
              <div>
                <span>Masa Aktif</span>
                <strong>
                  {formatPeriod(checked.voucher.startsAt, checked.voucher.endsAt)}
                </strong>
              </div>
              <div>
                <span>SOF Berlaku</span>
                <strong>{formatSofList(checked.voucher.paymentSofs)}</strong>
              </div>
            </div>

            {checked.valid && (
              <form onSubmit={onRedeemSubmit} className="redeem-exec">
                <h3 style={{ fontSize: 14, marginBottom: 12 }}>
                  2. Eksekusi Transaksi BBM
                </h3>
                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="t-customer">Nama Customer / Armada</label>
                    <input
                      id="t-customer"
                      className="input"
                      value={customer}
                      onChange={(e) => setCustomer(e.target.value)}
                      placeholder="Contoh: Budi / Armada B 1234 XY"
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="t-order">Nominal Transaksi BBM (Rp)</label>
                    <input
                      id="t-order"
                      className="input num"
                      inputMode="numeric"
                      value={orderAmount}
                      onChange={(e) =>
                        setOrderAmount(e.target.value.replace(/\D/g, ""))
                      }
                      required
                    />
                  </div>
                  <div className="field full">
                    <label htmlFor="t-sof">Metode Pembayaran (SOF)</label>
                    <select
                      id="t-sof"
                      className="input"
                      value={paymentSof}
                      onChange={(e) => setPaymentSof(e.target.value)}
                    >
                      {PAYMENT_SOFS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {orderNum > 0 && (
                  <div className="redeem-preview" style={{ marginTop: 14 }}>
                    <div>
                      <span>Potongan Voucher</span>
                      <strong className="num" style={{ color: "var(--green)" }}>
                        −{formatIDR(previewDiscount)}
                      </strong>
                    </div>
                    <div>
                      <span>Total Bayar Customer</span>
                      <strong className="num">{formatIDR(previewFinal)}</strong>
                    </div>
                  </div>
                )}

                {redeemError && <div className="form-error">{redeemError}</div>}

                <div className="form-actions">
                  <button type="submit" className="btn" disabled={redeeming}>
                    <IconZap size={15} />
                    {redeeming ? "Memproses..." : "Gunakan Voucher"}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </section>

      {receipt && (
        <section className="card card-pad receipt-card">
          <div className="receipt-badge">
            <IconCheck size={15} />
            REDEEM BERHASIL
          </div>
          <h2 style={{ fontSize: 17, marginTop: 10 }}>Bukti Transaksi Voucher</h2>
          <p className="sub" style={{ marginTop: 2 }}>
            {formatDateTime(receipt.redemption.createdAt)} ·{" "}
            {receipt.redemption.groupName}
          </p>

          <div className="receipt-rows">
            <div>
              <span>Kode Voucher</span>
              <strong className="code">{receipt.redemption.voucherCode}</strong>
            </div>
            <div>
              <span>Customer</span>
              <strong>{receipt.redemption.customer}</strong>
            </div>
            <div>
              <span>Belanja BBM</span>
              <strong className="num">
                {formatIDR(receipt.redemption.orderAmount)}
              </strong>
            </div>
            <div>
              <span>Potongan Voucher</span>
              <strong className="num" style={{ color: "var(--green)" }}>
                −{formatIDR(receipt.redemption.discount)}
              </strong>
            </div>
            <div className="receipt-total">
              <span>Dibayar Customer</span>
              <strong className="num">
                {formatIDR(receipt.redemption.finalAmount)}
              </strong>
            </div>
          </div>

          <div className="form-actions" style={{ justifyContent: "space-between" }}>
            <Link
              href={`/admin/vouchers/${receipt.voucher.id}`}
              className="btn ghost sm"
            >
              Lihat detail program →
            </Link>
            <button
              type="button"
              className="btn sm"
              onClick={() => {
                setCode(receipt.redemption.voucherCode);
                void runCheck(receipt.redemption.voucherCode);
              }}
            >
              Test pakai kode yang sama lagi
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
