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

export const MUTASI = {
  e: { nama: 'Emas', kali: 2, bobot: 60 },
  k: { nama: 'Kristal', kali: 3, bobot: 25 },
  p: { nama: 'Pelangi', kali: 5, bobot: 12 },
  b: { nama: 'Bintang', kali: 10, bobot: 3 },
} as const
export type HurufMutasi = keyof typeof MUTASI
const DAFTAR_MUTASI = Object.entries(MUTASI) as [HurufMutasi, (typeof MUTASI)[HurufMutasi]][]
const TOTAL_BOBOT = DAFTAR_MUTASI.reduce((n, [, m]) => n + m.bobot, 0)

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
