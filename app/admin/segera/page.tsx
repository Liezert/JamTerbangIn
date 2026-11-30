import type { Metadata } from 'next'
import Link from 'next/link'
import { FormRencana } from '@/components/admin/FormRencana'
import { db } from '@/lib/db'
import { STATUS_RENCANA } from '@/lib/relawan'
import type { Rencana } from '@/lib/relawan-server'
import { halamanUntuk } from '@/lib/sesi'

export const metadata: Metadata = { title: 'Segera hadir' }

export default async function SegeraAdmin() {
  await halamanUntuk('admin')
  const [{ data: rencana, error }, { data: kiriman }] = await Promise.all([
    db().from('rencana').select('*').order('created_at', { ascending: false }),
    db().from('kiriman').select('rencana_id,status').limit(20000),
  ])
  const belumAktif = error?.code === 'PGRST205' || error?.code === '42P01'
  if (error && !belumAktif) throw new Error(`Database: ${error.message}`)
  const hitung = new Map<string, { total: number; menunggu: number; diterima: number }>()
  for (const k of (kiriman ?? []) as { rencana_id: string; status: string }[]) {
    const h = hitung.get(k.rencana_id) ?? { total: 0, menunggu: 0, diterima: 0 }
    h.total++
    if (k.status === 'menunggu') h.menunggu++
    if (k.status === 'diterima') h.diterima++
    hitung.set(k.rencana_id, h)
  }

  return (
    <>
      <div className="kepala">
        <div>
          <h1>Segera hadir</h1>
          <p>
            Mata pelajaran yang sedang disiapkan. Peserta mengirim bahan soal (PDF, Word, atau gambar) dari Beranda. Unduh kiriman, olah menjadi file
            bank soal sesuai panduan format, impor di Bank soal, lalu terbitkan dengan bank soal itu agar relawannya tercantum.
          </p>
        </div>
      </div>

      {belumAktif ? (
        <div className="kartu kosong">
          <h2>Fitur segera hadir belum aktif</h2>
          <p>
            Jalankan isi berkas <code>supabase/migrations/20261201000000_segera_relawan.sql</code> di SQL Editor Supabase, lalu muat ulang halaman ini.
          </p>
        </div>
      ) : (
        <>
          <FormRencana />
          {!rencana?.length ? (
            <div className="kartu kosong">
              <h2>Belum ada mata pelajaran segera hadir</h2>
              <p>Tambahkan satu di atas. Mata pelajaran itu langsung tampil di Beranda peserta.</p>
            </div>
          ) : (
            <section className="kartu" aria-labelledby="judul-daftar-rencana">
              <h2 id="judul-daftar-rencana" className="daftar-judul">
                {rencana.length} mata pelajaran
              </h2>
              <ul className="daftar-segera">
                {(rencana as Rencana[]).map((r) => {
                  const h = hitung.get(r.id) ?? { total: 0, menunggu: 0, diterima: 0 }
                  return (
                    <li key={r.id}>
                      <div>
                        <b>{r.judul}</b>
                        <span className="kecil redup" style={{ display: 'block' }}>
                          {STATUS_RENCANA[r.status]} · {h.total} kiriman · {h.diterima} diterima
                        </span>
                      </div>
                      {h.menunggu > 0 && <span className="chip chip-aktif">{h.menunggu} menunggu ditinjau</span>}
                      <Link href={`/admin/segera/${r.id}`} className="btn btn-sekunder">
                        Kelola
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}
        </>
      )}
    </>
  )
}
