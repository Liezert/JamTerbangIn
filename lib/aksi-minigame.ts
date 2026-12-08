'use server'
import { db, pasti } from './db'
import type { HasilLatihan, Umpan } from './endless'
import { umpanDari } from './endless-server'
import { batangBaru, BIJI, catatRekor, hargaJual, KALI, UNTUNG } from './kebun'
import { POIN_ULAR } from './minigame'
import {
  belumDimigrasi,
  detikDari,
  habisWaktu,
  kebunMilik,
  keadaanKebun,
  perbaruiKebun,
  perbaruiUlar,
  segarkanKebun,
  soalAcak,
  soalMain,
  soalTerbuka,
  ularMilik,
  type KeadaanKebun,
  type SoalMain,
} from './minigame-server'
import { aksiUntuk } from './sesi'
import { jawabanSah, nilaiJawaban, type Soal } from './soal'

const BELUM = 'Minigame belum tersedia. Coba lagi nanti.'
const TANPA_SOAL = 'Belum ada soal yang bisa dibuka. Coba lagi nanti.'
const DIUBAH = 'Soal ini baru saja diubah admin, jadi dilewati.'

/** Nilai jawaban minigame. Jawaban yang tiba setelah batas waktu (plus tenggang) dihitung habis. */
function nilai(w: Parameters<typeof habisWaktu>[0], q: Soal, jawaban: unknown): HasilLatihan | null {
  if (habisWaktu(w)) return 'habis'
  if (!jawabanSah(q, jawaban)) return null
  return nilaiJawaban(q, jawaban)
}

// ---------- Kebun ----------

export type HasilKebun = { keadaan?: KeadaanKebun; umpan?: Umpan; petir?: boolean; baru?: string; terjual?: number; galat?: string }

async function kebunSegar(userId: string) {
  const k = await kebunMilik(userId)
  return k ? segarkanKebun(k) : null
}

async function terbaru(userId: string, galat?: string): Promise<HasilKebun> {
  const m = await kebunSegar(userId)
  return m ? { keadaan: keadaanKebun(m.k, m.t), galat } : { galat: BELUM }
}

/** Beli biji dan tanam di pot yang kosong. */
export async function tanamBiji(i: number): Promise<HasilKebun> {
  const s = await aksiUntuk('peserta')
  const m = await kebunSegar(s.id)
  if (!m) return { galat: BELUM }
  const b = Number.isInteger(i) ? BIJI[i] : undefined
  if (!b) return { galat: 'Biji tidak ditemukan.' }
  const { k } = m
  if (k.biji !== null) return terbaru(s.id, 'Pot masih terisi. Jual tanamanmu dulu.')
  if (k.koin < b.harga) return terbaru(s.id, `Koinmu kurang ${(b.harga - k.koin).toLocaleString('id-ID')}.`)
  const baru = await perbaruiKebun(k, { koin: k.koin - b.harga, biji: i, batang: '' })
  return baru ? { keadaan: keadaanKebun(baru, null) } : terbaru(s.id)
}

/** Siram pohon: buka satu soal acak dari semua bank. Soal yang masih terbuka dikirim lagi. */
export async function siramPohon(): Promise<HasilKebun> {
  const s = await aksiUntuk('peserta')
  const m = await kebunSegar(s.id)
  if (!m) return { galat: BELUM }
  const { k, t } = m
  if (k.biji === null) return terbaru(s.id, 'Tanam biji dulu.')
  if (t) return { keadaan: keadaanKebun(k, t) }
  const pilih = await soalAcak(s.id)
  if (!pilih) return terbaru(s.id, TANPA_SOAL)
  const baru = await perbaruiKebun(k, { soal_id: pilih.q.id, soal_mulai_at: new Date().toISOString(), detik_per_soal: detikDari(pilih.bank) })
  return baru ? { keadaan: keadaanKebun(baru, pilih) } : terbaru(s.id)
}

/** Jawab soal siraman. Benar: pohon tumbuh. Salah, kosong, atau waktu habis: tersambar petir, tinggi kembali 0. */
export async function jawabKebun(questionId: string, jawaban: unknown): Promise<HasilKebun> {
  const s = await aksiUntuk('peserta')
  const k = await kebunMilik(s.id)
  if (!k) return { galat: BELUM }
  if (!k.soal_id || k.soal_id !== questionId) return terbaru(s.id)
  const t = await soalTerbuka(questionId)
  if (!t) {
    await perbaruiKebun(k, { soal_id: null, soal_mulai_at: null })
    return terbaru(s.id, DIUBAH)
  }
  const hasil = nilai(k, t.q, jawaban)
  if (!hasil) return { galat: 'Bentuk jawaban tidak sesuai soal.' }
  const benar = hasil === 'benar'
  const tambah = benar && k.biji !== null ? batangBaru(BIJI[k.biji].tumbuh, UNTUNG[k.untung]?.peluang ?? 0) : ''
  const batang = benar ? k.batang + tambah : ''
  const rekor = benar && k.biji !== null ? catatRekor(k.rekor, k.biji, batang.length, new Date().toISOString()) : k.rekor
  const baru = await perbaruiKebun(k, { soal_id: null, soal_mulai_at: null, batang, rekor })
  if (!baru) return terbaru(s.id)
  return { keadaan: keadaanKebun(baru, null), umpan: umpanDari(t.q, hasil), petir: !benar, baru: tambah }
}

