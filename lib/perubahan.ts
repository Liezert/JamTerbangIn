/** Catatan perubahan JamTerbangIn, terbaru di atas. Tambahkan entri baru di awal daftar setiap rilis. */
export type Perubahan = { tanggal: string; judul: string; isi: string[] }

export const PERUBAHAN: Perubahan[] = [
  {
    tanggal: '2026-12-08',
    judul: 'Kebun bermutasi, suara, dan navigasi melayang',
    isi: [
      'Pohon Kebun digambar ulang supaya lebih alami: tiap biji punya bentuk sendiri, dari sulur Kacang sampai tajuk awan Pohon Langit, dan makin besar saat tumbuh.',
      'Mutasi kini punya kelangkaan: Embun, Emas, Beku, Kristal, Bulan, Pelangi, dan Bintang yang paling langka. Mutasi tumbuh sebagai buah di pohon, dan katalognya menunjukkan peluang tiap mutasi.',
      'Efek suara dan musik latar di tiap halaman. Matikan musik atau efek suara dari sidebar, atau dari menu akun di ponsel.',
      'Sidebar desktop kini melayang. Di ponsel, tekan tombol di tengah bawah untuk memunculkan menu.',
      'Di desktop, tekan W A S D untuk memilih kartu Beranda dan Enter untuk membukanya.',
      'Ular: setelah menjawab soal, permainan kembali sendiri dengan hitung mundur, lengkap dengan gulir otomatis di ponsel.',
    ],
  },
  {
    tanggal: '2026-12-08',
    judul: 'Minigame Kebun dan Ular',
    isi: [
      'Menu baru Minigame, dari usulan peserta. Soalnya diambil acak dari semua bank soal, termasuk bank yang baru terbit.',
      'Kebun: tanam biji, siram, lalu jawab soalnya. Benar: pohon tumbuh, kadang bermutasi Emas sampai Bintang. Salah: tersambar petir dan tingginya kembali 0. Jual kapan saja untuk membeli biji yang lebih mahal, keberuntungan, dan pengali koin.',
      'Ular: arahkan ular ke apel tanpa menabrak tembok atau tubuhnya. Tiap apel membuka satu soal, jawab benar untuk +10 poin. Bisa dimainkan dengan papan ketik, usapan di ponsel, atau stik.',
      'Tiap minigame punya peringkat sendiri, lengkap dengan kabar berapa lagi untuk melewati peserta di atasmu.',
    ],
  },
  {
    tanggal: '2026-12-08',
    judul: 'Wrapped 2026, e-sertifikat, dan tombol yang lebih rapi',
    isi: [
      'JamTerbangIn Wrapped 2026: buka kartunya di Beranda untuk melihat setahun terbangmu, mulai dari rute favorit, nilai terbaik, jam favorit, rekor beruntun, sampai pangkatmu. Kartu ringkasannya bisa dibagikan ke story atau diunduh.',
      'E-sertifikat: bagikan pangkatmu dari profil, atau nilai terbaikmu di sebuah ujian dari profil dan halaman hasil. Tautannya bisa dibuka siapa saja, lengkap dengan tanda keasliannya.',
      'Menu Ekspor di editor bank soal tidak lagi tertutup form soal. Tabel admin kini nyaman dibuka di ponsel, dan tombol urutan opsi lebih mudah ditekan.',
      'Stik: L1/R1 (LB/RB di Xbox) kini untuk pindah ke soal sebelumnya dan berikutnya. Opsi E pindah ke R2/RT, dan ragu-ragu ke L2/LT.',
    ],
  },
  {
    tanggal: '2026-12-06',
    judul: 'Kerjakan soal dengan stik',
    isi: [
      'Sambungkan stik PlayStation atau Xbox ke laptop atau komputer, tekan tombol apa saja, lalu jawab soal pilihan ganda dengan tombol stik. Tombol untuk tiap pilihan tampil di sebelah jawabannya.',
      'Saat try out: D-pad kiri dan kanan untuk pindah soal, R1/RB untuk ragu-ragu, dan Options/Menu untuk mengumpulkan. Di Praktis, Endless, dan Duel, Options/Menu memeriksa jawaban dan lanjut ke soal berikutnya.',
    ],
  },
  {
    tanggal: '2026-12-06',
    judul: 'Perbaikan keamanan akun',
    isi: [
      'Salah sandi berulang dari perangkat lain tidak lagi mengunci kamu di perangkat yang biasa kamu pakai untuk masuk.',
      'Akun yang diblokir atau belum disetujui admin tidak lagi tampil di peringkat, profil, dan papan poin duel.',
    ],
  },
  {
    tanggal: '2026-12-06',
    judul: 'Kode program di soal',
    isi: [
      'Soal, pilihan jawaban, dan pembahasan kini bisa memuat potongan kode program yang tampil rapi: huruf monospace, indentasi utuh, dan warna sintaks.',
      'Admin bisa menulis kode di editor dengan ```python di baris sebelum kode dan ``` sesudahnya, atau `kode` di dalam kalimat, lalu melihat pratinjaunya langsung.',
    ],
  },
  {
    tanggal: '2026-12-02',
    judul: 'Persetujuan akun',
    isi: [
      'Akun baru aktif setelah admin menyetujuinya. Saat daftar, tulis nama aslimu; nama panggilan juga boleh, dan hanya admin yang melihatnya.',
      'Sudah punya akun? Saat masuk berikutnya, kamu diminta mengirim nama asli sekali, lalu menunggu persetujuan admin.',
      'Efek suara soundboard kini bisa dipotong admin langsung di aplikasi, jadi sorakan lebih pas dan tidak kepanjangan.',
    ],
  },
  {
    tanggal: '2026-12-02',
    judul: 'Mode Duel, soundboard, dan keamanan akun',
    isi: [
      'Mode Duel: kerjakan 10 soal yang sama dengan lawan. Jawaban benar dan cepat memberi poin lebih banyak. Pemenang mendapat poin duel; mengalahkan lawan yang poinnya lebih tinggi memberi lebih banyak.',
      'Cari lawan acak dengan poin yang mirip, atau kirim tautan tantangan ke teman. Jika 30 detik belum ada lawan, kamu bisa melawan bot.',
      'Tonton duel yang sedang berlangsung dari Beranda dan dukung pemain favoritmu dengan soundboard. Suaranya terdengar juga oleh kedua pemain.',
      'Opsi "Simpan akun di perangkat ini" saat masuk. Tanpa centang, kamu otomatis keluar setelah 3 jam tidak membuka JamTerbangIn.',
      'Pergantian mode terang dan gelap kini menyebar mulus dari tombol tema.',
    ],
  },
  {
    tanggal: '2026-12-01',
    judul: 'Tampilan arcade dan pangkat baru',
    isi: [
      'Tampilan baru bergaya game piksel: kartu pemain di Beranda, ujian tampil sebagai ubin dengan skor terbaikmu, serta angka skor dan timer yang lebih jelas.',
      'Pangkat kini Bronze, Silver, Gold, Platinum, Diamond, dan Mythical. Pangkatmu naik seiring bertambahnya try out yang kamu kumpulkan; tangga pangkatnya ada di profilmu.',
      'Setelah memilih foto profil, kamu bisa menggeser dan memperbesarnya, lalu melihat pratinjaunya sebelum disimpan.',
      'Kenalan dengan Pipit, burung pilot yang menemanimu di Beranda. Sapa dia, kalahkan awan badai, bangunkan kucing di kartu akun, dan temui slime penjaga di tiap ujian.',
    ],
  },
  {
    tanggal: '2026-12-01',
    judul: 'Foto profil dan rekap di pratinjau ujian',
    isi: [
      'Pasang foto profil dari halaman profilmu. Foto tampil di peringkat, profil, dan daftar relawan.',
      'Halaman pratinjau ujian kini menampilkan peringkat ujian itu (Try out dan Endless) dan rekapmu: nilai tiap percobaan, nilai terbaik, rata-rata, rekor Endless, dan tombol Review.',
    ],
  },
  {
    tanggal: '2026-12-01',
    judul: 'Mode Praktis dan Endless, opsi bergambar, dan aksara Jawa',
    isi: [
      'Pilih mode sebelum mulai: Normal (try out berwaktu), Praktis (tanpa waktu, kunci dan pembahasan langsung terlihat), atau Endless.',
      'Endless: soal diputar tanpa ujung dengan batas waktu per soal sampai kamu mengakhiri sesi. Jumlah soal yang terjawab benar dalam satu sesi masuk peringkat Endless.',
      'Admin bisa mengatur waktu per soal Endless di setiap bank soal, dan menambahkan gambar ke opsi jawaban langsung dari editor.',
      'Aksara Jawa tampil dengan font khusus di semua perangkat, jadi soal Bahasa Jawa bisa ditulis sebagai teks.',
    ],
  },
  {
    tanggal: '2026-11-30',
    judul: 'Ekspor PDF dan pratinjau kiriman relawan',
    isi: [
      'Admin bisa mengekspor bank soal sebagai data mentah (.json/.zip) atau sebagai PDF berisi konteks, soal, opsi, kunci jawaban, pembahasan, dan lampiran gambar.',
      'Sebelum mengirim bahan soal, relawan bisa melihat nama, ukuran, dan pratinjau setiap berkas, membuka gambar atau PDF lebih besar, dan menghapus berkas yang salah pilih.',
    ],
  },
  {
    tanggal: '2026-11-30',
    judul: 'Mata pelajaran segera hadir dan relawan soal',
    isi: [
      'Bagian "Segera hadir" di Beranda: mata pelajaran yang sedang disiapkan, dan siapa pun bisa ikut mengirim bahan soal (PDF, Word, atau screenshot).',
      'Nama relawan yang kirimannya dipakai tampil di halaman pratinjau ujian.',
      'Halaman pratinjau sebelum mulai tes: jumlah soal, durasi, nilai terbaikmu, dan relawan penyusun.',
      'Papan simbol di soal isian kini bisa dinyalakan per bank soal, jadi hanya muncul di mapel yang membutuhkannya.',
      'Halaman catatan perubahan ini.',
    ],
  },
  {
    tanggal: '2026-11-30',
    judul: 'Saran jawaban dan hapus soal',
    isi: [
      'Saat melaporkan soal, peserta bisa menyarankan jawaban yang menurutnya benar. Admin bisa langsung menerapkannya ke kunci.',
      'Admin bisa menghapus satu soal dari bank soal di editor.',
    ],
  },
  {
    tanggal: '2026-11-30',
    judul: 'Peringkat, profil, dan laporan soal',
    isi: [
      'Peringkat menurut jumlah try out, lengkap dengan pangkat penerbang: Kadet, Kopilot, Kapten, Kapten Senior.',
      'Profil peserta berisi rekap per ujian, grafik nilai, dan try out terakhir.',
      'Tombol "Laporkan soal" di halaman review, diteruskan ke admin.',
      'Tes tidak lagi tampak mulai dari nol setelah tombol mundur/maju browser. Jawaban dan posisi soal dipulihkan otomatis setelah refresh atau Wi-Fi putus.',
      'Label jawaban di halaman review tidak lagi menjepit teks opsi di ponsel.',
    ],
  },
  {
    tanggal: '2026-11-30',
    judul: 'Matematika, mode terang/gelap, dan progres peserta',
    isi: [
      'Rumus LaTeX dengan \\(...\\) dan \\[...\\], papan simbol untuk soal isian, dan pencocokan isian yang mengabaikan spasi.',
      'Tombol Mode terang/gelap.',
      'Admin bisa melihat progres dan jawaban setiap peserta.',
      'Koneksi ke database yang macet tidak lagi membuat jawaban tertahan di "Menyimpan…".',
    ],
  },
  {
    tanggal: '2026-11-29',
    judul: 'Rilis pertama',
    isi: [
      'Admin mengimpor bank soal (.json atau .zip), melengkapi kunci di editor, lalu menandai Siap.',
      'Peserta mendaftar sendiri dan mengerjakan tes acak dengan timer, yang mendahulukan soal yang belum pernah muncul.',
      'Hasil dengan pembahasan, riwayat percobaan, dan jejak soal di Beranda.',
    ],
  },
]
