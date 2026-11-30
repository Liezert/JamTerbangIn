import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Kirim } from '@/components/Form'
import { Ikon } from '@/components/Ikon'
import { hapusRencana, terbitkanRencana, tinjauKiriman, ubahStatusRencana } from '@/lib/aksi-relawan'
import { db, pasti } from '@/lib/db'
import { kini, relatif } from '@/lib/format'
import { POLA_UUID } from '@/lib/percobaan'
import { STATUS_KIRIMAN, STATUS_RENCANA, ukuranBerkas, type StatusKiriman } from '@/lib/relawan'
import type { Rencana } from '@/lib/relawan-server'
import { halamanUntuk } from '@/lib/sesi'

export const metadata: Metadata = { title: 'Kelola segera hadir' }

type Baris = {
  id: string
  user_id: string
  nama_file: string
  ukuran: number
  catatan: string | null
  status: StatusKiriman
  created_at: string
  users: { username: string } | null
}

const CHIP: Record<StatusKiriman, string> = { menunggu: 'chip chip-aktif', diterima: 'chip chip-titik chip-siap', ditolak: 'chip chip-salah' }

export default async function KelolaSegera({ params }: PageProps<'/admin/segera/[id]'>) {
  await halamanUntuk('admin')
  const { id } = await params
  if (!POLA_UUID.test(id)) notFound()
  const { data: r } = await db().from('rencana').select('*').eq('id', id).maybeSingle<Rencana>()
  if (!r) notFound()
  const [kiriman, banks] = await Promise.all([
    db()
      .from('kiriman')
      .select('id,user_id,nama_file,ukuran,catatan,status,created_at,users(username)')
      .eq('rencana_id', id)
      .order('created_at', { ascending: false })
      .limit(2000)
      .then((x) => pasti<Baris[]>(x as never)),
    db()
      .from('banks')
      .select('id,judul,status')
      .order('judul')
      .then((x) => pasti<{ id: string; judul: string; status: string }[]>(x)),
  ])
  const diterima = kiriman.filter((k) => k.status === 'diterima')
  const relawan = new Set(diterima.map((k) => k.user_id)).size
  const bankTerbit = banks.find((b) => b.id === r.bank_id)
  const sekarang = kini()

  return (
    <>
      <nav className="remah" aria-label="Remah roti">
        <Link href="/admin/segera">Segera hadir</Link>
        <span aria-hidden="true">/</span>
        <span>{r.judul}</span>
      </nav>
      <div className="kepala">
        <div>
          <h1 style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            {r.judul} <span className="chip chip-aktif">{STATUS_RENCANA[r.status]}</span>
          </h1>
          <p>
            {kiriman.length} kiriman · {diterima.length} diterima dari {relawan} relawan
            {bankTerbit ? ` · terbit sebagai ${bankTerbit.judul}` : ''}
          </p>
        </div>
        <div className="deret-tombol">
          {r.status === 'dibuka' ? (
            <form action={ubahStatusRencana.bind(null, r.id, 'ditutup')}>
              <Kirim className="btn btn-sekunder" menunggu="Menyimpan…">
                Tutup pengiriman
              </Kirim>
            </form>
          ) : (
            <form action={ubahStatusRencana.bind(null, r.id, 'dibuka')}>
              <Kirim className="btn btn-sekunder" menunggu="Menyimpan…">
                Buka pengiriman lagi
              </Kirim>
            </form>
          )}
          <details className="konfirmasi">
            <summary className="btn btn-teks-bahaya">
              <Ikon n="sampah" /> Hapus
            </summary>
            <div className="kartu kartu-isi">
              <p>Hapus {r.judul} beserta {kiriman.length} berkas kirimannya? Tindakan ini tidak bisa dibatalkan.</p>
              <form action={hapusRencana.bind(null, r.id)}>
                <Kirim className="btn btn-bahaya" menunggu="Menghapus…">
                  Ya, hapus
                </Kirim>
              </form>
            </div>
          </details>
        </div>
      </div>

      <section className="kartu kartu-isi" aria-labelledby="judul-terbit">
        <h2 id="judul-terbit" style={{ fontSize: 18 }}>
          Terbitkan sebagai ujian
        </h2>
        <p className="redup">
          Setelah bank soal dari kiriman ini diimpor, pilih bank soalnya di sini. Peserta yang kirimannya diterima tampil sebagai relawan di halaman
          pratinjau ujian itu, dan mata pelajaran ini hilang dari bagian Segera hadir.
        </p>
        {banks.length === 0 ? (
          <p className="redup">
            Belum ada bank soal. <Link href="/admin">Impor bank soal</Link> dulu.
          </p>
        ) : (
          <form action={terbitkanRencana.bind(null, r.id)} className="deret-tombol">
            <label className="sr-only" htmlFor="bank-terbit">
              Bank soal
            </label>
            <select id="bank-terbit" name="bank" className="input" style={{ width: 'auto', maxWidth: '100%' }} defaultValue={r.bank_id ?? ''} required>
              <option value="" disabled>
                Pilih bank soal
              </option>
              {banks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.judul}
                  {b.status === 'draf' ? ' (draf)' : ''}
                </option>
              ))}
            </select>
            <Kirim menunggu="Menerbitkan…">{r.status === 'terbit' ? 'Ganti bank soal' : 'Terbitkan'}</Kirim>
          </form>
        )}
      </section>

      <section className="kartu" aria-labelledby="judul-kiriman">
        <h2 id="judul-kiriman" className="daftar-judul">
          Kiriman relawan
        </h2>
        {kiriman.length === 0 ? (
          <p className="redup" style={{ padding: '0 24px 24px' }}>
            Belum ada kiriman. Peserta bisa mengirim dari bagian Segera hadir di Beranda selama pengiriman dibuka.
          </p>
        ) : (
          <ul className="daftar-kiriman">
            {kiriman.map((k) => (
              <li key={k.id}>
                <span style={{ minWidth: 0 }}>
                  <b className="nama-berkas-kiriman">{k.nama_file}</b>
                  <span className="kecil redup" style={{ display: 'block' }}>
                    {k.users ? <Link href={`/admin/peserta/${k.user_id}`}>{k.users.username}</Link> : 'peserta yang sudah dihapus'} ·{' '}
                    {ukuranBerkas(k.ukuran)} · {relatif(k.created_at, sekarang)}
                  </span>
                  {k.catatan && <span className="kecil" style={{ display: 'block', marginTop: 4 }}>{k.catatan}</span>}
                </span>
                <span className={CHIP[k.status]}>{STATUS_KIRIMAN[k.status]}</span>
                <div className="deret-tombol">
                  <a href={`/admin/kiriman/${k.id}`} className="btn btn-sekunder">
                    <Ikon n="unduh" /> Unduh
                  </a>
                  {k.status !== 'diterima' && (
                    <form action={tinjauKiriman.bind(null, k.id, 'diterima')}>
                      <Kirim className="btn btn-primer" menunggu="Menyimpan…">
                        Terima
                      </Kirim>
                    </form>
                  )}
                  {k.status !== 'ditolak' && (
                    <form action={tinjauKiriman.bind(null, k.id, 'ditolak')}>
                      <Kirim className="btn btn-hantu" menunggu="Menyimpan…">
                        Tolak
                      </Kirim>
                    </form>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
