"use client";

import { useEffect, useState } from "react";
import { formatIDR } from "@/lib/format";
import {
  DENOMINATIONS,
  PAYMENT_SOFS,
  todayStr,
  type GroupFund,
  type Voucher,
} from "@/lib/voucher";
import { IconPlus, IconSparkles, IconTrash, IconX } from "./icons";

function offsetDate(days: number): string {
  return todayStr(new Date(Date.now() + days * 24 * 60 * 60 * 1000));
}

function makeAutoProgramCode(
  groupName: string | undefined,
  denomCount: number,
  firstDenom: number,
): string {
  const groupTag = (groupName || "BBM")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "")
    .slice(0, 4);
  const denomTag =
    denomCount > 1
      ? "MULTI"
      : firstDenom >= 1000
        ? `${firstDenom / 1000}K`
        : String(firstDenom);
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `BBM-${groupTag}-${denomTag}-${suffix}`.slice(0, 24);
}

interface DenomRow {
  id: number;
  value: number;
  quota: string;
}

interface Props {
  open: boolean;
  groups: GroupFund[];
  onClose: () => void;
  onCreated: (voucher: Voucher) => void;
}

export function VoucherForm({ open, groups, onClose, onCreated }: Props) {
  if (!open) return null;
  return <VoucherFormBody groups={groups} onClose={onClose} onCreated={onCreated} />;
}

