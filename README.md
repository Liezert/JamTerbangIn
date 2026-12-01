# JamTerbangIn

Platform latihan ujian. Admin mengimpor bank soal, peserta mengerjakan tes acak dari bank itu dan boleh mengulang sampai mendapat nilai terbaik.

- Bank soal diolah di luar aplikasi menjadi `.json` atau `.zip` sesuai [format-bank-soal.md](format-bank-soal.md). Aplikasi tidak memakai AI dan tidak pernah menebak kunci.
- Dua peran: satu admin (dibuat skrip seed) dan peserta yang mendaftar sendiri dengan nama pengguna dan kata sandi.
- Next.js 16 (App Router, TypeScript), Supabase Postgres dan Storage, autentikasi buatan sendiri (bcrypt + cookie bertanda tangan `jose`), KaTeX, JSZip.

Keputusan yang diambil sendiri selama pembuatan tercatat di [KEPUTUSAN.md](KEPUTUSAN.md).

## 1. Menyiapkan Supabase

1. Buat proyek baru di [supabase.com](https://supabase.com) (paket Free cukup).
2. Jalankan migrasi, pilih salah satu:
   - **SQL Editor** di dasbor: jalankan setiap berkas di `supabase/migrations/` berurutan menurut nama (tempel seluruh isinya, lalu **Run**):
     1. `20261129000000_init.sql`
     2. `20261130000000_laporan.sql` (tabel laporan soal dari peserta)
     3. `20261130010000_laporan_saran.sql` (saran jawaban di laporan)
     4. `20261201000000_segera_relawan.sql` (mata pelajaran segera hadir, kiriman relawan, bucket `kiriman`, sakelar papan simbol)
     5. `20261202000000_mode_endless.sql` (mode Endless: tabel `endless` dan waktu per soal di setiap bank)
     6. `20261202010000_foto_profil.sql` (kolom foto profil peserta)
   - **Supabase CLI** (v3):
     ```bash
     npx supabase link --project-ref <ref-proyek>
     npx supabase db push --remote
     ```
3. Migrasi membuat tabel (termasuk `laporan`), dua fungsi SQL, dan dua bucket Storage:
   - `impor` (privat): file unggahan mentah dan hasil ekspor.
   - `gambar` (publik): gambar soal.

Semua tabel memakai RLS tanpa policy, dan hak `anon`/`authenticated` dicabut. Aplikasi hanya mengakses database dari server dengan service role key.

> **Catatan:** proyek Supabase gratis **dijeda otomatis setelah 7 hari tidak aktif**. Jika aplikasi tiba-tiba gagal memuat data, buka dasbor Supabase lalu pilih **Restore project**.

## 2. Variabel lingkungan

Salin `.env.example` menjadi `.env.local`, lalu isi:

| Nama | Isi |
| --- | --- |
| `SUPABASE_URL` | URL proyek saja, misalnya `https://abcd.supabase.co`, tanpa `/rest/v1/` di belakangnya (Project Settings > Data API). |
| `SUPABASE_SERVICE_ROLE_KEY` | Kunci `service_role` atau secret key `sb_secret_...`. Hanya untuk server. Jangan pernah diberi awalan `NEXT_PUBLIC_`. |
| `SESSION_SECRET` | Minimal 32 karakter acak untuk menandatangani cookie sesi. Buat dengan `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`. |
| `ADMIN_USERNAME` | Nama pengguna admin: 3 sampai 30 karakter huruf kecil, angka, atau titik. |
| `ADMIN_PASSWORD` | Kata sandi admin, 12 sampai 72 karakter. |

`.env.local` sudah masuk `.gitignore`. Jangan commit rahasia.

## 3. Menjalankan di komputer sendiri

```bash
npm install
npm run seed     # membuat atau memperbarui satu-satunya akun admin
npm run dev      # http://localhost:3000
```

`npm run seed` aman dijalankan ulang: jika admin sudah ada, nama pengguna dan kata sandinya diperbarui dari `.env.local`. Halaman Daftar tidak bisa membuat admin.

## 4. Tes

```bash
npm test          # Vitest: validator format, undian, penilaian, peran
npm run lint
npm run build
npm run test:e2e  # Playwright, butuh Supabase yang sudah dimigrasi dan admin yang sudah di-seed
```

Sebelum tes e2e pertama, pasang browser sekali dengan `npx playwright install chromium`. Tes e2e menjalankan `npm run start` (jalankan `npm run build` dulu), lalu mencoba alur admin (impor contoh, lengkapi kunci, tandai Siap) dan peserta (daftar, masuk, kerjakan, kumpulkan, lihat hasil). Data uji dihapus lagi di akhir. Sebaiknya pakai proyek Supabase terpisah untuk tes.

## 5. Deploy ke Vercel (Hobby)

1. Push repositori ke GitHub, lalu di Vercel pilih **Add New > Project** dan impor repositori ini.
2. Di **Environment Variables**, isi `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, dan `SESSION_SECRET`. `ADMIN_USERNAME` dan `ADMIN_PASSWORD` tidak perlu di Vercel karena seed dijalankan dari komputer sendiri.
3. Di **Settings > Functions > Function Region**, pilih region yang sama dengan proyek Supabase (misalnya Singapore `sin1` untuk Supabase `ap-southeast-1`). Bawaannya Washington `iad1`; jika database ada di Asia, setiap halaman jadi sekitar 3 kali lebih lambat karena tiap query menyeberang benua.
4. Deploy. Pengaturan build bawaan Next.js sudah cukup. Setelah itu setiap push ke `main` otomatis di-deploy.
5. Jalankan `npm run seed` dari komputer sendiri dengan `.env.local` yang menunjuk ke proyek Supabase yang sama.

Unggahan bank soal dan gambar dikirim langsung dari browser ke Supabase Storage lewat signed upload URL, jadi tidak terkena batas 4,5 MB per permintaan di Vercel. Ekspor juga disimpan di Storage lalu diunduh lewat signed URL.

## Struktur singkat

```
app/                  halaman (Masuk, Daftar, peserta, tes, latihan, endless, admin) dan route ekspor
components/           komponen antarmuka; components/admin untuk halaman admin
lib/soal.ts           kunci, penilaian, dan data soal yang aman dikirim ke peserta
lib/undian.ts         algoritma undian soal
lib/endless.ts        aturan mode Endless (nyawa, waktu per soal, putaran); lib/endless-server.ts untuk database
lib/format-bank.ts    pembaca, validator, dan penulis ulang format bank soal
lib/aksi-*.ts         server action (selalu memeriksa peran di server)
supabase/migrations/  skema database
scripts/seed-admin.mjs
tests/                tes Vitest
e2e/                  tes Playwright
```
