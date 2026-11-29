import 'server-only'
import { jwtVerify, SignJWT } from 'jose'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import { db, pasti } from './db'
import { cekPeran, halamanAwal, type Peran, type Sesi } from './peran'

const NAMA = 'jt_sesi'
const UMUR = 60 * 60 * 24 * 30

function rahasia() {
  const s = process.env.SESSION_SECRET
  if (!s || s.length < 32) throw new Error('SESSION_SECRET belum diisi atau kurang dari 32 karakter.')
  return new TextEncoder().encode(s)
}

export async function buatSesi(u: Sesi) {
  const token = await new SignJWT({ role: u.role })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(u.id)
    .setIssuedAt()
    .setExpirationTime(`${UMUR}s`)
    .sign(rahasia())
  ;(await cookies()).set(NAMA, token, { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: UMUR })
}

export async function hapusSesi() {
  ;(await cookies()).delete(NAMA)
}

/** Sesi yang sah dan akunnya masih ada. Akun yang dihapus admin langsung kehilangan akses. */
export const ambilSesi = cache(async (): Promise<Sesi | null> => {
  const token = (await cookies()).get(NAMA)?.value
  if (!token) return null
  let id: string | undefined
  try {
    id = (await jwtVerify(token, rahasia(), { algorithms: ['HS256'] })).payload.sub
  } catch {
    return null
  }
  if (!id) return null
  return pasti(await db().from('users').select('id,username,role').eq('id', id).maybeSingle<Sesi>())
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
