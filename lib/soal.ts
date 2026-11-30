// Logika soal yang murni (tanpa database): kunci, penilaian, dan data aman untuk peserta.

export type Tipe = 'pilihan_ganda' | 'kotak_centang' | 'isian'
export type Opsi = { id: string; teks: string; gambar?: string }
export type Hasil = 'benar' | 'salah' | 'kosong'
/** PG: id opsi. Kotak centang: daftar id opsi. Isian: satu teks per bagian kosong. */
export type Jawaban = string | string[] | null

export type Soal = {
  id: string
  bank_id: string
  kode: string
  urutan: number
  tipe: Tipe
  konteks: string | null
  pertanyaan: string
  gambar: string[]
  opsi: Opsi[]
  /** PG dan kotak centang: string[]. Isian: string[][] (jawaban diterima per bagian kosong). */
  kunci: unknown[]
  pembahasan: string | null
  acak_opsi: boolean
  punya_kunci: boolean
  gambar_hilang: string[]
}

export const TIPE: Record<Tipe, string> = {
  pilihan_ganda: 'Pilihan ganda',
  kotak_centang: 'Kotak centang',
  isian: 'Isian',
}

export const POLA_KOSONG = /_{3,}/g
export const hitungKosong = (teks: string) => (teks.match(POLA_KOSONG) ?? []).length
/** Untuk mencocokkan isian: huruf besar kecil dan spasi diabaikan, tanda minus Unicode (−, –, —) dianggap "-". */
export const normalisasi = (s: string) =>
  s
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[−‒–—]/g, '-')

export const huruf = (i: number) => String.fromCharCode(65 + i)

type IsiKunci = Pick<Soal, 'tipe' | 'pertanyaan' | 'opsi' | 'kunci'>

/** Soal ikut diundi hanya jika kuncinya lengkap. */
export function punyaKunci(s: IsiKunci): boolean {
  const k = s.kunci
  if (s.tipe === 'isian') {
    const n = hitungKosong(s.pertanyaan)
    return (
      n > 0 &&
      k.length === n &&
      k.every((d) => Array.isArray(d) && d.some((x) => typeof x === 'string' && normalisasi(x) !== ''))
    )
  }
  const ids = new Set(s.opsi.map((o) => o.id))
  if (!k.every((x) => typeof x === 'string' && ids.has(x))) return false
  return s.tipe === 'pilihan_ganda' ? k.length === 1 : k.length >= 1
}

export function nilaiJawaban(s: IsiKunci, j: Jawaban): Hasil {
  if (s.tipe === 'pilihan_ganda') {
    if (typeof j !== 'string' || j === '') return 'kosong'
    return s.kunci.length === 1 && s.kunci[0] === j ? 'benar' : 'salah'
  }
  if (s.tipe === 'kotak_centang') {
    if (!Array.isArray(j) || j.length === 0) return 'kosong'
    const pilih = new Set(j)
    const kunci = new Set(s.kunci as string[])
    return pilih.size === kunci.size && [...pilih].every((x) => kunci.has(x)) ? 'benar' : 'salah'
  }
  const isi = Array.isArray(j) ? j.map((x) => normalisasi(String(x ?? ''))) : []
  if (isi.every((x) => x === '')) return 'kosong'
  const kunci = s.kunci as string[][]
  return kunci.length > 0 && kunci.every((d, i) => d.some((x) => normalisasi(x) === isi[i])) ? 'benar' : 'salah'
}

export const hitungNilai = (benar: number, total: number) => (total > 0 ? Math.round((benar / total) * 100) : 0)

/** Bentuk jawaban yang boleh disimpan untuk soal ini. */
export function jawabanSah(s: Pick<Soal, 'tipe' | 'pertanyaan' | 'opsi'>, j: unknown): j is Jawaban {
  if (j === null) return true
  const ids = new Set(s.opsi.map((o) => o.id))
  if (s.tipe === 'pilihan_ganda') return typeof j === 'string' && (j === '' || ids.has(j))
  if (!Array.isArray(j)) return false
  if (s.tipe === 'kotak_centang') return j.every((x) => typeof x === 'string' && ids.has(x)) && new Set(j).size === j.length
  return j.length <= hitungKosong(s.pertanyaan) && j.every((x) => typeof x === 'string' && x.length <= 500)
}

export type GambarPublik = { url: string | null }
export type SoalPublik = {
  id: string
  tipe: Tipe
  konteks: string | null
  pertanyaan: string
  gambar: GambarPublik[]
  opsi: { id: string; teks: string; gambar: GambarPublik | null }[]
  jumlahKosong: number
}

/**
 * Data soal yang boleh dikirim ke peserta sebelum percobaan dikumpulkan.
 * Kunci, pembahasan, dan kode sengaja tidak ikut.
 */
export function soalPublik(s: Soal, urutanOpsi: string[] | undefined, keUrl: (ref: string) => string): SoalPublik {
  const gambar = (ref: string): GambarPublik => ({ url: s.gambar_hilang.includes(ref) ? null : keUrl(ref) })
  const peta = new Map(s.opsi.map((o) => [o.id, o]))
  const urut = urutanOpsi?.filter((id) => peta.has(id)) ?? s.opsi.map((o) => o.id)
  return {
    id: s.id,
    tipe: s.tipe,
    konteks: s.konteks,
    pertanyaan: s.pertanyaan,
    gambar: s.gambar.map(gambar),
    opsi:
      s.tipe === 'isian'
        ? []
        : urut.map((id) => {
            const o = peta.get(id)!
            return { id: o.id, teks: o.teks, gambar: o.gambar ? gambar(o.gambar) : null }
          }),
    jumlahKosong: s.tipe === 'isian' ? hitungKosong(s.pertanyaan) : 0,
  }
}
