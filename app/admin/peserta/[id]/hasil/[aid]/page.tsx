import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Pembahasan } from '@/components/Pembahasan'
import { db, pasti } from '@/lib/db'
import { durasi, tanggalJam } from '@/lib/format'
import { itemPembahasan, jawabanPercobaan, lamaMenit, percobaanMilik, POLA_UUID, soalBank } from '@/lib/percobaan'
import { halamanUntuk } from '@/lib/sesi'

export const metadata: Metadata = { title: 'Jawaban peserta' }

export default async function JawabanPeserta({ params }: PageProps<'/admin/peserta/[id]/hasil/[aid]'>) {
  await halamanUntuk('admin')
  const { id, aid } = await params
  if (!POLA_UUID.test(id)) notFound()
  const a = await percobaanMilik(aid, id)
  // Percobaan yang masih berjalan tidak ditampilkan: jawabannya belum dinilai.
  if (!a?.selesai_at) notFound()

  const [akun, bank, soal, jawaban] = await Promise.all([
    db().from('users').select('username').eq('id', id).single().then((r) => pasti<{ username: string }>(r)),
    db().from('banks').select('judul').eq('id', a.bank_id).single().then((r) => pasti<{ judul: string }>(r)),
    soalBank(a.bank_id),
    jawabanPercobaan(a.id),
  ])

  return (
    <>
      <nav className="remah" aria-label="Remah roti">
        <Link href="/admin/peserta">Peserta</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/admin/peserta/${id}`}>{akun.username}</Link>
        <span aria-hidden="true">/</span>
        <span>{bank.judul}</span>
      </nav>
      <section className="kartu kartu-isi" aria-label="Nilai percobaan">
        <span className="nomor redup">
          {akun.username} · percobaan ke-{a.nomor_percobaan} · {tanggalJam(a.selesai_at)}
        </span>
        <p className="skor-besar">
          {a.nilai}
          <small>/ 100</small>
        </p>
        <div className="angka4">
          <div>
            <b style={{ color: 'var(--success)' }}>{a.benar}</b>
            <span>Benar</span>
          </div>
          <div>
            <b style={{ color: 'var(--danger)' }}>{a.salah}</b>
            <span>Salah</span>
          </div>
          <div>
            <b>{a.kosong}</b>
            <span>Kosong</span>
          </div>
          <div>
            <b>{durasi(lamaMenit(a))}</b>
            <span>Waktu</span>
          </div>
        </div>
      </section>
      <Pembahasan item={itemPembahasan(a, soal, jawaban)} labelJawaban="Jawaban peserta" />
    </>
  )
}
