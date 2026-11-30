# Keputusan yang diambil sendiri

Hal yang tidak dijelaskan tuntas di spesifikasi, beserta pilihan yang diambil. Pilihan selalu yang paling sederhana dan tetap sesuai dokumen.

## Format dan impor

1. **`format-bank-soal.md` tidak ikut terlampir.** Format disusun dari spesifikasi dan ditulis di [format-bank-soal.md](format-bank-soal.md), lengkap dengan contoh 6 soal yang dipakai tes. Jika ada dokumen asli yang berbeda, cukup sesuaikan `lib/format-bank.ts` dan contohnya.
2. **"Path gambar ada di dalam ZIP" vs "gambar yang belum tersedia tetap diterima".** Keduanya dipakai: pada `.zip` path gambar wajib ada (jika tidak, file ditolak); pada `.json` biasa path gambar tidak bisa diperiksa, jadi diterima dan ditandai **Gambar belum ada**, lalu bisa diunggah di editor.
3. **Gambar dari ZIP** diberi nama acak di Storage (`gambar/<bank>/<uuid>.<ext>`). Jenis yang diterima PNG, JPG, JPEG, WEBP (SVG ditolak). Batas: file impor 50 MB, gambar 5 MB, 2000 soal per file.
4. **ZIP** harus berisi tepat satu file `.json`; path gambar dibaca relatif terhadap folder file `.json` itu, supaya folder yang di-ZIP utuh tetap terbaca.
5. **Ekspor**: `.json` jika bank tidak punya gambar tersimpan, `.zip` jika punya. ZIP hanya memuat gambar yang benar-benar ada (path yang masih "belum ada" dibuang) supaya file ekspor selalu bisa diimpor ulang. File ekspor disimpan sementara di bucket privat `impor` lalu diunduh lewat signed URL 5 menit, karena respons Vercel dibatasi 4,5 MB.
6. Impor bank dan soalnya disimpan dalam satu fungsi SQL (`impor_bank`) agar tidak pernah tersimpan sebagian. Jika gagal, gambar yang sempat diunggah dihapus lagi.

## Data

7. Kolom tambahan di luar daftar spesifikasi:
   - `questions.punya_kunci`: ditulis aplikasi setiap soal disimpan, agar daftar admin dan undian tidak perlu menghitung ulang.
   - `questions.gambar_hilang`: path gambar yang disebut file sumber tetapi belum diunggah.
   - `answers.hasil` (`benar`/`salah`/`kosong`): diisi saat dikumpulkan, termasuk baris untuk soal yang tidak dijawab. Riwayat jadi tidak berubah jika admin mengubah kunci belakangan, dan undian bisa tahu soal mana yang terakhir salah atau kosong.
   - Tabel `login_gagal` untuk pembatasan percobaan masuk dan view `bank_ringkas` untuk jumlah soal per bank.
8. Nilai terbaik, jumlah percobaan, dan jam terbang tetap dihitung dari `attempts` saat ditampilkan, tidak disimpan.
9. Hanya satu admin dijamin oleh indeks unik di database, bukan hanya oleh skrip seed. `ADMIN_USERNAME` mengikuti aturan nama pengguna yang sama dengan peserta.
10. Akses database lewat `supabase-js` dengan service role key (sesuai spesifikasi). PostgREST membatasi 1000 baris per permintaan, jadi data besar diambil bertahap (`lib/db.ts` `semua`).

## Akun dan sesi