function VoucherFormBody({
  groups,
  onClose,
  onCreated,
}: Omit<Props, "open">) {
  const [groupId, setGroupId] = useState(groups[0]?.id ?? 0);
  const [denomRows, setDenomRows] = useState<DenomRow[]>([
    { id: 1, value: DENOMINATIONS[0], quota: "" },
  ]);

  const [sofMode, setSofMode] = useState<"all" | "single" | "multiple">("all");
  const [singleSof, setSingleSof] = useState<string>(PAYMENT_SOFS[1].id);
  const [multiSofs, setMultiSofs] = useState<string[]>(["GOPAY", "OVO"]);

  const [code, setCode] = useState(() =>
    makeAutoProgramCode(groups[0]?.name, 1, DENOMINATIONS[0]),
  );
  const [startsAt, setStartsAt] = useState(offsetDate(0));
  const [endsAt, setEndsAt] = useState(offsetDate(30));
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const totalQuota = denomRows.reduce((sum, r) => sum + (Number(r.quota) || 0), 0);
  const totalAllocation = denomRows.reduce(
    (sum, r) => sum + r.value * (Number(r.quota) || 0),
    0,
  );

  const selectedGroup = groups.find((g) => g.id === groupId);
  const remainingAfter = selectedGroup ? selectedGroup.balance - totalAllocation : 0;
  const exceedsBalance = Boolean(
    selectedGroup && totalAllocation > selectedGroup.balance,
  );
  const invalidMultiSof = sofMode === "multiple" && multiSofs.length < 2;

  function addDenomRow() {
    const used = new Set(denomRows.map((r) => r.value));
    const nextDenom = DENOMINATIONS.find((d) => !used.has(d)) ?? DENOMINATIONS[0];
    setDenomRows((prev) => [
      ...prev,
      { id: Date.now() + Math.random(), value: nextDenom, quota: "" },
    ]);
  }

  function updateDenomRow(id: number, patch: Partial<DenomRow>) {
    setDenomRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }

  function removeDenomRow(id: number) {
    setDenomRows((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : prev));
  }

  function toggleMultiSof(id: string) {
    setMultiSofs((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function applyDurationPreset(days: number) {
    const start = offsetDate(0);
    setStartsAt(start);
    setEndsAt(offsetDate(days));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);

    const denominations = denomRows.map((r) => ({
      value: r.value,
      quota: Number(r.quota),
    }));

    const paymentSofs =
      sofMode === "all"
        ? []
        : sofMode === "single"
          ? [singleSof]
          : multiSofs;

    try {
      const res = await fetch("/api/vouchers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          groupId,
          denominations,
          paymentSofs,
          allocation: totalAllocation,
          startsAt,
          endsAt,
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.error ?? "Gagal menyimpan voucher.");
        return;
      }
      onCreated(data.voucher as Voucher);
    } catch {
      setError("Koneksi ke server gagal. Coba lagi.");
    } finally {
      setPending(false);
    }
  }

  const canSubmit =
    !pending &&
    totalQuota > 0 &&
    totalAllocation > 0 &&
    !exceedsBalance &&
    !invalidMultiSof;

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal modal-program"
        role="dialog"
        aria-modal="true"
        aria-label="Buat Program"
      >
        <div className="modal-head modal-head-bordered">
          <div>
            <h2>Buat Program</h2>
            <p className="sub">
              Kode voucher unik otomatis digenerate sesuai kuota setiap denominasi.
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Tutup">
            <IconX size={17} />
          </button>
        </div>

        <form onSubmit={submit} className="program-form">
          {/* Section 1: Identitas & Group Partner */}
          <div className="form-section-box">
            <div className="form-section-title">1. Informasi Program</div>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="v-code">ID Program</label>
                <div className="input-with-action">
                  <input
                    id="v-code"
                    className="input code"
                    value={code}
                    onChange={(e) =>
                      setCode(
                        e.target.value
                          .toUpperCase()
                          .replace(/[^A-Z0-9-]/g, "")
                          .slice(0, 24),
                      )
                    }
                    placeholder="BBM-B2C-5K"
                    required
                    autoFocus
                  />
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() =>
                      setCode(
                        makeAutoProgramCode(
                          selectedGroup?.name,
                          denomRows.length,
                          denomRows[0]?.value ?? DENOMINATIONS[0],
                        ),
                      )
                    }
                    title="Generate ID Program unik"
                  >
                    <IconSparkles size={14} />
                    Auto
                  </button>
                </div>
              </div>

              <div className="field">
                <div className="label-with-meta">
                  <label htmlFor="v-group">Group Partner</label>
                  {selectedGroup && (
                    <span className="kpi-chip good num">
                      Sisa {formatIDR(selectedGroup.balance)}
                    </span>
                  )}
                </div>
                <select
                  id="v-group"
                  className="input"
                  value={groupId}
                  onChange={(e) => setGroupId(Number(e.target.value))}
                >
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Section 2: Denominasi & Kuota */}
          <div className="form-section-box">
            <div className="section-head-row" style={{ marginBottom: 10 }}>
              <div className="form-section-title" style={{ marginBottom: 0 }}>
                2. Denominasi & Kuota
              </div>
              <button
                type="button"
                className="btn ghost sm"
                onClick={addDenomRow}
                disabled={denomRows.length >= DENOMINATIONS.length}
              >
                <IconPlus size={13} />
                Tambah denom
              </button>
            </div>

            <div className="denom-col-headers">
              <span>Denominasi</span>
              <span>Kuota</span>
              <span className="right">Subtotal</span>
              <span />
            </div>

            <div className="multi-list">
              {denomRows.map((row) => {
                const sub = row.value * (Number(row.quota) || 0);
                return (
                  <div className="multi-row denom-row-v2" key={row.id}>
                    <select
                      className="input"
                      value={row.value}
                      onChange={(e) =>
                        updateDenomRow(row.id, { value: Number(e.target.value) })
                      }
                      aria-label="Denominasi"
                    >
                      {DENOMINATIONS.map((denom) => (
                        <option key={denom} value={denom}>
                          {formatIDR(denom)}
                        </option>
                      ))}
                    </select>

                    <input
                      className="input num"
                      inputMode="numeric"
                      value={row.quota}
                      onChange={(e) =>
                        updateDenomRow(row.id, {
                          quota: e.target.value.replace(/\D/g, ""),
                        })
                      }
                      placeholder="Contoh: 50"
                      aria-label="Kuota"
                      required
                    />

                    <div className="row-subtotal num">
                      {sub > 0 ? formatIDR(sub) : "Rp 0"}
                    </div>

                    <div className="row-del-slot">
                      {denomRows.length > 1 && (
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => removeDenomRow(row.id)}
                          aria-label="Hapus denominasi"
                          title="Hapus baris"
                        >
                          <IconTrash size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="calc-summary calc-summary-3">
              <div>
                <span>Total Kuota</span>
                <strong className="num">
                  {totalQuota.toLocaleString("id-ID")} voucher
                </strong>
              </div>
              <div>
                <span>Total Dana Alokasi</span>
                <strong className="num">{formatIDR(totalAllocation)}</strong>
              </div>
              <div>
                <span>Sisa Saldo {selectedGroup?.name ?? "Group"}</span>
                <strong
                  className="num"
                  style={{ color: exceedsBalance ? "var(--red)" : "var(--green)" }}
                >
                  {formatIDR(remainingAfter)}
                </strong>
              </div>
            </div>

            {exceedsBalance && selectedGroup && (
              <div className="form-warning" style={{ marginTop: 8 }}>
                Total dana melebihi sisa saldo {selectedGroup.name} (maksimal{" "}
                {formatIDR(selectedGroup.balance)}).
              </div>
            )}
          </div>

          {/* Section 3: Source of Fund (SOF) */}
          <div className="form-section-box">
            <div className="section-head-row" style={{ marginBottom: 10 }}>
              <div className="form-section-title" style={{ marginBottom: 0 }}>
                3. Source of Fund (SOF)
              </div>
              <div className="segmented segmented-3">
                <button
                  type="button"
                  className={sofMode === "all" ? "on" : ""}
                  onClick={() => setSofMode("all")}
                >
                  Semua SOF
                </button>
                <button
                  type="button"
                  className={sofMode === "single" ? "on" : ""}
                  onClick={() => setSofMode("single")}
                >
                  Single SOF
                </button>
                <button
                  type="button"
                  className={sofMode === "multiple" ? "on" : ""}
                  onClick={() => setSofMode("multiple")}
                >
                  Multiple SOF
                </button>
              </div>
            </div>

            {sofMode === "all" && (
              <span className="sub">
                Berlaku untuk seluruh metode pembayaran (LinkAja, GoPay, OVO, ShopeePay, DANA, QRIS, Kartu, Tunai).
              </span>
            )}

            {sofMode === "single" && (
              <div className="field">
                <select
                  id="v-sof"
                  className="input"
                  value={singleSof}
                  onChange={(e) => setSingleSof(e.target.value)}
                >
                  {PAYMENT_SOFS.map((sof) => (
                    <option key={sof.id} value={sof.id}>
                      {sof.label}
                    </option>
                  ))}
                </select>
                <span className="sub">
                  Hanya berlaku jika pembayaran memakai{" "}
                  <strong>
                    {PAYMENT_SOFS.find((s) => s.id === singleSof)?.label}
                  </strong>
                  .
                </span>
              </div>
            )}

            {sofMode === "multiple" && (
              <div>
                <div className="sof-chips">
                  {PAYMENT_SOFS.map((sof) => {
                    const active = multiSofs.includes(sof.id);
                    return (
                      <button
                        key={sof.id}
                        type="button"
                        className={`sof-chip${active ? " on" : ""}`}
                        onClick={() => toggleMultiSof(sof.id)}
                      >
                        {sof.label}
                      </button>
                    );
                  })}
                </div>
                {invalidMultiSof ? (
                  <span className="form-warning" style={{ display: "block", marginTop: 8 }}>
                    Pilih minimal 2 metode pembayaran untuk Multiple SOF.
                  </span>
                ) : (
                  <span className="sub" style={{ display: "block", marginTop: 8 }}>
                    Aktif untuk {multiSofs.length} SOF:{" "}
                    <strong>
                      {multiSofs
                        .map((id) => PAYMENT_SOFS.find((s) => s.id === id)?.label ?? id)
                        .join(", ")}
                    </strong>
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Section 4: Periode Masa Aktif */}
          <div className="form-section-box">
            <div className="section-head-row" style={{ marginBottom: 10 }}>
              <div className="form-section-title" style={{ marginBottom: 0 }}>
                4. Periode Masa Aktif
              </div>
              <div className="duration-presets">
                <button
                  type="button"
                  className="preset-pill"
                  onClick={() => applyDurationPreset(7)}
                >
                  7 hari
                </button>
                <button
                  type="button"
                  className="preset-pill"
                  onClick={() => applyDurationPreset(30)}
                >
                  30 hari
                </button>
                <button
                  type="button"
                  className="preset-pill"
                  onClick={() => applyDurationPreset(90)}
                >
                  90 hari
                </button>
              </div>
            </div>

            <div className="date-row">
              <div className="field">
                <label htmlFor="v-start">Tanggal Mulai</label>
                <input
                  id="v-start"
                  type="date"
                  className="input"
                  value={startsAt}
                  onChange={(e) => setStartsAt(e.target.value)}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="v-end">Tanggal Berakhir</label>
                <input
                  id="v-end"
                  type="date"
                  className="input"
                  value={endsAt}
                  onChange={(e) => setEndsAt(e.target.value)}
                  required
                />
              </div>
            </div>
          </div>

          {error && <div className="form-error">{error}</div>}

          <div className="modal-footer-bar">
            <div className="sub num">
              {totalQuota > 0
                ? `${totalQuota.toLocaleString("id-ID")} kode unik · ${formatIDR(totalAllocation)}`
                : "Isi kuota untuk menghitung alokasi"}
            </div>
            <div className="engine-actions">
              <button type="button" className="btn ghost" onClick={onClose}>
                Batal
              </button>
              <button type="submit" className="btn" disabled={!canSubmit}>
                {pending ? "Menyimpan..." : "Simpan Program"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
