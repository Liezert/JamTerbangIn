import { lamaMenit } from './format'

export type PercobaanSelesai = {
  id: string
  user_id: string
  bank_id: string
  nomor_percobaan: number
  mulai_at: string
  selesai_at: string | null
  nilai: number | null
  benar: number | null
  salah: number | null
  kosong: number | null
}

/**
 * Try out dihitung untuk peringkat dan profil hanya jika sudah dikumpulkan dan minimal separuh soalnya dijawab,
 * supaya peringkat tidak bisa dinaikkan dengan mengumpulkan tes kosong berulang kali.
 */
export function dihitung(a: Pick<PercobaanSelesai, 'selesai_at' | 'benar' | 'salah' | 'kosong'>): boolean {
  if (!a.selesai_at) return false
  const dijawab = (a.benar ?? 0) + (a.salah ?? 0)
  const total = dijawab + (a.kosong ?? 0)
  return total > 0 && dijawab * 2 >= total
}

export type BarisPeringkat = { user_id: string; username: string; jumlah: number; menit: number; tercapai: string; peringkat: number }

/**
 * Urut menurut jumlah try out. Jumlah sama berbagi nomor peringkat (1, 1, 3) dan diurutkan menurut siapa yang lebih dulu
 * mencapai jumlah itu. Peserta tanpa try out yang dihitung tidak ditampilkan.
 */
export function susunPeringkat(percobaan: PercobaanSelesai[], akun: { id: string; username: string }[]): BarisPeringkat[] {
  const nama = new Map(akun.map((u) => [u.id, u.username]))
  const per = new Map<string, { jumlah: number; menit: number; tercapai: string }>()
  for (const a of percobaan) {
    if (!dihitung(a) || !nama.has(a.user_id)) continue
    const r = per.get(a.user_id) ?? { jumlah: 0, menit: 0, tercapai: '' }
    r.jumlah++
    r.menit += lamaMenit(a)
    if (a.selesai_at! > r.tercapai) r.tercapai = a.selesai_at!
    per.set(a.user_id, r)
  }
  const urut = [...per]
    .map(([user_id, r]) => ({ user_id, username: nama.get(user_id)!, ...r, peringkat: 0 }))
    .sort((a, b) => b.jumlah - a.jumlah || a.tercapai.localeCompare(b.tercapai) || a.username.localeCompare(b.username))
  urut.forEach((r, i) => (r.peringkat = i > 0 && urut[i - 1].jumlah === r.jumlah ? urut[i - 1].peringkat : i + 1))
  return urut
}

export type SkorEndless = { user_id: string; skor: number; dijawab: number; skor_at: string | null }
export type BarisEndless = { user_id: string; username: string; skor: number; dijawab: number; tercapai: string; peringkat: number }

/**
 * Peringkat Endless satu bank soal: skor terbaik tiap peserta (permainan yang masih berjalan ikut dihitung karena skornya
 * hanya bisa naik). Skor sama berbagi peringkat dan diurutkan menurut siapa yang lebih dulu mencapainya.
 */
export function susunPeringkatEndless(daftar: SkorEndless[], akun: { id: string; username: string }[]): BarisEndless[] {
  const nama = new Map(akun.map((u) => [u.id, u.username]))
  const terbaik = new Map<string, SkorEndless>()
  for (const r of daftar) {
    if (r.skor < 1 || !r.skor_at || !nama.has(r.user_id)) continue
    const lama = terbaik.get(r.user_id)
    if (!lama || r.skor > lama.skor || (r.skor === lama.skor && r.skor_at < lama.skor_at!)) terbaik.set(r.user_id, r)
  }
  const urut = [...terbaik.values()]
    .map((r) => ({ user_id: r.user_id, username: nama.get(r.user_id)!, skor: r.skor, dijawab: r.dijawab, tercapai: r.skor_at!, peringkat: 0 }))
    .sort((a, b) => b.skor - a.skor || a.tercapai.localeCompare(b.tercapai) || a.username.localeCompare(b.username))
  urut.forEach((r, i) => (r.peringkat = i > 0 && urut[i - 1].skor === r.skor ? urut[i - 1].peringkat : i + 1))
  return urut
}

/** Berapa try out lagi agar menyamai peserta tepat di atas (dan berbagi peringkatnya). */
export function targetNaik(daftar: BarisPeringkat[], userId: string): { kurang: number; peringkat: number } | null {
  const saya = daftar.find((r) => r.user_id === userId)
  if (!saya || saya.peringkat === 1) return null
  const atas = daftar.filter((r) => r.jumlah > saya.jumlah).at(-1)!
  return { kurang: atas.jumlah - saya.jumlah, peringkat: atas.peringkat }
}

/** Pangkat menurut jumlah try out yang dihitung, seperti tier di game kompetitif. */
export const PANGKAT = [
  { nama: 'Bronze', mulai: 0 },
  { nama: 'Silver', mulai: 5 },
  { nama: 'Gold', mulai: 15 },
  { nama: 'Platinum', mulai: 30 },
  { nama: 'Diamond', mulai: 50 },
  { nama: 'Mythical', mulai: 80 },
] as const

export type NamaPangkat = (typeof PANGKAT)[number]['nama']

/** Pangkat sekarang, sisa try out ke pangkat berikutnya, dan kemajuan (0-100) di dalam pangkat sekarang. */
export function pangkat(jumlah: number) {
  const i = PANGKAT.findLastIndex((p) => jumlah >= p.mulai)
  const kini = PANGKAT[i]
  const berikut = PANGKAT[i + 1]
  return {
    nama: kini.nama as NamaPangkat,
    berikut: berikut ? { nama: berikut.nama as NamaPangkat, kurang: berikut.mulai - jumlah } : null,
    kemajuan: berikut ? Math.floor(((jumlah - kini.mulai) / (berikut.mulai - kini.mulai)) * 100) : 100,
  }
}
