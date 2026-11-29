import type { Hasil } from './soal'

export function acak<T>(daftar: readonly T[], rng: () => number = Math.random): T[] {
  const a = [...daftar]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * Ambil n soal tanpa duplikat dengan prioritas:
 * 1. belum pernah muncul, 2. terakhir salah atau kosong, 3. sisanya.
 * Tiap kelompok diacak, lalu urutan akhirnya diacak lagi.
 */
export function undiSoal(
  ids: readonly string[],
  terakhir: ReadonlyMap<string, Hasil>,
  n: number,
  rng: () => number = Math.random,
): string[] {
  const baru: string[] = []
  const ulang: string[] = []
  const sisa: string[] = []
  for (const id of new Set(ids)) {
    const h = terakhir.get(id)
    if (h === undefined) baru.push(id)
    else if (h === 'benar') sisa.push(id)
    else ulang.push(id)
  }
  const pilih = [...acak(baru, rng), ...acak(ulang, rng), ...acak(sisa, rng)].slice(0, Math.max(0, n))
  return acak(pilih, rng)
}
