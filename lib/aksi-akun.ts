'use server'
import bcrypt from 'bcryptjs'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { db, pasti } from './db'
import { halamanAwal, POLA_USERNAME, rapikanNama, type Sesi } from './peran'
import { buatSesi, catatPerangkat, hapusSesi, idPerangkat, infoPerangkat, perangkatDiblokir } from './sesi'
import { periksaTokenNama, tokenNama } from './token'

const PESAN_GAGAL = 'Nama pengguna atau kata sandi salah.'
// Dipakai saat nama pengguna tidak ada, supaya lama prosesnya sama dan tidak membocorkan akun mana yang ada.
const HASH_PALSU = '$2b$10$GZADwrRsIcdaZ.XBcexMEOnVcHf/JsF2u38v0fjry6yozdwi/GWrO'
const JENDELA_MENIT = 15
const BATAS_PER_NAMA = 5
const BATAS_PER_IP = 20

/** token: kata sandi benar tetapi nama asli belum dikirim. menunggu: akun menunggu persetujuan admin. */
export type StatusMasuk = { galat?: string; username?: string; token?: string; menunggu?: boolean }

type Akun = Sesi & { password_hash: string; diblokir_at?: string | null; disetujui_at?: string | null; nama_asli?: string | null }

const DIBLOKIR = 'Perangkat ini diblokir admin dan tidak bisa dipakai untuk JamTerbangIn.'
const SALAH_NAMA = 'Tulis nama aslimu: 2 sampai 60 huruf, tanpa angka.'

async function hitungGagal(kunci: string, sejak: string) {
  const { count, error } = await db().from('login_gagal').select('id', { count: 'exact', head: true }).eq('kunci', kunci).gte('created_at', sejak)
  if (error) throw new Error(`Database: ${error.message}`)
  return count ?? 0
}

export async function masuk(_: StatusMasuk, form: FormData): Promise<StatusMasuk> {
  // Langkah kedua untuk akun tanpa nama asli: form yang sama mengirim token dari langkah pertama.
  if (form.has('token')) return kirimNama(String(form.get('token')), form.get('nama'))
  if (form.has('ulang')) return {}
  const username = String(form.get('username') ?? '')
    .trim()
    .toLowerCase()
  const password = String(form.get('password') ?? '')
  const ingat = form.get('ingat') === 'on'
  const ip = (await headers()).get('x-forwarded-for')?.split(',')[0].trim() || 'tanpa-ip'
  const kunciIp = `ip:${ip}`
  const kunciNama = `user:${username}`
  const perangkat = await idPerangkat()
  const kunciPerangkat = `perangkat:${perangkat}:${username}`
  const sejak = new Date(Date.now() - JENDELA_MENIT * 60_000).toISOString()

  // Semua query jalan apa pun hasilnya, supaya lama proses tidak membocorkan akun mana yang ada.
  const [gagalIp, gagalNama, gagalPerangkat, u, dipakai] = await Promise.all([
    hitungGagal(kunciIp, sejak),
    hitungGagal(kunciNama, sejak),
    perangkat ? hitungGagal(kunciPerangkat, sejak) : 0,
    db()
      .from('users')
      .select('*')
      .eq('username', username)
      .maybeSingle<Akun>()
      .then((r) => pasti<Akun | null>(r)),
    perangkat
      ? db()
          .from('perangkat')
          .select('user_id')
          .eq('perangkat', perangkat)
          .then((r) => (r.data ?? []) as { user_id: string }[])
      : [],
  ])
  // Perangkat yang pernah berhasil masuk ke akun ini punya hitungan sendiri. Orang yang sengaja salah sandi atas nama
  // pengguna ini (misalnya admin) hanya mengunci perangkat asing, bukan pemilik akun di perangkatnya sendiri.
  const dikenal = !!u && dipakai.some((p) => p.user_id === u.id)
  if (dikenal ? gagalPerangkat >= BATAS_PER_NAMA : gagalIp >= BATAS_PER_IP || gagalNama >= BATAS_PER_NAMA)
    return { username, galat: `Terlalu banyak percobaan masuk. Tunggu ${JENDELA_MENIT} menit, lalu coba lagi.` }

  const cocok = await bcrypt.compare(password, u?.password_hash ?? HASH_PALSU)
  if (!u || !cocok) {
    pasti(
      await db()
        .from('login_gagal')
        .insert([{ kunci: kunciIp }, { kunci: kunciNama }, ...(dikenal ? [{ kunci: kunciPerangkat }] : [])]),
    )
    await db()
      .from('login_gagal')
      .delete()
      .lt('created_at', new Date(Date.now() - 86_400_000).toISOString())
    return { username, galat: PESAN_GAGAL }
  }
  await db().from('login_gagal').delete().in('kunci', [kunciNama, kunciPerangkat])
  if (u.diblokir_at) return { username, galat: 'Akun ini diblokir admin.' }
  if (u.role !== 'admin' && (await perangkatDiblokir())) return { username, galat: DIBLOKIR }
  // Whitelist: peserta masuk hanya setelah admin menyetujui. Sebelum migrasi 20261204000000 kolomnya undefined, jadi lolos.
  if (u.role !== 'admin' && u.disetujui_at === null) {
    // Perangkatnya tetap dicatat, supaya admin bisa memblokir perangkat akun bot yang menunggu.
    await catatPerangkat(await infoPerangkat(u.id))
    return u.nama_asli ? { username, menunggu: true } : { username, token: await tokenNama(u.id) }
  }
  await buatSesi({ id: u.id, username: u.username, role: u.role }, ingat)
  await catatPerangkat(await infoPerangkat(u.id))
  redirect(halamanAwal(u.role))
}

