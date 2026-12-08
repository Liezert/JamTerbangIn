// Aturan minigame Kebun yang murni (tanpa database), dipakai server dan diuji langsung.

/** Biji di toko. tumbuh: batang baru tiap jawaban benar. nilai: koin per batang saat dijual (sebelum mutasi dan pengali). */
export const BIJI = [
  { nama: 'Kacang', harga: 0, tumbuh: 1, nilai: 2 },
  { nama: 'Bunga Matahari', harga: 100, tumbuh: 2, nilai: 4 },
  { nama: 'Bambu', harga: 1_000, tumbuh: 3, nilai: 12 },
  { nama: 'Beringin', harga: 10_000, tumbuh: 5, nilai: 45 },
  { nama: 'Sakura', harga: 100_000, tumbuh: 8, nilai: 170 },
  { nama: 'Pohon Langit', harga: 1_000_000, tumbuh: 12, nilai: 700 },
] as const

/** Pengali koin. Harganya 10 kali harga biji setingkat (biji gratis dihitung 1), karena pengali paling menentukan. */
export const KALI = [
  { kali: 1, harga: 0 },
  { kali: 1.5, harga: 10 },
  { kali: 2, harga: 1_000 },
  { kali: 3, harga: 10_000 },
  { kali: 5, harga: 100_000 },
  { kali: 8, harga: 1_000_000 },
  { kali: 13, harga: 10_000_000 },
] as const

/** Peluang tiap batang baru bermutasi. */
export const UNTUNG = [
  { peluang: 0.05, harga: 0 },
  { peluang: 0.08, harga: 50 },
  { peluang: 0.12, harga: 500 },
  { peluang: 0.17, harga: 5_000 },
  { peluang: 0.23, harga: 50_000 },
  { peluang: 0.3, harga: 500_000 },
] as const

/** Tingkat kelangkaan mutasi, dari yang paling sering. */
export const RARITAS = {
  umum: { nama: 'Umum', warna: '#b6bfcd' },
  langka: { nama: 'Langka', warna: '#5aa4ff' },
  epik: { nama: 'Epik', warna: '#a78bfa' },
  legendaris: { nama: 'Legendaris', warna: '#ff8c42' },
  mitos: { nama: 'Mitos', warna: '#ff5fa2' },
} as const
export type Raritas = keyof typeof RARITAS

/**
 * Mutasi batang, dari yang paling sering. bobot: peluang relatif saat batang bermutasi (jumlahnya 100).
 * Huruf e, k, p, b sudah tersimpan di pohon pemain sejak rilis pertama, jadi jangan diganti.
 */
export const MUTASI = {
  w: { nama: 'Embun', kali: 1.5, bobot: 40, raritas: 'umum', warna: '#bfefff' },
  e: { nama: 'Emas', kali: 2, bobot: 25, raritas: 'langka', warna: '#ffd23f' },
  f: { nama: 'Beku', kali: 2.5, bobot: 15, raritas: 'langka', warna: '#6fa8ff' },
  k: { nama: 'Kristal', kali: 3, bobot: 10, raritas: 'epik', warna: '#5ff0d8' },
  m: { nama: 'Bulan', kali: 4, bobot: 5, raritas: 'epik', warna: '#c8b8ff' },
  p: { nama: 'Pelangi', kali: 5, bobot: 4, raritas: 'legendaris', warna: '#ff5fa2' },
  b: { nama: 'Bintang', kali: 10, bobot: 1, raritas: 'mitos', warna: '#fff3a0' },
} as const satisfies Record<string, { nama: string; kali: number; bobot: number; raritas: Raritas; warna: string }>
export type HurufMutasi = keyof typeof MUTASI
const DAFTAR_MUTASI = Object.entries(MUTASI) as [HurufMutasi, (typeof MUTASI)[HurufMutasi]][]
const TOTAL_BOBOT = DAFTAR_MUTASI.reduce((n, [, m]) => n + m.bobot, 0)
const URUT_RARITAS = Object.keys(RARITAS) as Raritas[]

/** Peluang satu batang baru mendapat mutasi ini, pada tingkat keberuntungan tertentu. */
export const peluangMutasi = (h: HurufMutasi, peluang: number) => (peluang * MUTASI[h].bobot) / TOTAL_BOBOT

/** Jumlah tiap mutasi di batang, dari yang paling langka. */
export function hitungMutasi(batang: string): [HurufMutasi, number][] {
  const n = new Map<HurufMutasi, number>()
  for (const c of batang) if (c in MUTASI) n.set(c as HurufMutasi, (n.get(c as HurufMutasi) ?? 0) + 1)
  return DAFTAR_MUTASI.filter(([h]) => n.has(h))
    .reverse()
    .map(([h]) => [h, n.get(h)!])
}

/** Mutasi paling langka di batang, untuk warna kabar dan suara. */
export function mutasiTerlangka(batang: string): HurufMutasi | null {
  return hitungMutasi(batang)[0]?.[0] ?? null
}

export const tingkatRaritas = (r: Raritas) => URUT_RARITAS.indexOf(r)

/** Batang baru setelah jawaban benar: n huruf, masing-masing '.' atau huruf mutasi. */
export function batangBaru(n: number, peluang: number, rng: () => number = Math.random): string {
  let hasil = ''
  for (let i = 0; i < n; i++) {
    if (rng() >= peluang) {
      hasil += '.'
      continue
    }
    let r = rng() * TOTAL_BOBOT
    const m = DAFTAR_MUTASI.find(([, x]) => (r -= x.bobot) < 0) ?? DAFTAR_MUTASI[0]
    hasil += m[0]
  }
  return hasil
}

/**
 * Harga jual pohon. Makin tinggi pohon, makin besar bonusnya (+10% tiap batang), supaya menunda panen sepadan dengan
 * risiko tersambar petir.
 */
export function hargaJual(biji: number, batang: string, kali: number): number {
  const b = BIJI[biji]
  if (!b || !batang) return 0
  const dasar = [...batang].reduce((n, c) => n + b.nilai * (MUTASI[c as HurufMutasi]?.kali ?? 1), 0)
  return Math.floor(dasar * (1 + batang.length / 10) * (KALI[kali]?.kali ?? 1))
}

export type Rekor = Record<string, [number, string]>

/** Rekor pohon tertinggi per biji, diperbarui hanya jika tinggi baru melampauinya. */
export function catatRekor(rekor: Rekor, biji: number, tinggi: number, kini: string): Rekor {
  const lama = rekor[biji]
  return lama && lama[0] >= tinggi ? rekor : { ...rekor, [biji]: [tinggi, kini] }
}

export const formatKoin = (n: number) => n.toLocaleString('id-ID')
