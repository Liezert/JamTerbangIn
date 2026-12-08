// Logika peringkat minigame yang murni, dipakai di server dan di browser selama bermain.

export type BarisPapan = { user_id: string; username: string; skor: number }

/**
 * Peserta terdekat di atas skor ini dan berapa lagi untuk melewatinya. Skor sama belum melewati, karena yang lebih dulu
 * mencapainya tetap di atas. Diri sendiri tidak dihitung. Null jika sudah memimpin.
 */
export function sasaranBerikut(daftar: readonly BarisPapan[], userId: string, skor: number): { username: string; kurang: number } | null {
  const atas = daftar.filter((r) => r.user_id !== userId && r.skor >= skor)
  const t = atas.reduce<BarisPapan | null>((m, r) => (!m || r.skor < m.skor ? r : m), null)
  return t ? { username: t.username, kurang: t.skor - skor + 1 } : null
}

/** Peserta yang baru saja terlewati saat skor naik dari lama ke baru. */
export const terlewati = (daftar: readonly BarisPapan[], userId: string, lama: number, baru: number) =>
  daftar.filter((r) => r.user_id !== userId && r.skor >= lama && r.skor < baru).map((r) => r.username)

/** Poin Ular untuk tiap soal apel yang terjawab benar. */
export const POIN_ULAR = 10