export type StatusDaftar = {
  galat?: { nama?: string; username?: string; password?: string; ulangi?: string; umum?: string }
  username?: string
  nama?: string
}

/** Simpan nama asli akun yang menunggu; token membuktikan kata sandinya sudah benar di langkah pertama. */
async function kirimNama(token: string, isian: FormDataEntryValue | null): Promise<StatusMasuk> {
  const id = await periksaTokenNama(token)
  if (!id) return { galat: 'Waktu mengisi nama sudah habis. Masuk lagi.' }
  const nama = rapikanNama(isian)
  if (!nama) return { token, galat: SALAH_NAMA }
  const { error } = await db().from('users').update({ nama_asli: nama }).eq('id', id).is('disetujui_at', null)
  if (error) return { token, galat: 'Nama belum terkirim karena gangguan server. Coba lagi.' }
  return { menunggu: true }
}

export async function daftar(_: StatusDaftar, form: FormData): Promise<StatusDaftar> {
  const username = String(form.get('username') ?? '').trim()
  const isianNama = String(form.get('nama') ?? '')
  const nama = rapikanNama(isianNama)
  const password = String(form.get('password') ?? '')
  const ulangi = String(form.get('ulangi') ?? '')
  // Isian jebakan yang tersembunyi dari manusia; bot pengisi form biasanya mengisinya. Pura-pura berhasil.
  if (String(form.get('situs') ?? '') !== '') redirect('/?daftar=menunggu')
  if (await perangkatDiblokir()) return { username, nama: isianNama, galat: { umum: DIBLOKIR } }
  const galat: NonNullable<StatusDaftar['galat']> = {}
  if (!nama) galat.nama = SALAH_NAMA
  if (!POLA_USERNAME.test(username)) galat.username = 'Pakai 3 sampai 30 karakter: huruf kecil, angka, atau titik.'
  if (password.length < 8) galat.password = 'Kata sandi minimal 8 karakter.'
  else if (new TextEncoder().encode(password).length > 72) galat.password = 'Kata sandi terlalu panjang, maksimal 72 karakter.'
  if (ulangi !== password) galat.ulangi = 'Kata sandi belum sama. Ketik ulang.'
  if (Object.keys(galat).length) return { galat, username, nama: isianNama }

  // Akun baru menunggu persetujuan admin (disetujui_at kosong).
  const { data, error } = await db()
    .from('users')
    .insert({ username, nama_asli: nama, password_hash: await bcrypt.hash(password, 10), role: 'peserta' })
    .select('id')
    .single()
  if (error?.code === '23505') return { username, nama: isianNama, galat: { username: 'Nama pengguna sudah dipakai. Pilih yang lain.' } }
  if (error) return { username, nama: isianNama, galat: { umum: 'Akun belum bisa dibuat karena gangguan server. Coba lagi sebentar lagi.' } }
  await catatPerangkat(await infoPerangkat(data.id))
  redirect('/?daftar=menunggu')
}

export async function keluar() {
  await hapusSesi()
  redirect('/')
}
