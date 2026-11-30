/** Alasan laporan soal. Kunci disimpan di database; teksnya tampil di dialog peserta dan halaman admin. */
export const ALASAN = {
  kunci_salah: 'Kunci jawaban salah',
  soal_keliru: 'Soal atau opsi keliru',
  pembahasan_salah: 'Pembahasan salah',
  lainnya: 'Lainnya',
} as const

export type Alasan = keyof typeof ALASAN

export const alasanSah = (x: string): x is Alasan => Object.hasOwn(ALASAN, x)

/** Galat dari tabel laporan; kode PGRST205/42P01 berarti migrasi laporan belum dijalankan. */
export const pesanGalatLaporan = (e: { code?: string }) =>
  e.code === 'PGRST205' || e.code === '42P01'
    ? 'Fitur laporan belum aktif. Hubungi admin.'
    : 'Laporan belum terkirim karena gangguan server. Coba lagi.'
