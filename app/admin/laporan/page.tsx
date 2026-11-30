import type { Metadata } from 'next'
import Link from 'next/link'
import { Kirim } from '@/components/Form'
import { Ikon } from '@/components/Ikon'
import { ubahStatusLaporan } from '@/lib/aksi-admin'
import { db } from '@/lib/db'
import { kini, relatif } from '@/lib/format'
import { ALASAN, alasanSah } from '@/lib/laporan'
import { pecahRumus } from '@/lib/rumus'
import { halamanUntuk } from '@/lib/sesi'

export const metadata: Metadata = { title: 'Laporan soal' }

type Baris = {
  id: string
  alasan: string
  catatan: string | null
  status: 'baru' | 'selesai'
  created_at: string
  user_id: string
  question_id: string
  users: { username: string } | null
  questions: { kode: string; urutan: number; pertanyaan: string; bank_id: string; banks: { judul: string } | null } | null
}

/** Cuplikan pertanyaan tanpa penanda LaTeX, supaya daftar tetap ringkas. */
const cuplikan = (teks: string) => {
  const polos = pecahRumus(teks)
    .map((p) => ('teks' in p ? p.teks : p.rumus))
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
  return polos.length > 160 ? `${polos.slice(0, 160)}…` : polos
}

export default async function Laporan({ searchParams }: PageProps<'/admin/laporan'>) {
  await halamanUntuk('admin')
  const status = (await searchParams).status === 'selesai' ? 'selesai' : 'baru'
  const { data, error } = await db()
    .from('laporan')
    .select('id,alasan,catatan,status,created_at,user_id,question_id,users(username),questions(kode,urutan,pertanyaan,bank_id,banks(judul))')
    .eq('status', status)
    .order('created_at', { ascending: false })
    .limit(200)
  const daftar = (data ?? []) as unknown as Baris[]
  const belumAktif = error?.code === 'PGRST205' || error?.code === '42P01'
  if (error && !belumAktif) throw new Error(`Database: ${error.message}`)
  const sekarang = kini()

  return (
    <>
      <div className="kepala">
        <div>
          <h1>Laporan soal</h1>
          <p>Soal yang dianggap keliru oleh peserta dari halaman review. Periksa soalnya di editor, perbaiki bila perlu, lalu tandai selesai.</p>
        </div>
      </div>

      <nav className="segmen" aria-label="Saring laporan" style={{ alignSelf: 'flex-start' }}>
        <Link href="/admin/laporan" aria-current={status === 'baru' ? 'page' : undefined}>
          Baru
        </Link>
        <Link href="/admin/laporan?status=selesai" aria-current={status === 'selesai' ? 'page' : undefined}>
          Selesai
        </Link>
      </nav>

      {belumAktif ? (
        <div className="kartu kosong">
          <h2>Fitur laporan belum aktif</h2>
          <p>
            Tabel laporan belum ada di database. Jalankan isi berkas <code>supabase/migrations/20261130000000_laporan.sql</code> di SQL Editor
            Supabase, lalu muat ulang halaman ini.
          </p>
        </div>
      ) : daftar.length === 0 ? (
        <div className="kartu kosong">
          <h2>{status === 'baru' ? 'Tidak ada laporan baru' : 'Belum ada laporan yang selesai'}</h2>
          <p>
            {status === 'baru'
              ? 'Peserta bisa melaporkan soal dari halaman review setelah mengumpulkan try out. Laporan baru muncul di sini.'
              : 'Laporan yang sudah ditandai selesai muncul di sini.'}
          </p>
        </div>
      ) : (
        <ul className="daftar-laporan">
          {daftar.map((l) => (
            <li key={l.id} className="kartu kartu-isi">
              <div className="soal-atas">
                <span className="nomor">
                  {l.questions?.banks?.judul ?? 'Bank soal'} · soal <span className="mono">{l.questions?.kode ?? '-'}</span>
                </span>
                <span className="chip chip-salah">{alasanSah(l.alasan) ? ALASAN[l.alasan] : l.alasan}</span>
              </div>
              <p>{l.questions ? cuplikan(l.questions.pertanyaan) : 'Soal ini sudah dihapus dari bank.'}</p>
              {l.catatan && <blockquote className="catatan-laporan">{l.catatan}</blockquote>}
              <div className="laporan-bawah">
                <span className="kecil redup">
                  Dilaporkan{' '}
                  {l.users ? <Link href={`/admin/peserta/${l.user_id}`}>{l.users.username}</Link> : 'peserta yang sudah dihapus'} ·{' '}
                  {relatif(l.created_at, sekarang)}
                </span>
                <div className="deret-tombol">
                  {l.questions && (
                    <Link href={`/admin/bank/${l.questions.bank_id}?soal=${l.question_id}`} className="btn btn-sekunder">
                      <Ikon n="buku" /> Buka di editor
                    </Link>
                  )}
                  <form action={ubahStatusLaporan.bind(null, l.id, status === 'baru' ? 'selesai' : 'baru')}>
                    <Kirim className={status === 'baru' ? 'btn btn-primer' : 'btn btn-sekunder'} menunggu="Menyimpan…">
                      {status === 'baru' ? 'Tandai selesai' : 'Buka lagi'}
                    </Kirim>
                  </form>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
