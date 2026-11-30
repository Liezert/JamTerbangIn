import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Kirim } from '@/components/Form'
import { KirimBahan } from '@/components/KirimBahan'
import { tarikKiriman } from '@/lib/aksi-relawan'
import { db } from '@/lib/db'
import { kini, relatif } from '@/lib/format'
import { POLA_UUID } from '@/lib/percobaan'
import { STATUS_KIRIMAN, STATUS_RENCANA, ukuranBerkas, type StatusKiriman } from '@/lib/relawan'
import type { Rencana } from '@/lib/relawan-server'
import { halamanUntuk } from '@/lib/sesi'

export const metadata: Metadata = { title: 'Segera hadir' }

const CHIP: Record<StatusKiriman, string> = { menunggu: 'chip chip-netral', diterima: 'chip chip-titik chip-siap', ditolak: 'chip chip-salah' }

export default async function SegeraHadir({ params }: PageProps<'/segera/[id]'>) {
  const s = await halamanUntuk('peserta')
  const { id } = await params
  if (!POLA_UUID.test(id)) notFound()
  const { data: r } = await db().from('rencana').select('*').eq('id', id).maybeSingle<Rencana>()
  if (!r) notFound()
  const { data } = await db()
    .from('kiriman')
    .select('id,nama_file,ukuran,catatan,status,created_at')
    .eq('rencana_id', id)
    .eq('user_id', s.id)
    .order('created_at', { ascending: false })
  const milik = (data ?? []) as { id: string; nama_file: string; ukuran: number; catatan: string | null; status: StatusKiriman; created_at: string }[]
  const sekarang = kini()

  return (
    <>
      <nav className="remah" aria-label="Remah roti">
        <Link href="/beranda">Beranda</Link>
        <span aria-hidden="true">/</span>
        <span>Segera hadir</span>
      </nav>
      <div className="kepala">
        <div>
          <h1 style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            {r.judul} <span className="chip chip-aktif">{STATUS_RENCANA[r.status]}</span>
          </h1>
          {r.deskripsi && <p style={{ whiteSpace: 'pre-wrap' }}>{r.deskripsi}</p>}
        </div>
      </div>

      {r.status === 'dibuka' ? (
        <section className="kartu kartu-isi" aria-labelledby="judul-kirim">
          <h2 id="judul-kirim" style={{ fontSize: 18 }}>
            Bantu kirim bahan soal
          </h2>
          <ul className="petunjuk">
            <li>Kirim soal latihan, soal ujian lama, atau ringkasan materi untuk mata pelajaran ini, beserta kunci jawabannya jika ada.</li>
            <li>Hanya kirim bahan buatanmu sendiri atau yang boleh dibagikan. Jangan kirim data pribadi.</li>
            <li>Admin meninjau setiap kiriman. Jika kirimanmu dipakai, namamu tampil sebagai relawan di halaman ujian ini.</li>
          </ul>
          <KirimBahan rencanaId={r.id} />
        </section>
      ) : r.status === 'terbit' && r.bank_id ? (
        <div className="pesan pesan-sukses">
          Ujian ini sudah terbit.{' '}
          <Link href={`/ujian/${r.bank_id}`} style={{ marginLeft: 4 }}>
            Lihat ujian
          </Link>
        </div>
      ) : (
        <div className="pesan">Pengiriman sudah ditutup. Admin sedang menyusun bank soal dari kiriman yang masuk.</div>
      )}

      <section className="kartu" aria-labelledby="judul-milik">
        <h2 id="judul-milik" className="daftar-judul">
          Kirimanmu
        </h2>
        {milik.length === 0 ? (
          <p className="redup" style={{ padding: '0 24px 24px' }}>
            Belum ada kiriman darimu untuk mata pelajaran ini.
          </p>
        ) : (
          <ul className="daftar-kiriman">
            {milik.map((k) => (
              <li key={k.id}>
                <span style={{ minWidth: 0 }}>
                  <b className="nama-berkas-kiriman">{k.nama_file}</b>
                  <span className="kecil redup" style={{ display: 'block' }}>
                    {ukuranBerkas(k.ukuran)} · {relatif(k.created_at, sekarang)}
                    {k.catatan ? ` · ${k.catatan}` : ''}
                  </span>
                </span>
                <span className={CHIP[k.status]}>{STATUS_KIRIMAN[k.status]}</span>
                {k.status === 'menunggu' && r.status === 'dibuka' && (
                  <form action={tarikKiriman.bind(null, k.id)}>
                    <Kirim className="btn btn-teks-bahaya" menunggu="Menarik…">
                      Tarik
                    </Kirim>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