/** Jual pohon: koin masuk, pot kosong lagi. */
export async function jualPohon(): Promise<HasilKebun> {
  const s = await aksiUntuk('peserta')
  const m = await kebunSegar(s.id)
  if (!m) return { galat: BELUM }
  const { k } = m
  if (k.biji === null) return terbaru(s.id, 'Pot masih kosong.')
  if (k.soal_id) return terbaru(s.id, 'Jawab dulu soal yang sedang terbuka.')
  const harga = hargaJual(k.biji, k.batang, k.kali)
  const baru = await perbaruiKebun(k, {
    biji: null,
    batang: '',
    koin: k.koin + harga,
    koin_total: k.koin_total + harga,
    koin_at: harga > 0 ? new Date().toISOString() : k.koin_at,
  })
  return baru ? { keadaan: keadaanKebun(baru, null), terjual: harga } : terbaru(s.id)
}

/** Naikkan keberuntungan (peluang mutasi) atau pengali koin satu tingkat. */
export async function naikkanKebun(jenis: 'untung' | 'kali'): Promise<HasilKebun> {
  const s = await aksiUntuk('peserta')
  if (jenis !== 'untung' && jenis !== 'kali') return { galat: 'Peningkatan tidak ditemukan.' }
  const m = await kebunSegar(s.id)
  if (!m) return { galat: BELUM }
  const { k } = m
  const berikut = (jenis === 'kali' ? KALI : UNTUNG)[k[jenis] + 1]
  if (!berikut) return terbaru(s.id, 'Sudah di tingkat tertinggi.')
  if (k.koin < berikut.harga) return terbaru(s.id, `Koinmu kurang ${(berikut.harga - k.koin).toLocaleString('id-ID')}.`)
  const baru = await perbaruiKebun(k, { [jenis]: k[jenis] + 1, koin: k.koin - berikut.harga })
  return baru ? { keadaan: keadaanKebun(baru, m.t) } : terbaru(s.id)
}

// ---------- Ular ----------

export type HasilUlar = { skor?: number; main?: SoalMain; umpan?: Umpan; galat?: string }

/** Mulai permainan Ular baru. Permainan lama yang belum diakhiri (misalnya tab ditutup) diakhiri dengan skornya. */
export async function mulaiUlar(): Promise<{ id?: string; galat?: string }> {
  const s = await aksiUntuk('peserta')
  const akhiri = await db().from('ular').update({ selesai_at: new Date().toISOString(), soal_id: null }).eq('user_id', s.id).is('selesai_at', null)
  if (belumDimigrasi(akhiri.error)) return { galat: BELUM }
  const { data, error } = await db().from('ular').insert({ user_id: s.id }).select('id').single<{ id: string }>()
  return data && !error ? { id: data.id } : { galat: 'Permainan belum bisa dimulai karena gangguan server. Coba lagi.' }
}

/** Ular memakan apel: buka satu soal acak. Soal lama yang tidak dijawab sampai apel berikutnya dianggap habis. */
export async function makanApel(id: string): Promise<HasilUlar> {
  const s = await aksiUntuk('peserta')
  const u = await ularMilik(id, s.id)
  if (!u || u.selesai_at) return { galat: 'Permainan sudah selesai.' }
  if (u.soal_id && !habisWaktu(u)) {
    const t = await soalTerbuka(u.soal_id)
    if (t) return { skor: u.skor, main: soalMain(u, t) }
  }
  const pilih = await soalAcak(s.id, u.soal_id)
  if (!pilih) return { skor: u.skor, main: null, galat: TANPA_SOAL }
  const baru = await perbaruiUlar(u, {
    soal_id: pilih.q.id,
    soal_mulai_at: new Date().toISOString(),
    detik_per_soal: detikDari(pilih.bank),
    apel: u.apel + 1,
  })
  if (!baru) return { galat: 'Apel ini sudah dimakan dari tab lain. Lanjutkan permainan.' }
  return { skor: baru.skor, main: soalMain(baru, pilih) }
}

/** Jawab soal apel. Benar: tambah poin. */
export async function jawabUlar(id: string, questionId: string, jawaban: unknown): Promise<HasilUlar> {
  const s = await aksiUntuk('peserta')
  const u = await ularMilik(id, s.id)
  if (!u) return { galat: 'Permainan tidak ditemukan.' }
  if (u.selesai_at || u.soal_id !== questionId) return { skor: u.skor }
  const t = await soalTerbuka(questionId)
  if (!t) {
    await perbaruiUlar(u, { soal_id: null, soal_mulai_at: null })
    return { skor: u.skor, galat: DIUBAH }
  }
  const hasil = nilai(u, t.q, jawaban)
  if (!hasil) return { galat: 'Bentuk jawaban tidak sesuai soal.' }
  const benar = hasil === 'benar'
  const baru = await perbaruiUlar(u, {
    soal_id: null,
    soal_mulai_at: null,
    ...(benar ? { skor: u.skor + POIN_ULAR, skor_at: new Date().toISOString() } : {}),
  })
  if (!baru) return { skor: (await ularMilik(id, s.id))?.skor ?? u.skor }
  return { skor: baru.skor, umpan: umpanDari(t.q, hasil) }
}

/** Ular menabrak tembok atau tubuhnya sendiri. */
export async function akhiriUlar(id: string): Promise<{ skor?: number }> {
  const s = await aksiUntuk('peserta')
  const u = await ularMilik(id, s.id)
  if (!u) return {}
  if (!u.selesai_at)
    pasti(await db().from('ular').update({ selesai_at: new Date().toISOString(), soal_id: null }).eq('id', u.id).is('selesai_at', null))
  return { skor: u.skor }
}
