// Aturan mode Duel yang murni (tanpa database): poin, ELO, matchmaking, waktu habis, dan bot. Dipakai server dan diuji langsung.
import type { SoalPublik } from './soal'

export const SOAL_DUEL = 10
export const ELO_AWAL = 1000
/** Hitung mundur sebelum soal pertama terbuka, supaya kedua pemain mulai bersamaan. */
export const HITUNG_MUNDUR_MS = 5000
/** Setelah selama ini mencari lawan, pemain boleh memilih lawan bot. */
export const BOT_SETELAH_MS = 30_000
/** Jawaban yang dikirim tepat saat waktu soal habis tetap diterima selama jeda jaringan ini. */
export const TENGGANG_MS = 3000
/** Penonton dihitung selama halamannya masih menanyakan keadaan duel dalam jeda ini. */
export const PENONTON_AKTIF_MS = 12_000
/** Tantangan teman yang tidak diterima selama ini kedaluwarsa. */
export const UNDANGAN_MS = 15 * 60_000
/** Satu penonton hanya boleh mengirim satu sorakan setiap jeda ini. */
export const JEDA_SORAKAN_MS = 2500

export type HasilDuel = 'benar' | 'salah' | 'habis'
/** Satu soal yang sudah lewat: hasil, lama menjawab (ms), dan poinnya. */
export type Jejak = { q: string; h: HasilDuel; ms: number; p: number }

export type PemainDuel = {
  duel_id: string
  user_id: string
  urut: number
  elo_awal: number
  elo_ubah: number | null
  posisi: number
  soal_mulai_at: string | null
  poin: number
  benar: number
  jejak: Jejak[]
  menyerah: boolean
}

/** Rencana bot dihitung saat duel dibuat: lama dan benar tidaknya setiap soal. Keadaannya diturunkan dari waktu. */
export type Bot = { nama: string; elo: number; rencana: { ms: number; benar: boolean }[] }

export type Duel = {
  id: string
  bank_id: string
  jenis: 'acak' | 'teman' | 'bot'
  status: 'menunggu' | 'berjalan' | 'selesai' | 'batal'
  detik_per_soal: number
  urutan: string[]
  mulai_at: string | null
  selesai_at: string | null
  dibuat_at: string
  pembuat: string
  pemenang_urut: number | null
  bot: Bot | null
}

/** Benar: 100 poin ditambah bonus cepat sampai 50 (sisa waktu). Salah dan waktu habis: 0. */
export function poinSoal(benar: boolean, ms: number, detik: number) {
  if (!benar) return 0
  const sisa = Math.min(1, Math.max(0, 1 - ms / (detik * 1000)))
  return 100 + Math.round(50 * sisa)
}

/** Peluang menang A atas B menurut rumus Elo catur. Selisih 400 poin = peluang sekitar 91 persen. */
export const harapan = (a: number, b: number) => 1 / (1 + 10 ** ((b - a) / 400))

/** Pemain baru (kurang dari 10 duel) bergerak cepat ke poin aslinya; poin tinggi bergerak lebih pelan. */
export const faktorK = (elo: number, jumlah: number) => (jumlah < 10 ? 40 : elo >= 1800 ? 16 : 24)

/**
 * Perubahan poin duel pemain A. skor: 1 menang, 0,5 seri, 0 kalah. Menang melawan poin yang jauh lebih tinggi
 * memberi banyak poin, menang melawan yang jauh lebih rendah hanya sedikit. Lawan bot memakai separuh faktor.
 */
export function ubahElo(a: { elo: number; jumlah: number }, eloLawan: number, skor: number, faktor = 1) {
  const d = Math.round(faktorK(a.elo, a.jumlah) * faktor * (skor - harapan(a.elo, eloLawan)))
  return Math.max(100 - a.elo, d)
}

/** Selisih poin duel yang masih boleh dipasangkan: 100 di awal, melebar 10 per detik menunggu, paling lebar 400. */
export const jendela = (msMenunggu: number) => Math.min(400, 100 + 10 * Math.floor(Math.max(0, msMenunggu) / 1000))

export const batasSoal = (mulai: string, detik: number) => Date.parse(mulai) + detik * 1000

/**
 * Soal yang waktunya sudah habis (pemain diam atau menutup halaman) dicatat habis satu per satu; soal berikutnya
 * dianggap terbuka tepat saat soal sebelumnya habis. Null jika tidak ada yang berubah.
 */
export function susul(p: Pick<PemainDuel, 'posisi' | 'soal_mulai_at' | 'jejak'>, urutan: readonly string[], detik: number, kini: number) {
  let { posisi, soal_mulai_at } = p
  const jejak = [...p.jejak]
  while (posisi < urutan.length && soal_mulai_at && kini > batasSoal(soal_mulai_at, detik) + TENGGANG_MS) {
    jejak.push({ q: urutan[posisi], h: 'habis', ms: detik * 1000, p: 0 })
    soal_mulai_at = new Date(batasSoal(soal_mulai_at, detik)).toISOString()
    posisi++
  }
  if (posisi === p.posisi) return null
  return { posisi, soal_mulai_at: posisi < urutan.length ? soal_mulai_at : null, jejak }
}

