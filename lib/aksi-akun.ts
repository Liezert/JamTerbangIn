'use server'
import bcrypt from 'bcryptjs'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { db, pasti } from './db'
import { halamanAwal, POLA_USERNAME, type Sesi } from './peran'
import { buatSesi, catatPerangkat, hapusSesi, infoPerangkat, perangkatDiblokir } from './sesi'

const PESAN_GAGAL = 'Nama pengguna atau kata sandi salah.'
// Dipakai saat nama pengguna tidak ada, supaya lama prosesnya sama dan tidak membocorkan akun mana yang ada.
const HASH_PALSU = '$2b$10$GZADwrRsIcdaZ.XBcexMEOnVcHf/JsF2u38v0fjry6yozdwi/GWrO'
const JENDELA_MENIT = 15
const BATAS_PER_NAMA = 5
const BATAS_PER_IP = 20

export type StatusMasuk = { galat?: string; username?: string }

const DIBLOKIR = 'Perangkat ini diblokir admin dan tidak bisa dipakai untuk JamTerbangIn.'

async function hitungGagal(kunci: string, sejak: string) {
  const { count, error } = await db().from('login_gagal').select('id', { count: 'exact', head: true }).eq('kunci', kunci).gte('created_at', sejak)
  if (error) throw new Error(`Database: ${error.message}`)
  return count ?? 0
}

export async function masuk(_: StatusMasuk, form: FormData): Promise<StatusMasuk> {
  const username = String(form.get('username') ?? '')
    .trim()
    .toLowerCase()
  const password = String(form.get('password') ?? '')
  const ingat = form.get('ingat') === 'on'
  const ip = (await headers()).get('x-forwarded-for')?.split(',')[0].trim() || 'tanpa-ip'
  const kunciIp = `ip:${ip}`
  const kunciNama = `user:${username}`
  const sejak = new Date(Date.now() - JENDELA_MENIT * 60_000).toISOString()

  const [gagalIp, gagalNama] = await Promise.all([hitungGagal(kunciIp, sejak), hitungGagal(kunciNama, sejak)])
  if (gagalIp >= BATAS_PER_IP || gagalNama >= BATAS_PER_NAMA)
    return { username, galat: `Terlalu banyak percobaan masuk. Tunggu ${JENDELA_MENIT} menit, lalu coba lagi.` }

  const u = pasti(
    await db().from('users').select('*').eq('username', username).maybeSingle<Sesi & { password_hash: string; diblokir_at?: string | null }>(),
  )
  const cocok = await bcrypt.compare(password, u?.password_hash ?? HASH_PALSU)
  if (!u || !cocok) {
    pasti(
      await db()
        .from('login_gagal')
        .insert([{ kunci: kunciIp }, { kunci: kunciNama }]),
    )
    await db()
      .from('login_gagal')
      .delete()
      .lt('created_at', new Date(Date.now() - 86_400_000).toISOString())
    return { username, galat: PESAN_GAGAL }
  }
  await db().from('login_gagal').delete().eq('kunci', kunciNama)
  if (u.diblokir_at) return { username, galat: 'Akun ini diblokir admin.' }
  if (u.role !== 'admin' && (await perangkatDiblokir())) return { username, galat: DIBLOKIR }
  await buatSesi({ id: u.id, username: u.username, role: u.role }, ingat)
  await catatPerangkat(await infoPerangkat(u.id))
  redirect(halamanAwal(u.role))
}

export type StatusDaftar = { galat?: { username?: string; password?: string; ulangi?: string; umum?: string }; username?: string }

export async function daftar(_: StatusDaftar, form: FormData): Promise<StatusDaftar> {
  const username = String(form.get('username') ?? '').trim()
  const password = String(form.get('password') ?? '')
  const ulangi = String(form.get('ulangi') ?? '')
  // Isian jebakan yang tersembunyi dari manusia; bot pengisi form biasanya mengisinya. Pura-pura berhasil.
  if (String(form.get('situs') ?? '') !== '') redirect('/?daftar=berhasil')
  if (await perangkatDiblokir()) return { username, galat: { umum: DIBLOKIR } }
  const galat: NonNullable<StatusDaftar['galat']> = {}
  if (!POLA_USERNAME.test(username)) galat.username = 'Pakai 3 sampai 30 karakter: huruf kecil, angka, atau titik.'
  if (password.length < 8) galat.password = 'Kata sandi minimal 8 karakter.'
  else if (new TextEncoder().encode(password).length > 72) galat.password = 'Kata sandi terlalu panjang, maksimal 72 karakter.'
  if (ulangi !== password) galat.ulangi = 'Kata sandi belum sama. Ketik ulang.'
  if (Object.keys(galat).length) return { galat, username }

  const { error } = await db()
    .from('users')
    .insert({ username, password_hash: await bcrypt.hash(password, 10), role: 'peserta' })
  if (error?.code === '23505') return { username, galat: { username: 'Nama pengguna sudah dipakai. Pilih yang lain.' } }
  if (error) return { username, galat: { umum: 'Akun belum bisa dibuat karena gangguan server. Coba lagi sebentar lagi.' } }
  redirect('/?daftar=berhasil')
}

export async function keluar() {
  await hapusSesi()
  redirect('/')
}
