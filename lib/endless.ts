// Aturan mode Endless yang murni (tanpa database), dipakai server dan diuji langsung.
import type { Hasil, SoalPublik } from './soal'
import { acak } from './undian'

/** Mode di pratinjau ujian. */
export type Mode = 'normal' | 'praktis' | 'endless'
export const MODE: Mode[] = ['normal', 'praktis', 'endless']

export const DETIK_BAWAAN = 60
/** Jawaban yang dikirim tepat saat waktu soal habis tetap diterima selama jeda jaringan ini. */
export const TENGGANG_SOAL_MS = 3000

/** Hasil satu soal di mode Praktis dan Endless. Kosong di Praktis berarti peserta memilih melihat jawaban. */
export type HasilLatihan = Hasil | 'habis'

export type Permainan = {
  id: string
  user_id: string
  bank_id: string
  detik_per_soal: number
  urutan: string[]
  posisi: number
  putaran: number
  soal_mulai_at: string | null
  skor: number
  dijawab: number
  skor_at: string | null
  mulai_at: string
  selesai_at: string | null
}

/** Kunci dan pembahasan satu soal, dikirim ke browser hanya setelah soal itu dijawab. */
export type Umpan = { hasil: HasilLatihan; kunci: string[]; diterima: string[][]; pembahasan: string | null }

/** Yang perlu diketahui browser tentang permainan. soal hanya terisi selama waktunya berjalan. */
export type KeadaanEndless = {
  skor: number
  dijawab: number
  putaran: number
  nomor: number
  total: number
  selesai: boolean
  soal: SoalPublik | null
  batas: number | null
  kini: number
}

type Waktu = Pick<Permainan, 'soal_mulai_at' | 'detik_per_soal'>

/** Batas waktu soal yang sedang dibuka (ms), atau null di antara soal. */
export const batasSoal = (p: Waktu) => (p.soal_mulai_at ? Date.parse(p.soal_mulai_at) + p.detik_per_soal * 1000 : null)

export function lewatWaktu(p: Waktu, kini: number) {
  const b = batasSoal(p)
  return b !== null && kini > b + TENGGANG_SOAL_MS
}

/** Urutan acak untuk satu putaran. Soal terakhir putaran sebelumnya tidak langsung muncul lagi. */
export function putaranBaru(ids: readonly string[], terakhir?: string, rng: () => number = Math.random): string[] {
  const u = acak(ids, rng)
  if (u.length > 1 && u[0] === terakhir) [u[0], u[u.length - 1]] = [u[u.length - 1], u[0]]
  return u
}

/**
 * Keadaan setelah satu soal dijawab atau waktunya habis. Tidak ada nyawa: sesi berjalan sampai peserta mengakhirinya.
 * Skor = soal yang terjawab benar (soal yang berulang di putaran berikutnya ikut dihitung); waktu habis tidak dihitung dijawab.
 */
export function langkah(p: Pick<Permainan, 'posisi' | 'skor' | 'dijawab' | 'skor_at'>, hasil: HasilLatihan, kini: number) {
  const benar = hasil === 'benar'
  return {
    posisi: p.posisi + 1,
    soal_mulai_at: null,
    skor: p.skor + (benar ? 1 : 0),
    dijawab: p.dijawab + (hasil === 'habis' ? 0 : 1),
    skor_at: benar ? new Date(kini).toISOString() : p.skor_at,
  }
}

/**
 * Posisi soal berikutnya yang masih ada di bank. Soal yang dihapus admin atau kehilangan kuncinya dilewati;
 * setelah putaran habis, semua soal berkunci diacak lagi (termasuk soal baru). Null jika bank tidak punya soal berkunci.
 */
export function soalBerikutnya(p: Pick<Permainan, 'urutan' | 'posisi' | 'putaran'>, ada: ReadonlySet<string>, rng: () => number = Math.random) {
  if (!ada.size) return null
  let posisi = p.posisi
  while (posisi < p.urutan.length && !ada.has(p.urutan[posisi])) posisi++
  if (posisi < p.urutan.length) return { urutan: p.urutan, posisi, putaran: p.putaran }
  return { urutan: putaranBaru([...ada], p.urutan.at(-1), rng), posisi: 0, putaran: p.putaran + 1 }
}
