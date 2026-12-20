"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { formatIDR } from "@/lib/format";
import type { GroupFund } from "@/lib/voucher";
import { IconWallet, IconX } from "./icons";

interface Props {
  groups: GroupFund[];
}

export function EngineQuickActions({ groups }: Props) {
  const router = useRouter();
  const [openDeposit, setOpenDeposit] = useState(false);

  return (
    <>
      <div className="engine-actions">
        <button
          type="button"
          className="btn"
          onClick={() => setOpenDeposit(true)}
        >
          <IconWallet size={15} />
          Catat deposit
        </button>
      </div>

      {openDeposit && (
        <DepositModal
          groups={groups}
          onClose={() => setOpenDeposit(false)}
          onSaved={() => {
            setOpenDeposit(false);
            router.refresh();
          }}
        />
      )}
    </>
  );
}

function DepositModal({
  groups,
  onClose,
  onSaved,
}: {
  groups: GroupFund[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [groupId, setGroupId] = useState(groups[0]?.id ?? 0);
  const [depositor, setDepositor] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/deposits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          groupId,
          depositor,
          amount: Number(amount),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Gagal mencatat deposit.");
        return;
      }
      onSaved();
    } catch {
      setError("Koneksi ke server gagal. Coba lagi.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-label="Catat deposit partner">
        <div className="modal-head">
          <h2>Catat deposit partner</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Tutup">
            <IconX size={17} />
          </button>
        </div>

        <form onSubmit={submit}>
          <div className="form-grid">
            <div className="field full">
              <label htmlFor="d-group">Group partner</label>
              <select
                id="d-group"
                className="input"
                value={groupId}
                onChange={(e) => setGroupId(Number(e.target.value))}
              >
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} — Sisa {formatIDR(g.balance)}
                  </option>
                ))}
              </select>
            </div>

            <div className="field full">
              <label htmlFor="d-depositor">Pengirim dana</label>
              <input
                id="d-depositor"
                className="input"
                value={depositor}
                onChange={(e) => setDepositor(e.target.value)}
                placeholder="PT Energi Nusantara"
                required
                autoFocus
              />
            </div>

            <div className="field full">
              <label htmlFor="d-amount">Nominal transfer (Rp)</label>
              <input
                id="d-amount"
                className="input num"
                inputMode="numeric"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))}
                placeholder="5000000"
                required
              />
              {Number(amount) > 0 && (
                <span className="sub">Konfirmasi nominal: {formatIDR(Number(amount))}</span>
              )}
            </div>
          </div>

          {error && <div className="form-error">{error}</div>}

          <div className="form-actions">
            <button type="button" className="btn ghost" onClick={onClose}>
              Batal
            </button>
            <button type="submit" className="btn" disabled={pending}>
              {pending ? "Menyimpan..." : "Simpan deposit"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
