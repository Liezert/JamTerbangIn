import type { Metadata } from 'next'
import { DaftarPeserta, type BarisPeserta } from '@/components/admin/DaftarPeserta'
import { db, semua } from '@/lib/db'
import { petaFoto } from '@/lib/foto'
import { kini } from '@/lib/format'
import { halamanUntuk } from '@/lib/sesi'

export const metadata: Metadata = { title: 'Peserta' }

export default async function Peserta() {
  await halamanUntuk('admin')
  const [akun, percobaan, foto] = await Promise.all([
    semua<{ id: string; username: string; created_at: string }>((a, b) =>
      db().from('users').select('id,username,created_at').eq('role', 'peserta').order('username').range(a, b),
    ),
    semua<{ user_id: string; mulai_at: string }>((a, b) => db().from('attempts').select('user_id,mulai_at').order('id').range(a, b)),
    petaFoto(),
  ])
  const ringkas = new Map<string, { jumlah: number; terakhir: string }>()
  for (const p of percobaan) {
    const r = ringkas.get(p.user_id)
    ringkas.set(p.user_id, { jumlah: (r?.jumlah ?? 0) + 1, terakhir: r && r.terakhir > p.mulai_at ? r.terakhir : p.mulai_at })
  }
  const baris: BarisPeserta[] = akun.map((u) => ({
    ...u,
    percobaan: ringkas.get(u.id)?.jumlah ?? 0,
    terakhir: ringkas.get(u.id)?.terakhir ?? null,
    foto: foto.get(u.id) ?? null,
  }))
  return (
    <>
      <div className="kepala">
        <div>
          <h1>Peserta</h1>
          <p>
            Akun yang mendaftar sendiri. Buka progres untuk melihat nilai dan jawaban tiap percobaan, atur ulang kata sandi jika peserta lupa, atau
            hapus akun yang tidak dipakai.
          </p>
        </div>
      </div>
      <DaftarPeserta baris={baris} kini={kini()} />
    </>
  )
}
