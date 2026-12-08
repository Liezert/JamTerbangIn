// E-sertifikat: data pencapaian ditandatangani server (JWS HS256) dan dibawa di tautan, jadi tidak perlu tabel baru dan
// tidak bisa diubah tanpa ketahuan. Isinya potret saat diterbitkan, bukan data yang terus berubah.
import { jwtVerify, SignJWT } from 'jose'
import { PANGKAT, type NamaPangkat } from './peringkat'

export type Sertifikat =
  /** Pangkat: jumlah try out yang dihitung, posisi di peringkat try out dari sekian peserta, tanggal terbit. */
  | { j: 'pangkat'; u: string; p: NamaPangkat; n: number; r: number | null; dari: number; t: string }
  /** Nilai terbaik di satu ujian: judul dan mapel bank, nilai, percobaan ke berapa, tanggal nilai itu dicapai. */
  | { j: 'nilai'; u: string; b: string; m: string; v: number; k: number; t: string }

// Audiens khusus: token sesi menolak token ber-aud, jadi sertifikat tidak pernah bisa dipakai untuk masuk.
const AUD = 'sertifikat'

function rahasia() {
  const s = process.env.SESSION_SECRET
  if (!s || s.length < 32) throw new Error('SESSION_SECRET belum diisi atau kurang dari 32 karakter.')
  return new TextEncoder().encode(s)
}

export const tandatanganiSertifikat = (s: Sertifikat) =>
  new SignJWT({ ...s }).setProtectedHeader({ alg: 'HS256' }).setAudience(AUD).setIssuedAt().sign(rahasia())

/** Isi sertifikat jika tanda tangannya sah dan bentuknya benar; null jika palsu, rusak, atau diubah. */
export async function bacaSertifikat(token: string): Promise<(Sertifikat & { iat: number }) | null> {
  if (token.length > 2000) return null
  try {
    const { payload: x } = await jwtVerify<Record<string, unknown>>(token, rahasia(), { algorithms: ['HS256'], audience: AUD })
    const teks = (v: unknown, n = 200) => typeof v === 'string' && v.length > 0 && v.length <= n
    const angka = (v: unknown) => typeof v === 'number' && Number.isInteger(v) && v >= 0
    if (!teks(x.u, 30) || !teks(x.t, 40) || !angka(x.iat)) return null
    if (x.j === 'pangkat' && PANGKAT.some((p) => p.nama === x.p) && angka(x.n) && angka(x.dari) && (x.r === null || angka(x.r)))
      return x as unknown as Sertifikat & { iat: number }
    if (x.j === 'nilai' && teks(x.b) && typeof x.m === 'string' && angka(x.v) && (x.v as number) <= 100 && angka(x.k))
      return x as unknown as Sertifikat & { iat: number }
    return null
  } catch {
    return null
  }
}

/** Kalimat pencapaian untuk judul halaman, teks alternatif gambar, dan pratinjau tautan. */
export function kalimatSertifikat(s: Sertifikat) {
  return s.j === 'pangkat'
    ? `${s.u} meraih pangkat ${s.p} di JamTerbangIn dengan ${s.n} try out${s.r ? `, peringkat ${s.r} dari ${s.dari} peserta` : ''}.`
    : `${s.u} meraih nilai ${s.v} di try out ${s.b}${s.m && s.m !== s.b ? ` (${s.m})` : ''} di JamTerbangIn.`
}

/** Kode pendek sertifikat (dari tanda tangannya) untuk dicantumkan di gambar dan dicocokkan dengan tautan. */
export const kodeSertifikat = (token: string) => (token.split('.')[2] ?? '').replace(/[-_]/g, '').slice(0, 8).toUpperCase()
