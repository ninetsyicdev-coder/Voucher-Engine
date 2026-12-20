"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { formatDateTime, formatIDR } from "@/lib/format";
import { parseRecipientText } from "@/lib/input";
import type { VoucherCode } from "@/lib/voucher";
import { CopyButton } from "./copy-button";
import { IconDownload, IconSearch, IconUpload, IconX } from "./icons";

interface Props {
  voucherId: number;
  codes: VoucherCode[];
}

interface DenomBreakdown {
  value: number;
  total: number;
  disbursed: number;
  undisbursed: number;
  redeemed: number;
  toneIndex: number;
}

type CodeFilter = "all" | "undisbursed" | "disbursed" | "redeemed";

const PAGE_SIZE = 25;

export function VoucherCodesPanel({ voucherId, codes }: Props) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<CodeFilter>("all");
  const [denomFilter, setDenomFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  const { stats, denomBreakdown, toneByDenom } = useMemo(() => {
    let redeemed = 0;
    let disbursed = 0;
    let undisbursed = 0;
    const map = new Map<
      number,
      { total: number; disbursed: number; undisbursed: number; redeemed: number }
    >();

    for (const c of codes) {
      if (c.redeemedAt) redeemed++;
      if (c.recipientPhone) disbursed++;
      if (!c.recipientPhone && !c.redeemedAt) undisbursed++;

      const entry = map.get(c.value) ?? {
        total: 0,
        disbursed: 0,
        undisbursed: 0,
        redeemed: 0,
      };
      entry.total++;
      if (c.redeemedAt) entry.redeemed++;
      if (c.recipientPhone) entry.disbursed++;
      if (!c.recipientPhone && !c.redeemedAt) entry.undisbursed++;
      map.set(c.value, entry);
    }

    const sorted = Array.from(map.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([value, d], idx) => ({
        value,
        ...d,
        toneIndex: idx % 4,
      }));

    const toneMap = new Map<number, number>();
    sorted.forEach((d) => toneMap.set(d.value, d.toneIndex));

    return {
      stats: { redeemed, disbursed, undisbursed },
      denomBreakdown: sorted,
      toneByDenom: toneMap,
    };
  }, [codes]);

  const isMultiDenom = denomBreakdown.length > 1;

  const filtered = useMemo(() => {
    const q = query.trim().toUpperCase();
    return codes.filter((c) => {
      if (denomFilter !== "all" && String(c.value) !== denomFilter) {
        return false;
      }
      if (filter === "undisbursed" && (c.recipientPhone !== null || c.redeemedAt !== null)) {
        return false;
      }
      if (filter === "disbursed" && (c.recipientPhone === null || c.redeemedAt !== null)) {
        return false;
      }
      if (filter === "redeemed" && c.redeemedAt === null) {
        return false;
      }
      if (q) {
        const matchCode = c.code.includes(q);
        const matchPhone = c.recipientPhone ? c.recipientPhone.includes(q) : false;
        if (!matchCode && !matchPhone) return false;
      }
      return true;
    });
  }, [codes, query, filter, denomFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const slice = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <section className="card" style={{ marginBottom: 18 }}>
      <div className="card-head">
        <div className="card-title-group" style={{ flexWrap: "wrap" }}>
          <h2>Kode Voucher & Disbursement</h2>
          <span className="engine-badge">{codes.length.toLocaleString("id-ID")} kode</span>
          <span className="kpi-chip accent">
            {stats.disbursed.toLocaleString("id-ID")} ter-disburse
          </span>
          <span className="kpi-chip good">
            {stats.undisbursed.toLocaleString("id-ID")} belum disburse
          </span>
          <span className="kpi-chip neutral">
            {stats.redeemed.toLocaleString("id-ID")} terpakai
          </span>
        </div>

        <div className="engine-actions">
          <button
            type="button"
            className="btn sm"
            disabled={stats.undisbursed === 0}
            onClick={() => setUploadOpen(true)}
            title={
              stats.undisbursed === 0
                ? "Semua kode voucher sudah didisburse atau terpakai"
                : "Upload daftar nomor HP penerima e-voucher"
            }
          >
            <IconUpload size={14} />
            Upload penerima
          </button>
          <a
            href={`/api/vouchers/${voucherId}/codes?format=csv`}
            className="btn ghost sm"
            download
          >
            <IconDownload size={14} />
            Export CSV
          </a>
        </div>
      </div>

      {/* Ringkasan & quick-filter per denominasi untuk Multiple Denom */}
      {isMultiDenom && (
        <div className="denom-strip">
          <button
            type="button"
            className={`denom-strip-item${denomFilter === "all" ? " active" : ""}`}
            onClick={() => {
              setDenomFilter("all");
              setPage(1);
            }}
          >
            <span>Semua denom</span>
            <strong className="num">
              {stats.disbursed}/{codes.length} disburse
            </strong>
          </button>
          {denomBreakdown.map((d) => (
            <button
              key={d.value}
              type="button"
              className={`denom-strip-item${denomFilter === String(d.value) ? " active" : ""}`}
              onClick={() => {
                setDenomFilter(String(d.value));
                setPage(1);
              }}
            >
              <span className={`denom-pill tone-${d.toneIndex}`}>
                {formatIDR(d.value)}
              </span>
              <strong className="num">
                {d.disbursed}/{d.total} disburse
              </strong>
              <span className="sub num">(sisa {d.undisbursed})</span>
            </button>
          ))}
        </div>
      )}

      {banner && (
        <div className="panel-banner">
          <span>{banner}</span>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setBanner(null)}
            aria-label="Tutup notifikasi"
          >
            <IconX size={14} />
          </button>
        </div>
      )}

      <div className="codes-toolbar">
        <div className="search">
          <IconSearch size={15} />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Cari kode unik atau nomor HP..."
          />
        </div>

        {isMultiDenom && (
          <select
            className="input"
            value={denomFilter}
            onChange={(e) => {
              setDenomFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter denominasi"
          >
            <option value="all">Semua denominasi</option>
            {denomBreakdown.map((d) => (
              <option key={d.value} value={String(d.value)}>
                {formatIDR(d.value)} ({d.disbursed}/{d.total})
              </option>
            ))}
          </select>
        )}

        <select
          className="input"
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value as CodeFilter);
            setPage(1);
          }}
          aria-label="Filter status kode"
        >
          <option value="all">Semua status</option>
          <option value="undisbursed">Belum disburse</option>
          <option value="disbursed">Sudah disburse</option>
          <option value="redeemed">Terpakai</option>
        </select>
      </div>

      {slice.length === 0 ? (
        <div className="empty">Tidak ada kode voucher yang cocok.</div>
      ) : (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Kode Unik</th>
                  <th>Denominasi</th>
                  <th>Penerima (No. HP)</th>
                  <th>Status</th>
                  <th className="right">Aksi / Waktu</th>
                </tr>
              </thead>
              <tbody>
                {slice.map((item, idx) => (
                  <tr key={item.id}>
                    <td className="sub num">{(safePage - 1) * PAGE_SIZE + idx + 1}</td>
                    <td>
                      <div className="code-cell">
                        <span className="code">{item.code}</span>
                        <CopyButton text={item.code} />
                      </div>
                    </td>
                    <td className="num" style={{ whiteSpace: "nowrap" }}>
                      <span
                        className={`denom-pill tone-${toneByDenom.get(item.value) ?? 0}`}
                      >
                        {formatIDR(item.value)}
                      </span>
                    </td>
                    <td className="num" style={{ whiteSpace: "nowrap" }}>
                      {item.recipientPhone ? (
                        <span className="phone-pill">{item.recipientPhone}</span>
                      ) : (
                        <span className="sub">Belum di-assign</span>
                      )}
                    </td>
                    <td>
                      {item.redeemedAt ? (
                        <span className="status exhausted">Terpakai</span>
                      ) : item.recipientPhone ? (
                        <span className="status scheduled">Ter-disburse</span>
                      ) : (
                        <span className="status active">Belum disburse</span>
                      )}
                    </td>
                    <td className="right sub" style={{ whiteSpace: "nowrap" }}>
                      {item.redeemedAt ? (
                        formatDateTime(item.redeemedAt)
                      ) : (
                        <Link
                          href={`/admin/redeem?code=${encodeURIComponent(item.code)}`}
                          className="btn ghost sm"
                        >
                          Test redeem
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="codes-pagination">
              <span className="sub num">
                Halaman {safePage} dari {totalPages} ({filtered.length.toLocaleString("id-ID")} kode)
              </span>
              <div className="engine-actions">
                <button
                  type="button"
                  className="btn ghost sm"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Sebelumnya
                </button>
                <button
                  type="button"
                  className="btn ghost sm"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Berikutnya
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {uploadOpen && (
        <DisburseUploadModal
          voucherId={voucherId}
          remaining={stats.undisbursed}
          denomBreakdown={denomBreakdown}
          onClose={() => setUploadOpen(false)}
          onDisbursed={(msg) => {
            setUploadOpen(false);
            setBanner(msg);
            router.refresh();
          }}
        />
      )}
    </section>
  );
}

function DisburseUploadModal({
  voucherId,
  remaining,
  denomBreakdown,
  onClose,
  onDisbursed,
}: {
  voucherId: number;
  remaining: number;
  denomBreakdown: DenomBreakdown[];
  onClose: () => void;
  onDisbursed: (message: string) => void;
}) {
  const isMultiDenom = denomBreakdown.length > 1;
  const firstAvailableDenom =
    denomBreakdown.find((d) => d.undisbursed > 0)?.value ?? denomBreakdown[0]?.value;

  const [targetDenom, setTargetDenom] = useState<string>(
    isMultiDenom ? String(firstAvailableDenom ?? "from-file") : "auto",
  );
  const [rawText, setRawText] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const parsed = useMemo(() => parseRecipientText(rawText), [rawText]);

  const selectedDenomNum =
    targetDenom !== "auto" && targetDenom !== "from-file"
      ? Number(targetDenom)
      : undefined;

  // Validate per-denomination availability
  const denomErrors = useMemo(() => {
    const counts = new Map<number, number>();
    let missingDenomCount = 0;

    for (const entry of parsed.entries) {
      const denom = entry.denomination ?? selectedDenomNum;
      if (denom === undefined) {
        if (targetDenom === "from-file") {
          missingDenomCount++;
        }
      } else {
        counts.set(denom, (counts.get(denom) ?? 0) + 1);
      }
    }

    const errors: string[] = [];
    if (missingDenomCount > 0) {
      errors.push(
        `${missingDenomCount} baris belum memiliki kolom denom (contoh: 081234567890,${denomBreakdown[0]?.value ?? 10000}).`,
      );
    }

    for (const [val, needed] of counts.entries()) {
      const info = denomBreakdown.find((d) => d.value === val);
      if (!info) {
        errors.push(`Denominasi ${formatIDR(val)} tidak ada di program ini.`);
      } else if (needed > info.undisbursed) {
        errors.push(
          `Sisa kode ${formatIDR(val)} hanya ${info.undisbursed}, dibutuhkan ${needed}.`,
        );
      }
    }
    return { errors, counts };
  }, [parsed.entries, selectedDenomNum, targetDenom, denomBreakdown]);

  const exceedsTotal = parsed.entries.length > remaining;
  const hasValidationIssue = exceedsTotal || denomErrors.errors.length > 0;

  function downloadCsvTemplate() {
    const csv = isMultiDenom
      ? [
          "\uFEFFphone,denom",
          `081234567890,${denomBreakdown[0]?.value ?? 10000}`,
          `085712345678,${denomBreakdown[1]?.value ?? 20000}`,
          `081398765432,${denomBreakdown[0]?.value ?? 10000}`,
          "",
        ].join("\r\n")
      : "\uFEFFphone\r\n081234567890\r\n085712345678\r\n081398765432\r\n";

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "template-penerima-evoucher.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  function downloadExcelTemplate() {
    const rowsXml = isMultiDenom
      ? `
      <Row><Cell><Data ss:Type="String">phone</Data></Cell><Cell><Data ss:Type="String">denom</Data></Cell></Row>
      <Row><Cell><Data ss:Type="String">081234567890</Data></Cell><Cell><Data ss:Type="Number">${denomBreakdown[0]?.value ?? 10000}</Data></Cell></Row>
      <Row><Cell><Data ss:Type="String">085712345678</Data></Cell><Cell><Data ss:Type="Number">${denomBreakdown[1]?.value ?? 20000}</Data></Cell></Row>
      <Row><Cell><Data ss:Type="String">081398765432</Data></Cell><Cell><Data ss:Type="Number">${denomBreakdown[0]?.value ?? 10000}</Data></Cell></Row>`
      : `
      <Row><Cell><Data ss:Type="String">phone</Data></Cell></Row>
      <Row><Cell><Data ss:Type="String">081234567890</Data></Cell></Row>
      <Row><Cell><Data ss:Type="String">085712345678</Data></Cell></Row>
      <Row><Cell><Data ss:Type="String">081398765432</Data></Cell></Row>`;

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Worksheet ss:Name="Penerima">
    <Table>${rowsXml}
    </Table>
  </Worksheet>
</Workbook>`;
    const blob = new Blob([xml], { type: "application/vnd.ms-excel;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "template-penerima-evoucher.xls";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const text = await file.text();

    // Parse XML/HTML-based Excel (.xls) preserving rows and columns
    if (text.includes("<Workbook") || text.includes("<table")) {
      const rowMatches = Array.from(
        text.matchAll(/<(?:Row|tr)[^>]*>([\s\S]*?)<\/(?:Row|tr)>/gi),
      );
      const parsedLines = rowMatches
        .map((rm) => {
          const cells = Array.from(
            rm[1].matchAll(/<(?:Data[^>]*|td[^>]*)>([^<]+)<\/(?:Data|td)>/gi),
          ).map((cm) => cm[1].trim());
          return cells.join(",");
        })
        .filter(Boolean);
      setRawText(parsedLines.join("\n"));
      if (isMultiDenom && parsedLines.some((l) => l.includes(","))) {
        setTargetDenom("from-file");
      }
    } else {
      setRawText(text);
      if (isMultiDenom && text.includes(",")) {
        setTargetDenom("from-file");
      }
    }
    setError(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (parsed.entries.length === 0) {
      setError("Masukkan atau upload minimal 1 nomor HP Indonesia yang valid (contoh: 081234567890).");
      return;
    }

    setPending(true);
    setError(null);
    try {
      const res = await fetch(`/api/vouchers/${voucherId}/disburse`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entries: parsed.entries,
          denomination: selectedDenomNum,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Gagal melakukan disbursement.");
        return;
      }

      const parts = [
        `Berhasil disburse ${data.assignedCount} kode e-voucher ke nomor penerima.`,
      ];
      if (data.skippedExisting > 0) {
        parts.push(`${data.skippedExisting} nomor dilewati karena sudah pernah menerima.`);
      }
      if (parsed.invalid.length > 0) {
        parts.push(`${parsed.invalid.length} baris tidak valid diabaikan.`);
      }
      onDisbursed(parts.join(" "));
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
      <div
        className="modal modal-wide"
        role="dialog"
        aria-modal="true"
        aria-label="Upload penerima e-voucher"
      >
        <div className="modal-head">
          <h2>Upload Penerima E-Voucher</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Tutup">
            <IconX size={17} />
          </button>
        </div>

        <form onSubmit={submit}>
          {isMultiDenom && (
            <div className="field" style={{ marginBottom: 14 }}>
              <label htmlFor="u-denom">Target Denominasi Disburse</label>
              <select
                id="u-denom"
                className="input"
                value={targetDenom}
                onChange={(e) => setTargetDenom(e.target.value)}
              >
                {denomBreakdown.map((d) => (
                  <option
                    key={d.value}
                    value={String(d.value)}
                    disabled={d.undisbursed === 0}
                  >
                    Khusus {formatIDR(d.value)} (sisa {d.undisbursed} belum disburse)
                  </option>
                ))}
                <option value="from-file">
                  Sesuai kolom denom di file / teks (format: nomor,denom)
                </option>
              </select>
            </div>
          )}

          <div className="field" style={{ marginBottom: 14 }}>
            <div className="template-row">
              <label htmlFor="u-file">Upload file CSV / Excel / TXT</label>
              <div className="template-actions">
                <button
                  type="button"
                  className="btn ghost sm"
                  onClick={downloadCsvTemplate}
                >
                  <IconDownload size={13} />
                  Template CSV
                </button>
                <button
                  type="button"
                  className="btn ghost sm"
                  onClick={downloadExcelTemplate}
                >
                  <IconDownload size={13} />
                  Template Excel
                </button>
              </div>
            </div>
            <label htmlFor="u-file" className="upload-drop">
              <IconUpload size={16} />
              <span>
                {fileName
                  ? `File dipilih: ${fileName}`
                  : "Pilih file .csv, .xls, atau .txt berisi daftar nomor HP"}
              </span>
              <input
                id="u-file"
                type="file"
                accept=".csv,.xls,.txt,text/csv,text/plain,application/vnd.ms-excel"
                onChange={handleFileChange}
                style={{ display: "none" }}
              />
            </label>
            <span className="sub">
              Sisa total kode belum disburse:{" "}
              <strong className="num">{remaining.toLocaleString("id-ID")} kode</strong>.
              {isMultiDenom && targetDenom === "from-file"
                ? ` Format per baris: 081234567890,${denomBreakdown[0]?.value ?? 10000} atau 081234567890,20K.`
                : " Format diterima: 0812..., 62812..., atau +62812...."}
            </span>
          </div>

          <div className="field">
            <label htmlFor="u-text">
              {isMultiDenom && targetDenom === "from-file"
                ? "Atau tempel daftar nomor HP + denom (format: nomor,denom)"
                : "Atau tempel daftar nomor HP (1 nomor per baris / koma)"}
            </label>
            <textarea
              id="u-text"
              className="textarea code"
              rows={6}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={
                isMultiDenom && targetDenom === "from-file"
                  ? `081234567890,${denomBreakdown[0]?.value ?? 10000}\n085712345678,${denomBreakdown[1]?.value ?? 20000}`
                  : "081234567890\n085712345678\n+6281398765432"
              }
            />
          </div>

          {rawText.trim() !== "" && (
            <div className="upload-summary">
              <div>
                <span>Valid (unik)</span>
                <strong
                  className="num"
                  style={{ color: hasValidationIssue ? "var(--red)" : "var(--green)" }}
                >
                  {parsed.entries.length}
                </strong>
              </div>
              <div>
                <span>Duplikat</span>
                <strong className="num">{parsed.duplicatesInUpload}</strong>
              </div>
              <div>
                <span>Tidak valid</span>
                <strong
                  className="num"
                  style={{ color: parsed.invalid.length > 0 ? "var(--amber)" : undefined }}
                >
                  {parsed.invalid.length}
                </strong>
              </div>
            </div>
          )}

          {isMultiDenom && denomErrors.counts.size > 0 && (
            <div className="denom-preview-row">
              {Array.from(denomErrors.counts.entries()).map(([val, cnt]) => (
                <span className="group-tag num" key={val}>
                  {formatIDR(val)}: {cnt} nomor
                </span>
              ))}
            </div>
          )}

          {denomErrors.errors.map((msg) => (
            <div className="form-error" key={msg}>
              {msg}
            </div>
          ))}

          {exceedsTotal && denomErrors.errors.length === 0 && (
            <div className="form-error">
              Jumlah nomor valid ({parsed.entries.length}) melebihi sisa kode yang belum
              didisburse ({remaining}).
            </div>
          )}

          {error && <div className="form-error">{error}</div>}

          <div className="form-actions">
            <button type="button" className="btn ghost" onClick={onClose}>
              Batal
            </button>
            <button
              type="submit"
              className="btn"
              disabled={pending || parsed.entries.length === 0 || hasValidationIssue}
            >
              <IconUpload size={14} />
              {pending
                ? "Memproses..."
                : `Disburse ${parsed.entries.length > 0 ? `${parsed.entries.length} nomor` : ""}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
