import 'server-only'
import { db } from './db'

export type Rencana = {
  id: string
  judul: string
  deskripsi: string | null
  status: 'dibuka' | 'ditutup' | 'terbit'
  bank_id: string | null
  created_at: string
}

/**
 * Relawan sebuah bank soal: pengirim bahan yang diterima admin pada rencana yang diterbitkan dengan bank ini.
 * Jika tabel relawan belum dibuat (migrasi belum dijalankan), dianggap belum ada relawan.
 */
export async function relawanBank(bankId: string): Promise<{ user_id: string; username: string; jumlah: number }[]> {
  const { data: rencana } = await db().from('rencana').select('id').eq('bank_id', bankId).eq('status', 'terbit')
  if (!rencana?.length) return []
  const { data } = await db()
    .from('kiriman')
    .select('user_id,users(username)')
    .in(
      'rencana_id',
      rencana.map((r) => r.id),
    )
    .eq('status', 'diterima')
    .limit(5000)
  const hitung = new Map<string, { user_id: string; username: string; jumlah: number }>()
  for (const k of (data ?? []) as unknown as { user_id: string; users: { username: string } | null }[]) {
    if (!k.users) continue
    const r = hitung.get(k.user_id) ?? { user_id: k.user_id, username: k.users.username, jumlah: 0 }
    r.jumlah++
    hitung.set(k.user_id, r)
  }
  return [...hitung.values()].sort((a, b) => b.jumlah - a.jumlah || a.username.localeCompare(b.username))
}

/** Mata pelajaran segera hadir untuk Beranda: yang masih menerima kiriman atau sedang disusun. */
export async function rencanaBerjalan(): Promise<Rencana[]> {
  const { data } = await db().from('rencana').select('*').in('status', ['dibuka', 'ditutup']).order('created_at', { ascending: false })
  return (data ?? []) as Rencana[]
}

/** Jumlah kiriman relawan yang sudah diterima dan dipakai di bank soal terbit, untuk profil. */
export async function kirimanDipakai(userId: string): Promise<number> {
  const { data } = await db().from('kiriman').select('id,rencana(status)').eq('user_id', userId).eq('status', 'diterima').limit(5000)
  return ((data ?? []) as unknown as { rencana: { status: string } | null }[]).filter((k) => k.rencana?.status === 'terbit').length
}
