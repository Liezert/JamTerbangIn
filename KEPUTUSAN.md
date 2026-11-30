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

25. Editor tidak punya tambah soal karena soal berasal dari file impor. **Hapus soal** ditambahkan belakangan atas permintaan (butir 51).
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

## Tambahan: progres tes, peringkat, profil, dan laporan

44. **Progres tes tidak lagi tampak mulai dari nol.** Tombol mundur/maju browser memulihkan halaman tes dari cache router Next.js dengan data saat pertama dibuka, sehingga jawaban dan posisi soal tampak kosong (padahal sudah tersimpan di server) dan jam bisa bergeser. Setiap halaman tes tampil, aplikasi kini mengambil ulang jawaban dan jam server (`progresTes`). Jawaban yang belum terkirim dan posisi soal juga disimpan di `localStorage` browser, lalu dipulihkan dan dikirim ulang setelah refresh atau Wi-Fi putus. Cadangan dihapus saat dikumpulkan; cadangan percobaan lain yang lebih dari 2 hari dibuang. Waktu tetap dihitung server dan terus berjalan.
45. **Peringkat** diurutkan menurut jumlah try out, sesuai permintaan, bukan nilai. Try out dihitung jika sudah dikumpulkan dan minimal separuh soalnya dijawab, supaya peringkat tidak bisa dinaikkan dengan mengumpulkan tes kosong. Jumlah sama berbagi nomor peringkat (1, 1, 3); yang lebih dulu mencapainya tampil di atas. Bisa dilihat untuk semua ujian atau per ujian Siap. Peserta tanpa try out yang dihitung tidak ditampilkan. Kartu "Posisimu" menyebut berapa try out lagi untuk naik peringkat.
46. **Pangkat penerbang** (konsep JamTerbangIn, seperti gelar di chess.com) dihitung dari jumlah try out: Kadet 0+, Kopilot 5+, Kapten 15+, Kapten Senior 30+. Ambang ini pilihan sendiri dan bisa diubah di `lib/peringkat.ts`.
47. **Profil peserta** (`/profil/<nama>`) bisa dibuka semua peserta dari Peringkat. Isinya pangkat dan kemajuannya, peringkat, jumlah try out, jam terbang, rekap per ujian (jumlah try out, nilai terbaik, rata-rata, terakhir, grafik 10 nilai terakhir), dan 10 try out terakhir. Nilai peserta lain jadi terlihat oleh sesama peserta, sesuai permintaan. Jawaban per soal tetap privat: tautan Review hanya muncul di profil sendiri. Admin tidak memakai halaman ini karena sudah punya halaman progres.
48. **Laporan soal.** Peserta bisa melaporkan soal dari halaman review dengan alasan (kunci salah, soal atau opsi keliru, pembahasan salah, lainnya) dan catatan opsional. Satu laporan terbuka per peserta per soal; melapor lagi memperbaruinya. Admin melihatnya di menu **Laporan** (dengan lencana jumlah laporan baru), membuka soalnya langsung di editor (`?soal=`), lalu menandai selesai atau membuka lagi. Laporan tidak mengubah nilai yang sudah tersimpan. Butuh migrasi `20261130000000_laporan.sql`; sebelum dijalankan, fitur ini menampilkan pesan "belum aktif" tanpa merusak halaman lain.
49. Di layar sempit, label "Jawabanmu, Jawaban benar" di halaman review turun ke baris sendiri agar teks opsi tidak terjepit.
50. **Saran jawaban di laporan.** Saat melapor, peserta boleh menyarankan jawaban yang menurutnya benar: satu opsi (pilihan ganda, dengan pilihan "Tidak tahu"), beberapa opsi (kotak centang), atau teks per bagian kosong (isian). Saran disimpan sebagai id opsi, jadi urutan opsi peserta yang diacak tidak berpengaruh. Admin melihat "Kunci sekarang" dan "Saran peserta" berdampingan dengan huruf sesuai urutan editor. Tombol **Terapkan saran** mengganti kunci pilihan ganda/kotak centang, atau menambahkan saran isian sebagai jawaban yang diterima tanpa menghapus yang lama, lalu menandai laporan selesai. Nilai try out yang sudah dikumpulkan tidak berubah; kunci baru berlaku untuk try out berikutnya. Butuh migrasi `20261130010000_laporan_saran.sql`; sebelum dijalankan, laporan tetap terkirim tanpa saran.
51. **Hapus soal** di editor, dengan dialog konfirmasi. Gambar soal dan gambar opsinya di Storage ikut dihapus. Jawaban peserta dan laporan untuk soal itu ikut terhapus (cascade), jadi soal itu tidak tampil lagi di review try out lama; nilai yang sudah tersimpan tidak berubah. Nomor soal di editor kini mengikuti posisi di bank, jadi tetap urut tanpa perlu menomori ulang di database. Jika soal itu ada di try out yang sedang berjalan, soal itu hilang dari tes tersebut dan tidak dinilai.

