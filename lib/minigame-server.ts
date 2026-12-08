import 'server-only'
import { db, pasti, semua } from './db'
import { batasSoal, DETIK_BAWAAN, lewatWaktu } from './endless'
import { belumDimigrasi, publikAcak, soalSatu } from './endless-server'
import { hargaJual, type Rekor } from './kebun'
import { KOLOM_SOAL, POLA_UUID, TENGGANG_MS } from './percobaan'
import { susunPeringkatEndless, type BarisEndless, type SkorEndless } from './peringkat'
import type { Soal, SoalPublik } from './soal'

export { belumDimigrasi }

type BankMain = { id: string; detik_per_soal: number | null; papan_simbol: boolean }

/** Bank siap yang boleh membuka soal untuk peserta ini: bank dengan try out Normal yang sedang berjalan dilewati. */
async function bankTerbuka(userId: string) {
  const [banks, jalan] = await Promise.all([
    db()
      .from('banks')
      .select('id,detik_per_soal,papan_simbol')
      .eq('status', 'siap')
      .then((r) => pasti<BankMain[]>(r)),
    db()
      .from('attempts')
      .select('bank_id')
      .eq('user_id', userId)
      .is('selesai_at', null)
      .gt('batas_at', new Date(Date.now() - TENGGANG_MS).toISOString())
      .then((r) => new Set(pasti<{ bank_id: string }[]>(r).map((a) => a.bank_id))),
  ])
  return banks.filter((b) => !jalan.has(b.id))
}

/**
 * Satu soal berkunci acak dari semua bank siap (bank baru otomatis ikut). Soal sebelumnya tidak langsung terulang.
 * ponytail: memuat semua ID soal tiap kali; simpan daftarnya jika soal sudah puluhan ribu.
 */
export async function soalAcak(userId: string, kecuali?: string | null): Promise<{ q: Soal; bank: BankMain } | null> {
  const banks = await bankTerbuka(userId)
  if (!banks.length) return null
  const ids = await semua<{ id: string; bank_id: string }>((a, b) =>
    db()
      .from('questions')
      .select('id,bank_id')
      .in(
        'bank_id',
        banks.map((x) => x.id),
      )
      .eq('punya_kunci', true)
      .order('id')
      .range(a, b),
  )
  const pilihan = ids.length > 1 ? ids.filter((x) => x.id !== kecuali) : ids
  if (!pilihan.length) return null
  const satu = pilihan[Math.floor(Math.random() * pilihan.length)]
  const q = pasti(await db().from('questions').select(KOLOM_SOAL).eq('id', satu.id).maybeSingle<Soal>())
  return q ? { q, bank: banks.find((b) => b.id === satu.bank_id)! } : null
}

export const detikDari = (bank: BankMain) => bank.detik_per_soal ?? DETIK_BAWAAN

/** Soal yang sedang terbuka di minigame ini, beserta pengaturan banknya. Null jika soalnya sudah dihapus. */
export async function soalTerbuka(id: string | null) {
  if (!id) return null
  const q = await soalSatu(id)
  if (!q?.punya_kunci) return null
  const bank = pasti(
    await db().from('banks').select('id,detik_per_soal,papan_simbol,status').eq('id', q.bank_id).maybeSingle<BankMain & { status: string }>(),
  )
  return bank?.status === 'siap' ? { q, bank } : null
}

/** Yang perlu diketahui browser tentang soal yang sedang terbuka. */
export type SoalMain = { soal: SoalPublik; batas: number; kini: number; papanSimbol: boolean } | null

type Waktu = { soal_id: string | null; soal_mulai_at: string | null; detik_per_soal: number }
type Terbuka = { q: Soal; bank: BankMain } | null
export const soalMain = (w: Waktu, t: Terbuka): SoalMain =>
  t && w.soal_mulai_at ? { soal: publikAcak(t.q), batas: batasSoal(w)!, kini: Date.now(), papanSimbol: t.bank.papan_simbol } : null
export const habisWaktu = (w: Waktu) => !!w.soal_id && lewatWaktu(w, Date.now())

/** Soal ini sedang terbuka di Kebun atau permainan Ular peserta, jadi kuncinya tidak boleh dibuka di mode Praktis. */
export async function terbukaDiMinigame(userId: string, questionId: string) {
  const [k, u] = await Promise.all([
    db().from('kebun').select('user_id').eq('user_id', userId).eq('soal_id', questionId).limit(1),
    db().from('ular').select('id').eq('user_id', userId).eq('soal_id', questionId).is('selesai_at', null).limit(1),
  ])
  return !!k.data?.length || !!u.data?.length
}

// ---------- Kebun ----------

export type Kebun = Waktu & {
  user_id: string
  koin: number
  koin_total: number
  koin_at: string | null
  untung: number
  kali: number
  biji: number | null
  batang: string
  rekor: Rekor
  versi: number
}

/** Kebun peserta; dibuat saat pertama dibuka. Undefined jika tabelnya belum ada. */
export async function kebunMilik(userId: string): Promise<Kebun | undefined> {
  const r = await db().from('kebun').select('*').eq('user_id', userId).maybeSingle<Kebun>()
  if (belumDimigrasi(r.error)) return undefined
  const ada = pasti(r)
  if (ada) return ada
  await db().from('kebun').upsert({ user_id: userId }, { onConflict: 'user_id', ignoreDuplicates: true })
  return pasti<Kebun>(await db().from('kebun').select('*').eq('user_id', userId).single<Kebun>())
}

