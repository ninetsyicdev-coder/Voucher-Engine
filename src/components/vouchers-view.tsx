"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { formatIDR, formatPeriod } from "@/lib/format";
import {
  formatSofList,
  STATUS_LABEL,
  statusOf,
  type GroupFund,
  type Voucher,
} from "@/lib/voucher";
import { CopyButton } from "./copy-button";
import { IconPlus, IconPower, IconSearch, IconTrash } from "./icons";
import { VoucherForm } from "./voucher-form";

interface Props {
  vouchers: Voucher[];
  groups: GroupFund[];
}

export function VouchersView({ vouchers, groups }: Props) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("all");
  const [status, setStatus] = useState("all");
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState<number | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toUpperCase();
    return vouchers.filter((v) => {
      const matchesQuery =
        !q || v.code.includes(q) || v.groupName.toUpperCase().includes(q);
      const matchesGroup = group === "all" || String(v.groupId) === group;
      const matchesStatus = status === "all" || statusOf(v) === status;
      return matchesQuery && matchesGroup && matchesStatus;
    });
  }, [vouchers, query, group, status]);

  async function toggle(v: Voucher) {
    setBusy(v.id);
    try {
      const res = await fetch(`/api/vouchers/${v.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !v.active }),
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
      setBusy(null);
    }
  }

  async function remove(v: Voucher) {
    if (v.claimed > 0) {
      alert("Voucher yang sudah memiliki riwayat redeem tidak dapat dihapus.");
      return;
    }
    if (
      !confirm(
        `Hapus voucher ${v.code}? Dana alokasinya kembali ke group ${v.groupName}.`,
      )
    )
      return;
    setBusy(v.id);
    try {
      const res = await fetch(`/api/vouchers/${v.id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        alert(data.error ?? "Gagal menghapus voucher.");
        return;
      }
      router.refresh();
    } catch {
      alert("Koneksi ke server gagal.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <div className="toolbar">
        <div className="search">
          <IconSearch size={16} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari ID program..."
          />
        </div>
        <select
          className="input"
          value={group}
          onChange={(e) => setGroup(e.target.value)}
          aria-label="Filter group"
        >
          <option value="all">Semua group</option>
          {groups.map((g) => (
            <option key={g.id} value={String(g.id)}>
              {g.name}
            </option>
          ))}
        </select>
        <select
          className="input"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          aria-label="Filter status"
        >
          <option value="all">Semua status</option>
          <option value="active">Aktif</option>
          <option value="exhausted">Habis</option>
          <option value="expired">Kedaluwarsa</option>
        </select>
        <button type="button" className="btn spacer" onClick={() => setCreating(true)}>
          <IconPlus size={16} />
          Buat Program
        </button>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID Program</th>
                <th>Group</th>
                <th>SOF</th>
                <th>Denominasi</th>
                <th>Disburse</th>
                <th>Redeem</th>
                <th className="hide-sm">Masa aktif</th>
                <th>Status</th>
                <th className="right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((v) => {
                const st = statusOf(v);
                return (
                  <tr key={v.id}>
                    <td>
                      <div className="code-cell">
                        <Link className="code" href={`/admin/vouchers/${v.id}`}>
                          {v.code}
                        </Link>
                        <CopyButton text={v.code} />
                      </div>
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>{v.groupName}</td>
                    <td>
                      {v.paymentSofs.length > 1 ? (
                        <div className="cell-tags">
                          {v.paymentSofs.map((sof) => (
                            <span className="group-tag" key={sof}>
                              {formatSofList([sof])}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="sub" style={{ whiteSpace: "nowrap" }}>
                          {formatSofList(v.paymentSofs)}
                        </span>
                      )}
                    </td>
                    <td className="num">
                      {v.denominations.length > 1 ? (
                        <div className="cell-tags">
                          {v.denominations.map((d) => (
                            <span className="group-tag num" key={d.value}>
                              {formatIDR(d.value)}
                            </span>
                          ))}
                        </div>
                      ) : (
                        formatIDR(v.value)
                      )}
                    </td>
                    <td className="num" style={{ whiteSpace: "nowrap" }}>
                      {v.disbursed} / {v.quota}
                    </td>
                    <td className="num" style={{ whiteSpace: "nowrap" }}>
                      {v.claimed} / {v.quota}
                    </td>
                    <td className="hide-sm sub" style={{ whiteSpace: "nowrap" }}>
                      {formatPeriod(v.startsAt, v.endsAt)}
                    </td>
                    <td>
                      <span className={`status ${st}`}>{STATUS_LABEL[st]}</span>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          disabled={busy === v.id}
                          onClick={() => toggle(v)}
                          title={v.active ? "Nonaktifkan" : "Aktifkan"}
                          aria-label={v.active ? `Nonaktifkan ${v.code}` : `Aktifkan ${v.code}`}
                        >
                          <IconPower size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          disabled={busy === v.id || v.claimed > 0}
                          onClick={() => remove(v)}
                          title={
                            v.claimed > 0
                              ? "Sudah ada redeem, tidak dapat dihapus"
                              : "Hapus"
                          }
                          aria-label={`Hapus ${v.code}`}
                        >
                          <IconTrash size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div className="empty">Tidak ada voucher yang cocok.</div>
          )}
        </div>
      </div>

      <VoucherForm
        open={creating}
        groups={groups}
        onClose={() => setCreating(false)}
        onCreated={(voucher) => {
          setCreating(false);
          router.push(`/admin/vouchers/${voucher.id}?created=1`);
          router.refresh();
        }}
      />
    </>
  );
}
