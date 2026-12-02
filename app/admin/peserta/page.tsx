import type { Metadata } from 'next'
import { DaftarPerangkatBlokir, DaftarPeserta, type BarisPeserta, type PerangkatBlokir } from '@/components/admin/DaftarPeserta'
import { db, semua } from '@/lib/db'
import { petaFoto } from '@/lib/foto'
import { kini } from '@/lib/format'
import { halamanUntuk } from '@/lib/sesi'

export const metadata: Metadata = { title: 'Peserta' }

export default async function Peserta() {
  await halamanUntuk('admin')
  // select * supaya tetap jalan sebelum kolom diblokir_at dan disetujui_at ada (migrasi 20261203000000 dan 20261204000000).
  const [akun, percobaan, foto, perangkat, blokir] = await Promise.all([
    semua<{ id: string; username: string; created_at: string; diblokir_at?: string | null; disetujui_at?: string | null; nama_asli?: string | null }>(
      (a, b) => db().from('users').select('*').eq('role', 'peserta').order('username').range(a, b),
    ),
    semua<{ user_id: string; mulai_at: string }>((a, b) => db().from('attempts').select('user_id,mulai_at').order('id').range(a, b)),
    petaFoto(),
    db()
      .from('perangkat')
      .select('user_id')
      .limit(10000)
      .then((r) => (r.error ? [] : (r.data as { user_id: string }[]))),
    db()
      .from('perangkat_blokir')
      .select('perangkat,username,dibuat_at')
      .order('dibuat_at', { ascending: false })
      .then((r) => (r.error ? null : (r.data as PerangkatBlokir[]))),
  ])
  const ringkas = new Map<string, { jumlah: number; terakhir: string }>()
  for (const p of percobaan) {
    const r = ringkas.get(p.user_id)
    ringkas.set(p.user_id, { jumlah: (r?.jumlah ?? 0) + 1, terakhir: r && r.terakhir > p.mulai_at ? r.terakhir : p.mulai_at })
  }
  // Kolom dipilih satu per satu: select * memuat password_hash yang tidak boleh sampai ke browser.
  const baris: BarisPeserta[] = akun.map((u) => ({
    id: u.id,
    username: u.username,
    created_at: u.created_at,
    percobaan: ringkas.get(u.id)?.jumlah ?? 0,
    terakhir: ringkas.get(u.id)?.terakhir ?? null,
    foto: foto.get(u.id) ?? null,
    diblokir: !!u.diblokir_at,
    menunggu: u.disetujui_at === null,
    nama_asli: u.nama_asli ?? null,
    perangkat: perangkat.filter((p) => p.user_id === u.id).length,
  }))
  return (
    <>
      <div className="kepala">
        <div>
          <h1>Peserta</h1>
          <p>
            Akun yang mendaftar sendiri. Setujui akun baru setelah memeriksa nama aslinya, buka progres untuk melihat nilai tiap percobaan, atur ulang
            kata sandi jika peserta lupa, blokir akun atau perangkat yang mencurigakan, atau hapus akun yang tidak dipakai.
          </p>
        </div>
      </div>
      <DaftarPeserta baris={baris} kini={kini()} />
      {blokir && <DaftarPerangkatBlokir daftar={blokir} kini={kini()} />}
    </>
  )
}
