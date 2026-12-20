"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { IconPower, IconTrash } from "./icons";

interface Props {
  voucherId: number;
  code: string;
  active: boolean;
  claimed: number;
}

export function VoucherDetailActions({ voucherId, code, active, claimed }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function toggle() {
    setBusy(true);
    try {
      const res = await fetch(`/api/vouchers/${voucherId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !active }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        alert(data.error ?? "Gagal mengubah status.");
        return;
      }
      router.refresh();
    } catch {
      alert("Koneksi ke server gagal.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (claimed > 0) {
      alert("Voucher yang sudah pernah di-redeem tidak dapat dihapus. Nonaktifkan saja.");
      return;
    }
    if (!confirm(`Hapus voucher ${code}? Dana alokasinya kembali ke pool group.`)) {
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/vouchers/${voucherId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        alert(data.error ?? "Gagal menghapus voucher.");
        return;
      }
      router.push("/admin/vouchers");
      router.refresh();
    } catch {
      alert("Koneksi ke server gagal.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="toolbar" style={{ margin: 0 }}>
      <button type="button" className="btn ghost sm" onClick={toggle} disabled={busy}>
        <IconPower size={14} />
        {active ? "Nonaktifkan" : "Aktifkan"}
      </button>
      <button
        type="button"
        className="btn danger sm"
        onClick={remove}
        disabled={busy || claimed > 0}
        title={
          claimed > 0
            ? "Voucher dengan riwayat redeem tidak dapat dihapus"
            : "Hapus voucher"
        }
      >
        <IconTrash size={14} />
        Hapus
      </button>
    </div>
  );
}