11. Sesi berupa JWT HS256 (`jose`) di cookie `httpOnly`, `Secure`, `SameSite=Lax`, berlaku 30 hari. Setiap permintaan memeriksa akunnya masih ada, jadi akun yang dihapus admin langsung kehilangan akses. Mengatur ulang kata sandi tidak memutus sesi yang sedang aktif di perangkat peserta.
12. Pembatasan masuk: 5 kali gagal per nama pengguna atau 20 kali per IP dalam 15 menit. Pesannya berbeda ("Terlalu banyak percobaan masuk...") tetapi tidak membocorkan apakah akun ada. Saat nama pengguna tidak ada, bcrypt tetap dijalankan dengan hash palsu supaya lama prosesnya sama.
13. Setelah daftar, peserta diarahkan ke halaman Masuk dengan pesan "Akun dibuat. Silakan masuk.", mengikuti urutan alur di spesifikasi (daftar lalu masuk).
14. Kata sandi sementara dari admin: 10 karakter huruf kecil dan angka tanpa karakter yang mirip (l, o, 0, 1, i).
15. Admin yang membuka halaman peserta diarahkan ke Bank soal, dan sebaliknya peserta yang membuka halaman admin diarahkan ke Beranda. Server action dan route ekspor menolak dengan galat atau 403.

## Tes dan penilaian

16. Bank yang sudah Siap tetap Siap jika admin menghapus kunci salah satu soal; soal itu otomatis tidak ikut diundi dan editor menampilkan peringatan. Tombol **Kembalikan ke draf** ditambahkan agar admin bisa menutup bank.
17. "N soal di bank" di Beranda menghitung soal berkunci saja, karena hanya soal itu yang bisa muncul.
18. Jumlah soal per tes dan durasi diatur admin per bank (1 sampai 500 soal, 1 sampai 600 menit). Jika soal berkunci lebih sedikit, semuanya dipakai.
19. Timer dihitung dari `batas_at` di server. Server memberi tenggang 10 detik untuk jawaban yang sedang terkirim saat waktu habis. Percobaan yang kedaluwarsa juga dikumpulkan otomatis saat peserta membuka Beranda, Riwayat, Hasil, atau halaman tes.
20. Tombol **Keluar** di halaman tes kembali ke Beranda; waktu tetap berjalan, dan membuka bank itu lagi melanjutkan percobaan yang sama.
21. Pilihan ganda bisa dibatalkan dengan menekan opsi yang sama lagi. Opsi ditampilkan sebagai tombol tekan (`aria-pressed`) agar tombol panah tetap dipakai untuk pindah soal, sesuai spesifikasi keyboard.
22. Di Jejak soal, soal yang terakhir **kosong** ikut berwarna merah (dihitung di "Salah terakhir"), karena hanya ada tiga warna.
23. Hasil menampilkan selisih dengan percobaan **sebelumnya** (spesifikasi), bukan percobaan pertama (tulisan di Figma). Label "Nilai terbaik baru" hanya muncul jika ada percobaan sebelumnya yang dikalahkan.
24. Grafik "Catatan jam terbang" menampilkan 6 percobaan terakhir di bank itu ditambah kolom kosong "Berikutnya".

## Editor

25. Editor tidak punya tambah atau hapus soal karena tidak diminta; soal berasal dari file impor.
26. Urutan opsi diubah dengan tombol naik dan turun (bisa dengan keyboard), bukan seret.
27. Di kunci isian, titik koma (`;`) memisahkan jawaban yang diterima. Awalnya koma, tetapi koma dipakai di angka desimal (`0,5`), jadi diganti. Di halaman pembahasan, daftar jawaban yang diterima juga dipisah titik koma.
28. Gambar opsi tidak bisa ditambah dari editor (spesifikasi hanya meminta gambar soal). Gambar opsi yang belum ada tetap bisa diunggah atau dihapus dari bagian Gambar soal.
29. Mengganti tipe soal: ke isian mengosongkan opsi; dari isian membuat dua opsi kosong; pilihan ganda dari kotak centang mengosongkan kunci jika kuncinya lebih dari satu.

## Tampilan

