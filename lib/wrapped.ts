// JamTerbangIn Wrapped: rekap setahun seperti Spotify Wrapped. Semua angka dihitung dari try out yang dihitung (minimal
// separuh soal dijawab, sama seperti peringkat dan pangkat), dengan jam dan tanggal menurut zona Asia/Jakarta.
import { lamaMenit } from './format'
import { dihitung, pangkat, type NamaPangkat, type PercobaanSelesai } from './peringkat'

const ZONA = 'Asia/Jakarta'
const fmtJam = new Intl.DateTimeFormat('en-GB', { timeZone: ZONA, hour: '2-digit', hourCycle: 'h23' })
const fmtTanggal = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit' })
const jamWib = (iso: string) => Number(fmtJam.format(new Date(iso)))
const tanggalWib = (iso: string) => fmtTanggal.format(new Date(iso)) // YYYY-MM-DD

/** Wrapped tahun T terbuka 1 Desember T sampai 15 Januari T+1 (WIB). Null jika di luar masa itu. */
export function tahunWrapped(kini: Date): number | null {
  const [t, b, h] = tanggalWib(kini.toISOString()).split('-').map(Number)
  if (b === 12) return t
  if (b === 1 && h <= 15) return t - 1
  return null
}

export const dalamTahun = (iso: string, tahun: number) => tanggalWib(iso).startsWith(`${tahun}-`)

/** Julukan menurut jam favorit (WIB). */
export function julukan(jam: number): { nama: string; teks: string } {
  if (jam >= 4 && jam < 10) return { nama: 'Burung Pagi', teks: 'Kamu terbang sebelum matahari tinggi.' }
  if (jam >= 10 && jam < 15) return { nama: 'Pilot Siang', teks: 'Jam istirahat pun kamu pakai untuk latihan.' }
  if (jam >= 15 && jam < 19) return { nama: 'Pilot Senja', teks: 'Pulang sekolah, langsung lepas landas.' }
  if (jam >= 19) return { nama: 'Burung Malam', teks: 'Langit malam jadi rute favoritmu.' }
  return { nama: 'Burung Hantu', teks: 'Saat yang lain tidur, kamu masih terbang.' }
}

/** Rekor hari beruntun dengan minimal satu try out, dari daftar tanggal YYYY-MM-DD. */
export function rekorBeruntun(tanggal: string[]): number {
  const hari = [...new Set(tanggal)].sort().map((t) => Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10)) / 86_400_000)
  let rekor = 0
  let kini = 0
  hari.forEach((h, i) => {
    kini = i > 0 && h - hari[i - 1] === 1 ? kini + 1 : 1
    rekor = Math.max(rekor, kini)
  })
  return rekor
}

export type DataWrapped = {
  tahun: number
  username: string
  jumlah: number
  menit: number
  dijawab: number
  benar: number
  akurasi: number
  ujian: { judul: string; jumlah: number }[]
  terbaik: { nilai: number; judul: string; tanggal: string; naik: number } | null
  jam: number[]
  jamFavorit: number
  rekor: number
  hariTersibuk: { tanggal: string; jumlah: number }
  bulanTeraktif: number
  endless: number
  duel: { main: number; menang: number }
  pangkat: NamaPangkat
  peringkat: { r: number; dari: number; persen: number } | null
}

/** Rekap satu peserta untuk satu tahun. Null jika tidak ada try out yang dihitung di tahun itu. */
export function susunWrapped(p: {
  tahun: number
  username: string
  userId: string
  percobaan: PercobaanSelesai[]
  judul: Map<string, string>
  semuaMilik: number
  peringkat: { r: number; dari: number } | null
  endless: number
  duel: { main: number; menang: number }
}): DataWrapped | null {
  const tes = p.percobaan
    .filter((a) => a.user_id === p.userId && dihitung(a) && dalamTahun(a.selesai_at!, p.tahun))
    .sort((a, b) => a.selesai_at!.localeCompare(b.selesai_at!))
  if (!tes.length) return null

  const perBank = new Map<string, PercobaanSelesai[]>()
  for (const a of tes) perBank.set(a.bank_id, [...(perBank.get(a.bank_id) ?? []), a])
  const ujian = [...perBank]
    .map(([id, d]) => ({ judul: p.judul.get(id) ?? 'Ujian yang sudah dihapus', jumlah: d.length }))
    .sort((a, b) => b.jumlah - a.jumlah || a.judul.localeCompare(b.judul))

  // Nilai tertinggi (yang lebih dulu jika sama), dan kenaikannya dari try out pertama di ujian yang sama tahun ini.
  const puncak = tes.reduce((a, b) => ((b.nilai ?? 0) > (a.nilai ?? 0) ? b : a))
  const pertama = perBank.get(puncak.bank_id)![0]

  const jam = Array.from({ length: 24 }, () => 0)
  for (const a of tes) jam[jamWib(a.selesai_at!)]++
  const jamFavorit = jam.indexOf(Math.max(...jam))

  const perHari = new Map<string, number>()
  const perBulan = Array.from({ length: 12 }, () => 0)
  for (const a of tes) {
    const t = tanggalWib(a.selesai_at!)
    perHari.set(t, (perHari.get(t) ?? 0) + 1)
    perBulan[+t.slice(5, 7) - 1]++
  }
  const [tanggalSibuk, jumlahSibuk] = [...perHari].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]

  const benar = tes.reduce((t, a) => t + (a.benar ?? 0), 0)
  const dijawab = tes.reduce((t, a) => t + (a.benar ?? 0) + (a.salah ?? 0), 0)
  return {
    tahun: p.tahun,
    username: p.username,
    jumlah: tes.length,
    menit: tes.reduce((t, a) => t + lamaMenit(a), 0),
    dijawab,
    benar,
    akurasi: dijawab ? Math.round((benar / dijawab) * 100) : 0,
    ujian,
    terbaik: {
      nilai: puncak.nilai ?? 0,
      judul: p.judul.get(puncak.bank_id) ?? 'Ujian',
      tanggal: puncak.selesai_at!,
      naik: Math.max(0, (puncak.nilai ?? 0) - (pertama.nilai ?? 0)),
    },
    jam,
    jamFavorit,
    rekor: rekorBeruntun([...perHari.keys()]),
    hariTersibuk: { tanggal: tanggalSibuk, jumlah: jumlahSibuk },
    bulanTeraktif: perBulan.indexOf(Math.max(...perBulan)),
    endless: p.endless,
    duel: p.duel,
    pangkat: pangkat(p.semuaMilik).nama,
    peringkat: p.peringkat ? { ...p.peringkat, persen: Math.max(1, Math.ceil((p.peringkat.r / p.peringkat.dari) * 100)) } : null,
  }
}

export const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
