# Voucher Engine

Dashboard admin untuk mengelola **dana partner** dan menerbitkannya menjadi
**voucher BBM**. Dibangun dengan Next.js 16 (App Router), TypeScript, dan
SQLite bawaan Node (`node:sqlite`) — tanpa database eksternal, tanpa layanan
berbayar.

## Fitur

- Login admin dengan session cookie HttpOnly.
- Dashboard: dana masuk, dana terpakai, sisa dana, total redeem, saldo tiap
  group partner (B2C, EVM, B2B, DAD, Retail Fuel Sales), grafik redeem 7 hari
  terakhir, dan aktivitas redeem terbaru.
- Daftar voucher: pencarian ID program, filter group, filter status
  (aktif/habis/kedaluwarsa), salin ID, aktif/nonaktif, hapus.
- Buat voucher: pilih group, isi ID program, pilih denominasi BBM
  (Rp 5.000–Rp 200.000), masukkan nominal dana dan kuota, dengan keterangan
  sisa saldo group, lalu tentukan periode masa aktif.
- Detail voucher: group, denominasi + dana teralokasi, progress pemakaian,
  riwayat redeem.

## Alur

```mermaid
flowchart LR
  subgraph Partner
    P1[Transfer dana] --> P2[Admin catat deposit per group]
  end

  subgraph Admin
    A[Login] --> B[Dashboard dana group]
    B --> C[Daftar voucher BBM]
    C --> D[Buat program voucher]
    D --> E[Alokasi nominal dana + kuota]
    C --> F[Aktif / nonaktif]
    C --> G[Detail & riwayat redeem]
    C --> H[Hapus voucher]
  end

  P2 --> DB[(SQLite)]
  D --> DB
  E --> DB
  B --> DB
```

### Dana partner

Setiap group punya saldo yang dihitung dari data, bukan disimpan manual:

```
sisa dana = total deposit − Σ(denominasi × kuota) semua voucher group
```

- Saat membuat voucher, admin mengisi `denominasi × kuota = nominal dana`.
  Form menampilkan sisa saldo group sebagai batas maksimal.
- Nominal dana tidak boleh melebihi sisa dana group. Pengecekan dilakukan di
  dalam transaksi `BEGIN IMMEDIATE` agar dua admin tidak bisa menghabiskan dana
  yang sama bersamaan.
- Menghapus voucher mengembalikan dana alokasinya ke group.

### Denominasi voucher BBM

`Rp 5.000`, `Rp 10.000`, `Rp 20.000`, `Rp 25.000`, `Rp 50.000`,
`Rp 100.000`, `Rp 200.000`.

### Status voucher

Status dihitung otomatis dari data, bukan disimpan manual:

| Status      | Syarat                                             |
| ----------- | -------------------------------------------------- |
| Aktif       | Flag aktif, dalam periode, dan kuota masih tersedia |
| Nonaktif    | Flag aktif dimatikan admin                         |
| Terjadwal   | Tanggal mulai belum tiba                           |
| Kedaluwarsa | Tanggal berakhir sudah lewat                       |
| Habis       | Jumlah redeem sudah mencapai kuota                 |

Filter daftar voucher hanya menampilkan pilihan **Aktif**, **Habis**, dan
**Kedaluwarsa**; status lain tetap terlihat saat memilih "Semua status".

## Arsitektur & infra

```mermaid
flowchart TB
  U[Browser admin] -->|HTTP| N[Next.js App Router]
  N -->|Server Components| P[Halaman admin]
  N -->|Route Handlers /api/*| A[API validasi + auth]
  A --> DB[(SQLite<br/>data/voucher.db)]
  P --> DB
  V[Docker volume /app/data] --- DB
```

- **Frontend**: React 19 + CSS custom (tanpa framework UI), responsif sampai
  lebar 390px.
- **Backend**: Route Handlers Next.js, validasi di server untuk semua mutasi.
- **Database**: satu file SQLite dalam mode WAL, otomatis dibuat dan diisi data
  demo saat pertama kali dijalankan. Database lama dengan skema diskon otomatis
  di-reset saat pertama kali dibuka.