30. Halaman admin **Peserta** dan halaman **Riwayat** tidak ada di Figma; dibuat dengan komponen yang sama (tabel, kartu, segmen).
31. Data contoh di Figma (angka, "Jejak 150 soal" di halaman Masuk, catatan "Data contoh") tidak dipakai. Halaman Masuk memakai tiga langkah singkat sebagai pengganti ilustrasi.
32. Chip hijau memakai teks warna tinta dengan titik hijau, karena teks hijau `#12805C` di atas `#E5F5EE` kontrasnya 4,37:1, di bawah AA (4,5:1). Chip draf dan "Nilai terbaik baru" mengikuti Figma (titik oranye, teks tinta).
33. Sel nomor soal dan tombol segmen dibuat 44 px (Figma 40 px dan 36 px) untuk memenuhi target sentuh minimal.
34. Ikon dari Figma digambar ulang dengan `currentColor` agar ikut mode gelap.
35. Tanggal dan jam ditampilkan dalam zona Asia/Jakarta karena server Vercel memakai UTC.
36. `cacheComponents` bawaan Next.js 16 dimatikan; semua halaman bergantung pada sesi sehingga dirender per permintaan.
37. Panduan format ditampilkan di `/panduan-format` yang membaca `format-bank-soal.md`. Sejak ada cookie tema (butir 41), halaman ini dirender per permintaan; berkasnya tetap ikut dibundel karena terdeteksi output file tracing Next.js.

## Tambahan: matematika, tema, dan progres peserta

38. **Teks matematika.** Selain `$...$` dan `$$...$$`, penanda `\(...\)` dan `\[...\]` juga dikenali, karena hasil olahan AI sering memakainya. Satu ganti baris tepat sebelum atau sesudah rumus blok dibuang, supaya tidak muncul baris kosong ekstra. Di editor, pratinjau rumus kini juga ada untuk opsi dan pembahasan.
39. **Jawaban isian matematika.** Pencocokan mengabaikan semua spasi (`2x + 1` = `2x+1`) dan menyamakan tanda minus Unicode (`−`, `–`, `—`) dengan `-`. Bentuk lain tidak disamakan otomatis (aplikasi tidak menebak kunci): `0,5` dan `0.5` harus dicantumkan keduanya, karena `1.000` bisa berarti seribu. Percobaan lama tidak terpengaruh karena hasilnya disimpan saat dikumpulkan.
40. **Papan simbol.** Soal isian (peserta) dan kunci isian (editor) punya 12 tombol: `²` `³` `√` `π` `°` `±` `×` `÷` `≤` `≥` `≠` `∞`. Simbol disisipkan di posisi kursor pada isian yang terakhir difokus. Kunci isian yang ditulis sebagai LaTeX diberi peringatan saat impor.
41. **Tema.** Tombol Mode terang/gelap ada di sidebar, di menu akun ponsel, dan di halaman Masuk/Daftar. Pilihan disimpan di cookie `jt_tema` selama setahun dan dibaca server, jadi halaman tidak berkedip saat dimuat. Tanpa cookie, tema mengikuti perangkat. Tidak ada pilihan untuk kembali ke "ikuti perangkat" selain menghapus cookie. Halaman tes (mode fokus) tidak diberi tombol tema; pilihan dari halaman lain tetap berlaku di sana. Token warna gelap ditulis dua kali di CSS, bukan dengan `light-dark()`, karena fungsi itu tidak didukung iOS sebelum 17.5.
42. **Progres peserta.** Admin membuka progres dari daftar Peserta. Halaman itu menampilkan ringkasan (bank dikerjakan, percobaan selesai, rata-rata nilai terbaik, jam terbang), lalu per bank: nilai terbaik dan terakhir, jejak soal, percobaan yang sedang berjalan, dan tabel percobaan. Jawaban per percobaan hanya bisa dilihat setelah dikumpulkan. Membuka halaman progres ikut mengumpulkan percobaan yang waktunya sudah habis, sama seperti saat peserta membuka Beranda.
43. **Koneksi database.** Sesekali permintaan ke Supabase macet tanpa jawaban (saat diuji, 1 dari 120 permintaan), sehingga peserta tertahan di "Menyimpan…". Karena itu setiap query database diberi batas waktu 10 detik. Query baca diulang sekali. Query tulis tidak diulang (bisa saja sudah tercatat); simpan jawaban sudah punya ulang otomatis di browser. Permintaan yang lambat atau terputus dicatat di log server. Storage tidak dibatasi karena unggahannya bisa besar.