/** Ubah kebun hanya jika belum diubah permintaan lain. Null jika keduluan. */
export async function perbaruiKebun(k: Kebun, ubah: Partial<Kebun>) {
  return pasti(
    await db()
      .from('kebun')
      .update({ ...ubah, versi: k.versi + 1 })
      .eq('user_id', k.user_id)
      .eq('versi', k.versi)
      .select('*')
      .maybeSingle<Kebun>(),
  )
}

export type KeadaanKebun = {
  koin: number
  koinTotal: number
  untung: number
  kali: number
  biji: number | null
  batang: string
  harga: number
  rekor: Rekor
  main: SoalMain
}

export const keadaanKebun = (k: Kebun, t: Terbuka): KeadaanKebun => ({
  koin: Number(k.koin),
  koinTotal: Number(k.koin_total),
  untung: k.untung,
  kali: k.kali,
  biji: k.biji,
  batang: k.batang,
  harga: k.biji === null ? 0 : hargaJual(k.biji, k.batang, k.kali),
  rekor: k.rekor,
  main: soalMain(k, t),
})

// ---------- Ular ----------

export type Ular = Waktu & {
  id: string
  user_id: string
  skor: number
  apel: number
  skor_at: string | null
  mulai_at: string
  selesai_at: string | null
}

export async function ularMilik(id: string, userId: string): Promise<Ular | null> {
  if (!POLA_UUID.test(id)) return null
  const u = pasti(await db().from('ular').select('*').eq('id', id).maybeSingle<Ular>())
  return u && u.user_id === userId ? u : null
}

/** Ubah permainan hanya jika soal yang terbuka dan skornya belum diubah permintaan lain. */
export async function perbaruiUlar(u: Ular, ubah: Partial<Ular>) {
  const q = db().from('ular').update(ubah).eq('id', u.id).eq('apel', u.apel).is('selesai_at', null)
  return pasti(await (u.soal_id ? q.eq('soal_id', u.soal_id) : q.is('soal_id', null)).select('*').maybeSingle<Ular>())
}

// ---------- Peringkat ----------

const akunPeserta = () =>
  semua<{ id: string; username: string }>((a, b) =>
    db().from('users').select('id,username').eq('role', 'peserta').is('diblokir_at', null).not('disetujui_at', 'is', null).order('id').range(a, b),
  )

/** Peringkat Ular: skor terbaik tiap peserta. Null jika tabelnya belum ada. */
export async function papanUlar(): Promise<BarisEndless[] | null> {
  const cek = await db().from('ular').select('id').limit(1)
  if (belumDimigrasi(cek.error)) return null
  const [akun, skor] = await Promise.all([
    akunPeserta(),
    semua<SkorEndless>((a, b) => db().from('ular').select('user_id,skor,dijawab:apel,skor_at').gt('skor', 0).order('id').range(a, b)),
  ])
  return susunPeringkatEndless(skor, akun)
}

/** Peringkat Kebun: total koin panen, dan pohon tertinggi untuk tiap biji. Null jika tabelnya belum ada. */
export async function papanKebun(jumlahBiji: number): Promise<{ koin: BarisEndless[]; pohon: BarisEndless[][] } | null> {
  const cek = await db().from('kebun').select('user_id').limit(1)
  if (belumDimigrasi(cek.error)) return null
  const [akun, baris] = await Promise.all([
    akunPeserta(),
    semua<Pick<Kebun, 'user_id' | 'koin_total' | 'koin_at' | 'rekor'>>((a, b) =>
      db().from('kebun').select('user_id,koin_total,koin_at,rekor').order('user_id').range(a, b),
    ),
  ])
  const koin = susunPeringkatEndless(
    baris.map((r) => ({ user_id: r.user_id, skor: Number(r.koin_total), dijawab: 0, skor_at: r.koin_at })),
    akun,
  )
  const pohon = Array.from({ length: jumlahBiji }, (_, i) =>
    susunPeringkatEndless(
      baris.flatMap((r) => (r.rekor[i] ? [{ user_id: r.user_id, skor: r.rekor[i][0], dijawab: 0, skor_at: r.rekor[i][1] }] : [])),
      akun,
    ),
  )
  return { koin, pohon }
}

/**
 * Kebun dengan soal terbuka yang sudah diperiksa: waktu habis saat ditinggal berarti tersambar petir (seperti jawaban
 * salah); soal yang dihapus admin ditutup tanpa hukuman.
 */
export async function segarkanKebun(k: Kebun): Promise<{ k: Kebun; t: Terbuka; habis?: Soal }> {
  if (!k.soal_id) return { k, t: null }
  const t = await soalTerbuka(k.soal_id)
  if (t && !habisWaktu(k)) return { k, t }
  const baru = await perbaruiKebun(k, { soal_id: null, soal_mulai_at: null, ...(t ? { batang: '' } : {}) })
  return { k: baru ?? (await kebunMilik(k.user_id))!, t: null, habis: t && baru ? t.q : undefined }
}
