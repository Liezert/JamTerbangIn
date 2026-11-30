import { hitungKosong, normalisasi, type Soal } from './soal'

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

type SoalSaran = Pick<Soal, 'tipe' | 'pertanyaan' | 'opsi'>

/**
 * Rapikan saran jawaban dari peserta: id opsi yang ada (tepat satu untuk pilihan ganda) atau teks per bagian kosong.
 * Saran yang tidak sesuai soal dianggap tidak ada.
 */
export function rapikanSaran(q: SoalSaran, x: unknown): string[] | null {
  if (!Array.isArray(x)) return null
  if (q.tipe === 'isian') {
    const isi = x.map((v) => (typeof v === 'string' ? v.trim().slice(0, 100) : ''))
    return isi.length === hitungKosong(q.pertanyaan) && isi.some(Boolean) ? isi : null
  }
  const ada = new Set(q.opsi.map((o) => o.id))
  const pilih = [...new Set(x.filter((v): v is string => typeof v === 'string' && ada.has(v)))]
  if (q.tipe === 'pilihan_ganda') return pilih.length === 1 ? pilih : null
  return pilih.length ? pilih : null
}

/** Kunci baru jika saran diterapkan. Isian: saran ditambahkan ke jawaban yang diterima, tidak mengganti yang lama. */
export function kunciDariSaran(q: Pick<Soal, 'tipe' | 'kunci'>, saran: string[]): unknown[] {
  if (q.tipe !== 'isian') return saran
  const lama = q.kunci as string[][]
  return saran.map((s, i) => {
    const d = lama[i] ?? []
    return s && !d.some((x) => normalisasi(x) === normalisasi(s)) ? [...d, s] : d
  })
}
