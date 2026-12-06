import 'server-only'
import { db, pasti, semua, urlGambar } from './db'
import { batasSoal, langkah, lewatWaktu, type HasilLatihan, type KeadaanEndless, type Permainan, type Umpan } from './endless'
import { KOLOM_SOAL, POLA_UUID, TENGGANG_MS } from './percobaan'
import { susunPeringkatEndless, type SkorEndless } from './peringkat'
import { soalPublik, type Soal } from './soal'
import { acak } from './undian'

/** Tabel endless belum ada (migrasi 20261202000000 belum dijalankan). */
export const belumDimigrasi = (e: { code?: string } | null) => e?.code === 'PGRST205' || e?.code === '42P01'

export async function permainanMilik(id: string, userId: string): Promise<Permainan | null> {
  if (!POLA_UUID.test(id)) return null
  const p = pasti(await db().from('endless').select('*').eq('id', id).maybeSingle<Permainan>())
  return p && p.user_id === userId ? p : null
}

/** Permainan yang masih berjalan di bank ini. Undefined jika tabelnya belum ada. */
export async function permainanAktif(userId: string, bankId: string): Promise<Permainan | null | undefined> {
  const r = await db().from('endless').select('*').eq('user_id', userId).eq('bank_id', bankId).is('selesai_at', null).maybeSingle<Permainan>()
  if (belumDimigrasi(r.error)) return undefined
  return pasti(r)
}

/**
 * Peringkat Endless satu bank soal. Null jika tabelnya belum ada.
 * ponytail: dihitung dari semua permainan setiap kali dibuka; pindahkan ke view SQL jika permainan sudah puluhan ribu.
 */
export async function muatPeringkatEndless(bankId: string) {
  const cek = await db().from('endless').select('id').limit(1)
  if (belumDimigrasi(cek.error)) return null
  const [akun, skor] = await Promise.all([
    semua<{ id: string; username: string }>((a, b) =>
      db().from('users').select('id,username').eq('role', 'peserta').is('diblokir_at', null).not('disetujui_at', 'is', null).order('id').range(a, b),
    ),
    semua<SkorEndless>((a, b) =>
      db().from('endless').select('user_id,skor,dijawab,skor_at').eq('bank_id', bankId).gt('skor', 0).order('id').range(a, b),
    ),
  ])
  return susunPeringkatEndless(skor, akun)
}

/** Skor Endless terbaik peserta di bank ini. Undefined jika tabelnya belum ada. */
export async function skorTerbaik(userId: string, bankId: string): Promise<number | null | undefined> {
  const r = await db().from('endless').select('skor').eq('user_id', userId).eq('bank_id', bankId).order('skor', { ascending: false }).limit(1)
  if (belumDimigrasi(r.error)) return undefined
  return pasti<{ skor: number }[]>(r)[0]?.skor ?? null
}

export const idBerkunci = (bankId: string) =>
  semua<{ id: string }>((a, b) => db().from('questions').select('id').eq('bank_id', bankId).eq('punya_kunci', true).order('id').range(a, b)).then(
    (r) => r.map((q) => q.id),
  )

export const soalSatu = async (id: string) => pasti(await db().from('questions').select(KOLOM_SOAL).eq('id', id).maybeSingle<Soal>())

/**
 * Selama try out Normal di bank ini berjalan, Praktis dan Endless tidak membuka kunci jawaban,
 * supaya kunci tidak bisa dicontek dari tab lain. Jendelanya sama dengan simpanJawaban (batas_at + tenggang),
 * supaya kunci tidak terbuka selagi jawaban masih diterima.
 */
export async function normalBerjalan(userId: string, bankId: string) {
  const r = pasti<{ id: string }[]>(
    await db()
      .from('attempts')
      .select('id')
      .eq('user_id', userId)
      .eq('bank_id', bankId)
      .is('selesai_at', null)
      .gt('batas_at', new Date(Date.now() - TENGGANG_MS).toISOString())
      .limit(1),
  )
  return r.length > 0
}

export function umpanDari(q: Soal, hasil: HasilLatihan): Umpan {
  const isian = q.tipe === 'isian'
  return { hasil, kunci: isian ? [] : (q.kunci as string[]), diterima: isian ? (q.kunci as string[][]) : [], pembahasan: q.pembahasan }
}

/** Data soal untuk browser (tanpa kunci), opsinya diacak jika soal mengizinkan. */
export function publikAcak(q: Soal) {
  const ids = q.opsi.map((o) => o.id)
  return soalPublik(q, q.acak_opsi ? acak(ids) : ids, urlGambar)
}

export function keadaanDari(p: Permainan, q: Soal | null): KeadaanEndless {
  const hidup = !!q && !!p.soal_mulai_at && !p.selesai_at
  return {
    skor: p.skor,
    dijawab: p.dijawab,
    putaran: p.putaran,
    nomor: p.posisi + 1,
    total: p.urutan.length,
    selesai: !!p.selesai_at,
    soal: hidup ? publikAcak(q) : null,
    batas: hidup ? batasSoal(p) : null,
    kini: Date.now(),
  }
}

/**
 * Ubah permainan hanya jika belum diubah permintaan lain (tombol ditekan dua kali, dua tab).
 * hidup: syarat soal sedang dibuka (true) atau sedang di antara soal (false). Null jika keduluan.
 */
export async function perbarui(p: Permainan, ubah: Partial<Permainan>, hidup: boolean) {
  const q = db().from('endless').update(ubah).eq('id', p.id).eq('posisi', p.posisi).eq('putaran', p.putaran).is('selesai_at', null)
  return pasti(await (hidup ? q.not('soal_mulai_at', 'is', null) : q.is('soal_mulai_at', null)).select('*').maybeSingle<Permainan>())
}

/**
 * Keadaan terbaru saat permainan dibuka. Soal yang waktunya sudah habis (misalnya ditinggal) dicatat habis dan
 * tidak dihitung; soal yang sudah dihapus admin dilewati.
 */
export async function muatPermainan(p: Permainan): Promise<{ p: Permainan; soal: Soal | null; habis?: Soal }> {
  if (p.selesai_at || !p.soal_mulai_at) return { p, soal: null }
  const q = await soalSatu(p.urutan[p.posisi])
  const kini = Date.now()
  const ubah = !q?.punya_kunci ? { posisi: p.posisi + 1, soal_mulai_at: null } : lewatWaktu(p, kini) ? langkah(p, 'habis', kini) : null
  if (!ubah) return { p, soal: q }
  const baru = await perbarui(p, ubah, true)
  if (!baru) return { p: (await permainanMilik(p.id, p.user_id)) ?? p, soal: null }
  return { p: baru, soal: null, habis: q?.punya_kunci ? q : undefined }
}
