import 'server-only'
import { cache } from 'react'
import { db, pasti, urlGambar } from './db'

export const POLA_FOTO = /^foto\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.jpg$/
/** Foto dipotong persegi dan dikecilkan di browser sebelum diunggah, jadi ukurannya jauh di bawah batas ini. */
export const BATAS_FOTO = 512 * 1024

/**
 * URL foto profil per id pengguna, dimuat sekali per permintaan. Kosong jika kolom foto belum ada
 * (migrasi 20261202010000 belum dijalankan), jadi semua halaman tetap tampil dengan inisial.
 * ponytail: memuat semua pengguna yang punya foto; batasi ke id yang tampil jika pengguna sudah puluhan ribu.
 */
export const petaFoto = cache(async (): Promise<Map<string, string>> => {
  const r = await db().from('users').select('id,foto').not('foto', 'is', null).limit(10000)
  if (r.error?.code === '42703') return new Map()
  return new Map(pasti<{ id: string; foto: string }[]>(r).map((u) => [u.id, urlGambar(u.foto)]))
})