- **Auth**: cookie HttpOnly berisi token turunan `ADMIN_PASSWORD`. Endpoint
  `/api/vouchers/*`, `/api/groups`, dan `/api/deposits` wajib login.

## Menjalankan lokal

Prasyarat: **Node.js 24+** (karena memakai modul `node:sqlite` bawaan).

```bash
npm install
npm run dev
```

Buka admin di http://localhost:3000/login.

Kata sandi admin default: `admin123`. Ganti lewat file `.env`:

```bash
ADMIN_PASSWORD=kata-sandi-baru
```

Data demo: 5 group partner dengan total deposit Rp 128.000.000, 9 program
voucher BBM (aktif, terjadwal, habis, kedaluwarsa), dan 26 redeem. Hapus folder
`data/` untuk mengulang dari awal.

## API

| Method | Path                  | Auth  | Fungsi                                              |
| ------ | --------------------- | ----- | --------------------------------------------------- |
| POST   | `/api/auth/login`     | –     | Login, set cookie session                           |
| POST   | `/api/auth/logout`    | –     | Hapus cookie session                                |
| GET    | `/api/groups`         | Admin | Saldo semua group partner                           |
| POST   | `/api/deposits`       | Admin | Catat dana masuk (`groupId`, `depositor`, `amount`) |
| GET    | `/api/vouchers`       | Admin | Daftar voucher                                      |
| POST   | `/api/vouchers`       | Admin | Buat voucher BBM                                    |
| PATCH  | `/api/vouchers/:id`   | Admin | Aktifkan / nonaktifkan (`{ active: bool }`)         |
| DELETE | `/api/vouchers/:id`   | Admin | Hapus voucher + riwayat redeem, dana kembali        |

Payload `POST /api/vouchers`:

```json
{
  "code": "BBM-B2C-5K",
  "groupId": 1,
  "value": 5000,
  "quota": 400,
  "allocation": 2000000,
  "startsAt": "2026-12-07",
  "endsAt": "2027-01-06"
}
```

`value` harus salah satu denominasi dan `allocation` harus sama dengan
`value × quota`.

## Struktur folder

```
src/
  app/
    admin/            # layout ber-auth, dashboard, voucher, detail
    api/              # route handlers (vouchers, groups, deposits, auth)
    login/            # halaman login admin
    globals.css       # design system & seluruh styling
  components/         # sidebar, tabel, form, ikon
  lib/
    auth.ts           # session cookie
    db.ts             # koneksi + schema SQLite
    seed.ts           # data demo group, deposit, voucher, redeem
    repo.ts           # query, saldo group, pembuatan voucher
    voucher.ts        # tipe & aturan domain (denominasi, status)
    input.ts          # validasi input voucher & deposit
    format.ts         # format Rupiah & tanggal
data/voucher.db       # dibuat otomatis, tidak di-commit
```

## Deploy dengan Docker

```bash
docker compose up --build -d
```

- Aplikasi berjalan di port `3000`.
- Database disimpan di volume `voucher-data` (`/app/data`), sehingga data tetap
  ada saat container dibuat ulang.
- Ganti kata sandi lewat environment:

```bash
ADMIN_PASSWORD=rahasia docker compose up --build -d
```

Untuk server produksi, taruh reverse proxy (Caddy/Nginx) di depan aplikasi
untuk HTTPS.

## Catatan produksi

Ini adalah demo engine yang lengkap secara alur, bukan sistem multi-admin yang
sudah dikeraskan. Sebelum dipakai untuk bisnis nyata:

- Ganti auth kata sandi tunggal dengan tabel user + hash password
  (Argon2/bcrypt) dan role.
- Tambahkan halaman/approval untuk mencatat deposit, dan rekonsiliasi transfer
  bank sebelum dana dianggap masuk.
- Tambahkan rate limit pada login dan endpoint mutasi.
- Aktifkan HTTPS dan `secure` cookie (sudah otomatis aktif saat
  `NODE_ENV=production`).
- Backup file SQLite secara berkala (salin `data/voucher.db` setelah
  `PRAGMA wal_checkpoint`).
- Kalau butuh banyak instance server, pindahkan database ke PostgreSQL/MySQL;
  SQLite hanya cocok untuk satu instance dengan disk persisten.
