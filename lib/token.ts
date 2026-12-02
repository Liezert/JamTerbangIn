// Token sesi (JWT HS256) yang dipakai lib/sesi.ts dan proxy.ts. Tanpa next/headers supaya bisa dipakai di proxy.
import { jwtVerify, SignJWT } from 'jose'
import type { Peran } from './peran'

export const COOKIE_SESI = 'jt_sesi'
/** Penanda sesi tanpa "Simpan akun": proxy hanya berjalan untuk permintaan yang membawanya. */
export const COOKIE_SEMENTARA = 'jt_sementara'
export const COOKIE_PERANGKAT = 'jt_perangkat'

export const UMUR_INGAT = 60 * 60 * 24 * 30
/** Sesi tanpa "Simpan akun" berakhir setelah 3 jam tidak membuka JamTerbangIn. */
export const UMUR_SEMENTARA = 60 * 60 * 3
/** Token sesi sementara diperbarui paling sering sekali dalam jeda ini, supaya tidak setiap permintaan. */
export const SEGARKAN_SETELAH = 5 * 60

function rahasia() {
  const s = process.env.SESSION_SECRET
  if (!s || s.length < 32) throw new Error('SESSION_SECRET belum diisi atau kurang dari 32 karakter.')
  return new TextEncoder().encode(s)
}

export const tandaTangan = (sub: string, role: Peran, ingat: boolean) =>
  new SignJWT({ role, ...(ingat ? {} : { sm: 1 }) })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(sub)
    .setIssuedAt()
    .setExpirationTime(`${ingat ? UMUR_INGAT : UMUR_SEMENTARA}s`)
    .sign(rahasia())

export async function periksaToken(token: string) {
  try {
    const { payload } = await jwtVerify<{ role: Peran; sm?: number }>(token, rahasia(), { algorithms: ['HS256'] })
    // Token bertujuan khusus (aud) seperti tokenNama tidak pernah sah sebagai sesi.
    return payload.sub && !payload.aud ? payload : null
  } catch {
    return null
  }
}

/** Token 15 menit untuk mengirim nama asli dari halaman Masuk, setelah kata sandi terbukti benar. Bukan token sesi. */
export const tokenNama = (sub: string) =>
  new SignJWT({}).setProtectedHeader({ alg: 'HS256' }).setSubject(sub).setAudience('nama').setIssuedAt().setExpirationTime('15m').sign(rahasia())

export async function periksaTokenNama(token: string) {
  try {
    return (await jwtVerify(token, rahasia(), { algorithms: ['HS256'], audience: 'nama' })).payload.sub ?? null
  } catch {
    return null
  }
}

export const opsiCookie = (umur?: number) => ({
  httpOnly: true,
  secure: true,
  sameSite: 'lax' as const,
  path: '/',
  ...(umur ? { maxAge: umur } : {}),
})