/** Keadaan pemain setelah menjawab soal yang sedang terbuka (habis: waktu habis tanpa jawaban). Soal berikutnya langsung terbuka. */
export function jawab(
  p: Pick<PemainDuel, 'posisi' | 'soal_mulai_at' | 'poin' | 'benar' | 'jejak'>,
  urutan: readonly string[],
  h: HasilDuel,
  detik: number,
  kini: number,
) {
  const benar = h === 'benar'
  const ms = Math.min(detik * 1000, Math.max(0, kini - Date.parse(p.soal_mulai_at!)))
  const poin = poinSoal(benar, ms, detik)
  const posisi = p.posisi + 1
  return {
    posisi,
    soal_mulai_at: posisi < urutan.length ? new Date(kini).toISOString() : null,
    poin: p.poin + poin,
    benar: p.benar + (benar ? 1 : 0),
    jejak: [...p.jejak, { q: urutan[p.posisi], h, ms, p: poin }],
  }
}

/** Keadaan bot pada waktu tertentu, diturunkan dari rencananya. Soal yang lebih lama dari batas waktu dihitung habis. */
export function keadaanBot(bot: Bot, urutan: readonly string[], mulai: string, detik: number, kini: number) {
  let t = Date.parse(mulai)
  const jejak: Jejak[] = []
  for (const [i, r] of bot.rencana.entries()) {
    const habis = r.ms >= detik * 1000
    const ms = habis ? detik * 1000 : r.ms
    if (t + ms > kini) return { posisi: i, soal_mulai_at: new Date(t).toISOString(), ...ringkasJejak(jejak), jejak }
    const benar = r.benar && !habis
    jejak.push({ q: urutan[i], h: habis ? 'habis' : benar ? 'benar' : 'salah', ms, p: poinSoal(benar, ms, detik) })
    t += ms
  }
  return { posisi: bot.rencana.length, soal_mulai_at: null, ...ringkasJejak(jejak), jejak }
}

const ringkasJejak = (j: Jejak[]) => ({ poin: j.reduce((t, x) => t + x.p, 0), benar: j.filter((x) => x.h === 'benar').length })

/** Urutan pemenang: yang menyerah kalah; selain itu poin terbanyak. Null = seri. */
export function pemenang(a: { poin: number; menyerah?: boolean }, b: { poin: number; menyerah?: boolean }): 0 | 1 | null {
  if (a.menyerah !== b.menyerah) return a.menyerah ? 1 : 0
  if (a.poin === b.poin) return null
  return a.poin > b.poin ? 0 : 1
}

/** Bahan rencana bot untuk satu soal: hasil peserta lain di soal itu dan panjang teksnya. */
export type BahanBot = { benar: number; total: number; ms: number[]; panjang: number; tipe: SoalPublik['tipe'] }

/** Angka acak normal baku (Box-Muller). */
function normal(rng: () => number) {
  const u = 1 - rng()
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng())
}

const median = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y)
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2
}

/**
 * Rencana bot yang meniru peserta pada umumnya. Peluang benar = tingkat benar peserta lain di soal itu (dengan
 * anggapan awal 60 persen supaya soal yang jarang dikerjakan tidak ekstrem), digeser sesuai poin bot. Lama menjawab =
 * median lama peserta duel di soal itu jika sudah ada minimal 3, selain itu perkiraan waktu membaca dari panjang teks;
 * keduanya diberi variasi acak supaya tidak terasa seperti mesin.
 */
export function rencanaBot(bahan: BahanBot[], elo: number, detik: number, rng: () => number = Math.random): Bot['rencana'] {
  const geser = (elo - ELO_AWAL) / 250
  const cepat = Math.min(1.3, Math.max(0.7, 1 - (elo - ELO_AWAL) / 4000))
  return bahan.map((x) => {
    const dasar = (x.benar + 2.4) / (x.total + 4)
    const logit = Math.log(dasar / (1 - dasar)) + geser
    const peluang = Math.min(0.97, Math.max(0.05, 1 / (1 + Math.exp(-logit))))
    const kali = x.tipe === 'isian' ? 1.5 : x.tipe === 'kotak_centang' ? 1.25 : 1
    const perkiraan = x.ms.length >= 3 ? median(x.ms) : (3500 + 55 * x.panjang) * kali
    const ms = Math.round(Math.max(1500, Math.min(detik * 1000 * 0.95, perkiraan * cepat)) * Math.exp(0.3 * normal(rng)))
    return { ms, benar: rng() < peluang }
  })
}

/** Angka acak tetap dari teks (mulberry32), supaya urutan opsi soal duel sama setiap kali keadaan diambil ulang. */
export function rngDari(teks: string) {
  let a = [...teks].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 2654435761), 1779033703) >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Satu sisi duel seperti yang dilihat pemain dan penonton. */
export type SisiDuel = {
  nama: string
  foto: string | null
  elo: number
  bot: boolean
  posisi: number
  poin: number
  benar: number
  jejak: HasilDuel[]
  /** Batas waktu soal yang sedang terbuka (ms), atau null. */
  batas: number | null
  selesai: boolean
  menyerah: boolean
  eloUbah: number | null
}

export type Sorakan = { id: number; suara: string; untuk: number; dari: string }

/** Yang dikirim ke browser setiap kali keadaan duel ditanyakan. */
export type KeadaanDuel = {
  id: string
  status: Duel['status']
  jenis: Duel['jenis']
  n: number
  detik: number
  mulai: number | null
  kini: number
  sisi: [SisiDuel | null, SisiDuel | null]
  /** Urutan pemain yang membuka halaman, atau null untuk penonton. */
  saya: 0 | 1 | null
  pemenang: 0 | 1 | null
  penonton: number
  sorakan: Sorakan[]
  /** Kursor sorakan terakhir; kirim balik sebagai `sejak`. */
  kursor: number
  /** Soal yang sedang terbuka untuk pemain ini, hanya dikirim saat diminta. */
  soal?: SoalPublik | null
}
