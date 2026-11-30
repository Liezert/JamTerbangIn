/* eslint-disable @next/next/no-img-element -- lampiran gambar soal dari Supabase Storage, ukurannya beragam */
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Teks } from '@/components/Teks'
import { TombolCetak } from '@/components/TombolCetak'
import { db, pasti, urlGambar } from '@/lib/db'
import { duaDigit, kini, tanggal } from '@/lib/format'
import { POLA_UUID, soalBank, type Bank } from '@/lib/percobaan'
import { halamanUntuk } from '@/lib/sesi'
import { huruf, punyaKunci, TIPE } from '@/lib/soal'

export async function generateMetadata({ params }: PageProps<'/cetak/[id]'>): Promise<Metadata> {
  const { id } = await params
  if (!POLA_UUID.test(id)) return { title: 'Cetak bank soal' }
  const { data } = await db().from('banks').select('judul').eq('id', id).maybeSingle<{ judul: string }>()
  // Judul tab menjadi nama berkas bawaan saat disimpan sebagai PDF.
  return { title: { absolute: data ? `${data.judul} - bank soal` : 'Cetak bank soal' } }
}

/** Versi cetak bank soal untuk admin: disimpan sebagai PDF lewat dialog cetak browser. */
export default async function CetakBank({ params }: PageProps<'/cetak/[id]'>) {
  await halamanUntuk('admin')
  const { id } = await params
  if (!POLA_UUID.test(id)) notFound()
  const bank = pasti(await db().from('banks').select('*').eq('id', id).maybeSingle<Bank>())
  if (!bank) notFound()
  const soal = await soalBank(id)
  const berkunci = soal.filter((q) => q.punya_kunci).length
  const ada = (ref: string, hilang: string[]) => !hilang.includes(ref)

  return (
    <main className="halaman-lepas halaman-cetak">
      <div className="alat-cetak">
        <Link href={`/admin/bank/${bank.id}`} className="btn btn-sekunder">
          Kembali ke editor
        </Link>
        <TombolCetak />
      </div>
      <p className="kecil redup alat-cetak-bantuan">Pada dialog cetak, pilih tujuan &quot;Simpan sebagai PDF&quot;.</p>

      <header className="kepala-cetak">
        <h1>{bank.judul}</h1>
        <p className="redup">
          {bank.mapel && bank.mapel !== bank.judul ? `${bank.mapel} · ` : ''}
          {soal.length} soal · {berkunci} berkunci · {bank.jumlah_soal_per_tes} soal per tes · {bank.durasi_menit} menit · dicetak{' '}
          {tanggal(new Date(kini()).toISOString())}
        </p>
      </header>

      {soal.length === 0 && <p className="redup">Bank soal ini belum punya soal.</p>}

      {soal.map((q, i) => {
        const gambar = q.gambar.filter((r) => ada(r, q.gambar_hilang))
        const belum = q.gambar.filter((r) => !ada(r, q.gambar_hilang))
        const kunci = new Set(q.tipe === 'isian' ? [] : (q.kunci as string[]))
        return (
          <article key={q.id} className="soal-cetak">
            <div className="soal-cetak-atas">
              <b>Soal {duaDigit(i + 1)}</b>
              <span className="kecil redup">
                {TIPE[q.tipe]} · {q.kode}
              </span>
            </div>
            {q.konteks && <Teks isi={q.konteks} className="konteks" />}
            <Teks isi={q.pertanyaan} nomorKosong={q.tipe === 'isian'} />

            {gambar.map((ref, k) => (
              <figure key={ref} className="lampiran-cetak">
                <img src={urlGambar(ref)} alt={`Lampiran gambar ${k + 1} soal ${duaDigit(i + 1)}`} />
                <figcaption className="kecil redup">Lampiran gambar {k + 1}</figcaption>
              </figure>
            ))}
            {belum.map((ref) => (
              <p key={ref} className="kecil redup">
                Gambar belum diunggah: {ref}
              </p>
            ))}

            {q.tipe === 'isian' ? (
              <p className="kunci-cetak">
                <b>Kunci: </b>
                {(q.kunci as string[][]).map((d, k) => (
                  <span key={k} style={{ marginRight: 12 }}>
                    ({k + 1}) {d.join('; ') || '-'}
                  </span>
                ))}
              </p>
            ) : (
              <ol className="opsi-cetak">
                {q.opsi.map((o, k) => (
                  <li key={o.id} className={kunci.has(o.id) ? 'kunci' : undefined}>
                    <b>{huruf(k)}.</b>
                    <span>
                      <Teks isi={o.teks} as="span" />
                      {o.gambar &&
                        (ada(o.gambar, q.gambar_hilang) ? (
                          <img src={urlGambar(o.gambar)} alt={`Gambar opsi ${huruf(k)}`} />
                        ) : (
                          <span className="kecil redup"> (gambar opsi belum diunggah)</span>
                        ))}
                    </span>
                    {kunci.has(o.id) && <span className="tanda-kunci">Kunci</span>}
                  </li>
                ))}
              </ol>
            )}
            {!punyaKunci(q) && <p className="kecil redup">Soal ini belum punya kunci lengkap.</p>}
            {q.pembahasan && (
              <div className="kotak-pembahasan">
                <b>Pembahasan</b>
                <Teks isi={q.pembahasan} />
              </div>
            )}
          </article>
        )
      })}
    </main>
  )
}
