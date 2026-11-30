import 'server-only'
import { db, semua } from './db'
import { susunPeringkat, type PercobaanSelesai } from './peringkat'

export const KOLOM_PERINGKAT = 'id,user_id,bank_id,nomor_percobaan,mulai_at,selesai_at,nilai,benar,salah,kosong'

/**
 * Peringkat semua peserta, atau hanya dari satu bank soal.
 * ponytail: dihitung dari semua percobaan selesai setiap kali dibuka; pindahkan ke view SQL jika percobaan sudah puluhan ribu.
 */
export async function muatPeringkat(bankId?: string) {
  const [akun, percobaan] = await Promise.all([
    semua<{ id: string; username: string }>((a, b) => db().from('users').select('id,username').eq('role', 'peserta').order('id').range(a, b)),
    semua<PercobaanSelesai>((a, b) => {
      let q = db().from('attempts').select(KOLOM_PERINGKAT).not('selesai_at', 'is', null)
      if (bankId) q = q.eq('bank_id', bankId)
      return q.order('id').range(a, b)
    }),
  ])
  return { daftar: susunPeringkat(percobaan, akun), percobaan }
}
