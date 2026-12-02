import 'server-only'
import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import { db, pasti } from './db'
import { cekPeran, halamanAwal, type Peran, type Sesi } from './peran'
import { COOKIE_PERANGKAT, COOKIE_SEMENTARA, COOKIE_SESI, opsiCookie, periksaToken, tandaTangan, UMUR_INGAT } from './token'

/**
 * ingat = "Simpan akun di perangkat ini": cookie 30 hari. Tanpanya cookie hilang saat browser ditutup dan token berlaku
 * 3 jam, diperpanjang proxy.ts setiap kali JamTerbangIn dibuka.
 */
export async function buatSesi(u: Sesi, ingat = true) {
  const c = await cookies()
  c.set(COOKIE_SESI, await tandaTangan(u.id, u.role, ingat), opsiCookie(ingat ? UMUR_INGAT : undefined))
  if (ingat) c.delete(COOKIE_SEMENTARA)
  else c.set(COOKIE_SEMENTARA, '1', opsiCookie())
}

export async function hapusSesi() {
  const c = await cookies()
  c.delete(COOKIE_SESI)
  c.delete(COOKIE_SEMENTARA)
}

/** Id perangkat dari cookie jt_perangkat (diberikan proxy.ts), atau null. */
export const idPerangkat = cache(async () => {
  const v = (await cookies()).get(COOKIE_PERANGKAT)?.value
  return v && /^[0-9a-f-]{36}$/.test(v) ? v : null
})

/** Perangkat ini diblokir admin. False jika tabelnya belum ada (migrasi 20261203000000 belum dijalankan). */
export const perangkatDiblokir = cache(async () => {
  const id = await idPerangkat()
  if (!id) return false
  const { data, error } = await db().from('perangkat_blokir').select('perangkat').eq('perangkat', id).maybeSingle()
  return !error && !!data
})

/** Sesi yang sah: akunnya masih ada, disetujui admin, tidak diblokir, dan dari perangkat yang tidak diblokir. */
export const ambilSesi = cache(async (): Promise<Sesi | null> => {
  const token = (await cookies()).get(COOKIE_SESI)?.value
  const id = token ? (await periksaToken(token))?.sub : null
  if (!id) return null
  // select * supaya tetap jalan sebelum kolom diblokir_at dan disetujui_at ada (undefined = belum dimigrasi).
  type Baris = Sesi & { diblokir_at?: string | null; disetujui_at?: string | null }
  const [u, larang] = await Promise.all([
    db()
      .from('users')
      .select('*')
      .eq('id', id)
      .maybeSingle<Baris>()
      .then((r) => pasti<Baris | null>(r)),
    perangkatDiblokir(),
  ])
  if (!u || u.diblokir_at) return null
  // Admin tidak terkena blokir perangkat dan whitelist, supaya tidak bisa terkunci dari aplikasinya sendiri.
  // Peserta yang belum disetujui (termasuk akun lama yang belum mengirim nama asli) keluar dan diminta melengkapinya saat masuk.
  if (u.role !== 'admin' && (larang || u.disetujui_at === null)) return null
  return { id: u.id, username: u.username, role: u.role }
})

/** Untuk halaman: arahkan tamu ke Masuk dan peran lain ke halaman awalnya. */
export async function halamanUntuk(peran: Peran): Promise<Sesi> {
  const s = await ambilSesi()
  const cek = cekPeran(s, peran)
  if (cek === 'masuk') redirect('/')
  if (cek === 'dilarang') redirect(halamanAwal(s!.role))
  return s!
}

export class Dilarang extends Error {}

/** Untuk server action dan route: tolak jika peran tidak sesuai. */
export async function aksiUntuk(peran: Peran): Promise<Sesi> {
  const s = await ambilSesi()
  if (cekPeran(s, peran) !== 'ok') throw new Dilarang('Tidak diizinkan. Masuk dengan akun yang sesuai.')
  return s!
}

/** Untuk halaman yang boleh dibuka admin maupun peserta (menonton duel). */
export async function halamanMasuk(): Promise<Sesi> {
  const s = await ambilSesi()
  if (!s) redirect('/')
  return s
}

/**
 * Info perangkat permintaan ini, dibaca sebelum `after()` (cookies dan headers tidak boleh dibaca di dalamnya).
 * Simpan dengan catatPerangkat; sekali per pasangan akun dan perangkat, terlihat_at diperbarui.
 */
export async function infoPerangkat(userId: string) {
  const [p, h] = await Promise.all([idPerangkat(), headers()])
  return p
    ? { user_id: userId, perangkat: p, ip: h.get('x-forwarded-for')?.split(',')[0].trim() || null, agen: h.get('user-agent')?.slice(0, 200) ?? null }
    : null
}

/** Tabel perangkat belum ada sebelum migrasi 20261203000000: galatnya diabaikan. */
export async function catatPerangkat(info: Awaited<ReturnType<typeof infoPerangkat>>) {
  if (info)
    await db()
      .from('perangkat')
      .upsert({ ...info, terlihat_at: new Date().toISOString() }, { onConflict: 'user_id,perangkat' })
}
