import { NextResponse, type NextRequest } from 'next/server'
import { COOKIE_PERANGKAT, COOKIE_SEMENTARA, COOKIE_SESI, opsiCookie, periksaToken, SEGARKAN_SETELAH, tandaTangan } from './lib/token'

const DUA_TAHUN = 60 * 60 * 24 * 730

/**
 * Hanya berjalan untuk dua keadaan (lihat matcher), jadi sebagian besar permintaan tidak melewatinya:
 * 1. Perangkat belum punya cookie jt_perangkat: beri id acak supaya admin bisa memblokir perangkat.
 * 2. Sesi tanpa "Simpan akun": perpanjang 3 jam setiap kali JamTerbangIn dibuka; setelah 3 jam diam, token kedaluwarsa.
 */
export async function proxy(req: NextRequest) {
  const res = NextResponse.next()
  if (!req.cookies.has(COOKIE_PERANGKAT)) res.cookies.set(COOKIE_PERANGKAT, crypto.randomUUID(), opsiCookie(DUA_TAHUN))
  if (req.cookies.has(COOKIE_SEMENTARA)) {
    const token = req.cookies.get(COOKIE_SESI)?.value
    const isi = token ? await periksaToken(token) : null
    if (!isi?.sm) {
      res.cookies.delete(COOKIE_SEMENTARA)
      if (token && !isi) res.cookies.delete(COOKIE_SESI)
    } else if (Date.now() / 1000 - (isi.iat ?? 0) > SEGARKAN_SETELAH) {
      // Cookie sesi (tanpa maxAge) ikut hilang saat browser ditutup; masa berlaku token yang membatasi 3 jam.
      res.cookies.set(COOKIE_SESI, await tandaTangan(isi.sub!, isi.role, false), opsiCookie())
    }
  }
  return res
}

// Nilai matcher harus literal supaya terbaca saat build.
export const config = {
  matcher: [
    { source: '/((?!_next/static|_next/image|favicon.ico).*)', missing: [{ type: 'cookie', key: 'jt_perangkat' }] },
    { source: '/((?!_next/static|_next/image|favicon.ico).*)', has: [{ type: 'cookie', key: 'jt_sementara' }] },
  ],
}
