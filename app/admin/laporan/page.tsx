import type { Metadata } from 'next'
import Link from 'next/link'
import { Kirim } from '@/components/Form'
import { Ikon } from '@/components/Ikon'
import { terapkanSaran, ubahStatusLaporan } from '@/lib/aksi-admin'
import { db } from '@/lib/db'
import { kini, relatif } from '@/lib/format'
import { ALASAN, alasanSah, kunciDariSaran, rapikanSaran } from '@/lib/laporan'
import { pecahRumus } from '@/lib/rumus'
import { huruf, type Soal } from '@/lib/soal'
import { Teks } from '@/components/Teks'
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
  saran?: unknown
  users: { username: string } | null
  questions:
    | (Pick<Soal, 'kode' | 'urutan' | 'pertanyaan' | 'bank_id' | 'tipe' | 'opsi' | 'kunci'> & { banks: { judul: string } | null })
    | null
}

type SoalLaporan = NonNullable<Baris['questions']>

/** Kunci atau saran dalam bentuk yang mudah dibaca admin: huruf dan teks opsi sesuai urutan di editor, atau jawaban isian. */
function Jawaban({ q, nilai }: { q: SoalLaporan; nilai: unknown[] }) {
  if (q.tipe === 'isian')
    return (
      <span>
        {(nilai as string[][] | string[]).map((d, i) => (
          <span key={i} style={{ marginRight: 12 }}>
            ({i + 1}) {Array.isArray(d) ? d.join('; ') || '-' : d || '-'}
          </span>
        ))}
      </span>
    )
  const ids = nilai as string[]
  if (!ids.length) return <span className="redup">Belum ada</span>
  return (
    <span>
      {ids.map((id) => {
        const k = q.opsi.findIndex((o) => o.id === id)
        return k < 0 ? null : (
          <span key={id} style={{ marginRight: 12 }}>
            <b>{huruf(k)}.</b> <Teks isi={q.opsi[k].teks} as="span" />
          </span>
        )
      })}
    </span>
  )
}

/** Cuplikan pertanyaan tanpa penanda LaTeX, supaya daftar tetap ringkas. */
const cuplikan = (teks: string) => {
  const polos = pecahRumus(teks)
    .map((p) => ('teks' in p ? p.teks : 'rumus' in p ? p.rumus : p.kode))
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
  return polos.length > 160 ? `${polos.slice(0, 160)}…` : polos
}

export default async function Laporan({ searchParams }: PageProps<'/admin/laporan'>) {
  await halamanUntuk('admin')
  const status = (await searchParams).status === 'selesai' ? 'selesai' : 'baru'
  const ambil = (kolomSaran: boolean) =>
    db()
      .from('laporan')
      .select(
        `id,alasan,catatan,status,created_at,user_id,question_id,${kolomSaran ? 'saran,' : ''}users(username),questions(kode,urutan,pertanyaan,bank_id,tipe,opsi,kunci,banks(judul))`,
      )
      .eq('status', status)
      .order('created_at', { ascending: false })
      .limit(200)
  let { data, error } = await ambil(true)
  // Kolom saran belum ada (migrasi 20261130010000 belum dijalankan): tampilkan laporan tanpa saran.
  if (error?.code === '42703') ({ data, error } = await ambil(false))
  const daftar = (data ?? []) as unknown as Baris[]
  const belumAktif = error?.code === 'PGRST205' || error?.code === '42P01'
  if (error && !belumAktif) throw new Error(`Database: ${error.message}`)
  const sekarang = kini()
  const saranDari = (l: Baris) => (l.questions ? rapikanSaran(l.questions, l.saran) : null)
  const samaDenganKunci = (l: Baris) => {
    const saran = saranDari(l)
    return !!saran && !!l.questions && JSON.stringify(kunciDariSaran(l.questions, saran)) === JSON.stringify(l.questions.kunci)
  }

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
              {l.questions && (
                <dl className="banding-kunci">
                  <dt>Kunci sekarang</dt>
                  <dd>
                    <Jawaban q={l.questions} nilai={l.questions.kunci} />
                  </dd>
                  {saranDari(l) && (
                    <>
                      <dt>Saran peserta</dt>
                      <dd>
                        <Jawaban q={l.questions} nilai={saranDari(l)!} />
                        {samaDenganKunci(l) && <span className="kecil redup"> (sudah sama dengan kunci)</span>}
                      </dd>
                    </>
                  )}
                </dl>
              )}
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
                  {status === 'baru' && saranDari(l) && !samaDenganKunci(l) && (
                    <form action={terapkanSaran.bind(null, l.id)}>
                      <Kirim className="btn btn-primer" menunggu="Menerapkan…">
                        Terapkan saran
                      </Kirim>
                    </form>
                  )}
                  <form action={ubahStatusLaporan.bind(null, l.id, status === 'baru' ? 'selesai' : 'baru')}>
                    <Kirim
                      className={status === 'baru' && !(saranDari(l) && !samaDenganKunci(l)) ? 'btn btn-primer' : 'btn btn-sekunder'}
                      menunggu="Menyimpan…"
                    >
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