## Tambahan: catatan perubahan, segera hadir, relawan, dan papan simbol

52. **Catatan perubahan** di `/perubahan`, bisa dibuka tanpa masuk. Isinya ditulis tangan di `lib/perubahan.ts` (terbaru di atas) dan ditautkan dari sidebar ("Yang baru"), menu akun ponsel, dan halaman Masuk/Daftar. Tanggal mengikuti tanggal rilis sebenarnya; tidak memakai nomor versi.
53. **Segera hadir.** Admin membuat mata pelajaran yang sedang disiapkan di menu **Segera hadir** (lencananya menunjukkan kiriman yang menunggu ditinjau). Selama pengiriman dibuka, peserta bisa mengirim bahan soal dari Beranda: PDF, Word (.doc/.docx), atau gambar (PNG, JPG, WEBP), maksimal 10 MB per berkas dan 30 berkas per orang per mata pelajaran. Berkas diunggah langsung ke bucket privat `kiriman` lewat signed URL; ukurannya diperiksa ulang dari Storage. Peserta bisa menarik kiriman yang belum ditinjau. Aplikasi tidak mengolah isi berkas (tidak memakai AI, sesuai prinsip awal): admin mengunduh, menyusunnya menjadi file bank soal sesuai panduan format, mengimpornya, lalu **Terbitkan** rencana itu dengan bank soal tersebut.
54. **Relawan dan pratinjau ujian.** Tombol Mulai tes di Beranda kini membuka halaman pratinjau (`/ujian/<bank>`) berisi jumlah soal per tes, durasi, nilai terbaik, aturan singkat, dan tombol mulai. Relawan yang tampil di sana adalah pengirim yang kirimannya **diterima** admin pada rencana yang **diterbitkan** dengan bank itu, diurutkan menurut jumlah berkas. Profil relawan mendapat penanda "Relawan soal · N berkas dipakai". Tombol ulangi di halaman Hasil tetap langsung memulai tes.
55. **Papan simbol per bank soal.** Papan simbol di soal isian kini hanya muncul jika bank soalnya menyalakan "Papan simbol di soal isian" (Pengaturan di editor). Bawaannya mati, karena kebanyakan mapel tidak memerlukannya. Editor kunci isian untuk admin tetap selalu punya papan simbol.
56. **Ekspor PDF** memakai halaman versi cetak (`/cetak/<bank>`, khusus admin) yang disimpan lewat dialog cetak browser ("Simpan sebagai PDF"), bukan library pembuat PDF. Rumus KaTeX dan gambar tampil persis seperti di aplikasi, tanpa dependensi baru. Isinya konteks, soal, opsi (kunci ditandai label "Kunci", bukan hanya warna), kunci isian, pembahasan, dan lampiran gambar soal serta gambar opsi. Saat dicetak tampilannya selalu terang dan tiap soal diusahakan tidak terpotong antarhalaman. Judul tab menjadi nama berkas bawaan. Ekspor data mentah (.json/.zip) tetap ada di menu yang sama.
57. **Pratinjau kiriman relawan.** Berkas yang dipilih tampil sebagai daftar berisi gambar kecil (screenshot) atau label jenis (PDF/Word), nama, ukuran, tombol Lihat (gambar dan PDF dibuka di tab baru dari salinan lokal, belum diunggah), dan tombol Hapus. Memilih lagi menambah berkas ke daftar. Berkas yang tidak memenuhi aturan langsung ditandai dan tidak ikut dikirim. Berkas yang gagal terkirim tetap di daftar dengan pesannya.

