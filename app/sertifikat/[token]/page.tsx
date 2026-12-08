import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { TombolBagikan } from '@/components/Bagikan'
import { Ikon } from '@/components/Ikon'
import { Wordmark } from '@/components/Shell'
import { tanggal } from '@/lib/format'
import { bacaSertifikat, kalimatSertifikat, kodeSertifikat } from '@/lib/sertifikat'

export async function generateMetadata({ params }: PageProps<'/sertifikat/[token]'>): Promise<Metadata> {
  const { token } = await params
  const s = await bacaSertifikat(token)
  if (!s) return { title: 'Sertifikat tidak ditemukan' }
  const judul = s.j === 'pangkat' ? `${s.u} meraih pangkat ${s.p}` : `${s.u} meraih nilai ${s.v}`
  const gambar = { url: `/sertifikat/${token}/gambar`, width: 1200, height: 630, alt: kalimatSertifikat(s) }
  return {
    title: `E-Sertifikat ${s.u}`,
    description: kalimatSertifikat(s),
    openGraph: { title: judul, description: kalimatSertifikat(s), images: [gambar], type: 'website' },
    twitter: { card: 'summary_large_image', title: judul, description: kalimatSertifikat(s), images: [gambar] },
  }
}

/** Halaman publik e-sertifikat: bisa dibuka siapa saja yang menerima tautannya, termasuk yang belum punya akun. */
export default async function HalamanSertifikat({ params }: PageProps<'/sertifikat/[token]'>) {
  const { token } = await params
  const s = await bacaSertifikat(token)
  if (!s) notFound()
  const gambar = `/sertifikat/${token}/gambar`
  return (
    <main className="halaman-sertifikat">
      <Link href="/" aria-label="JamTerbangIn, ke halaman awal" style={{ textDecoration: 'none' }}>
        <Wordmark />
      </Link>
      <section className="kartu kartu-isi" aria-labelledby="judul-sertifikat">
        <div>
          <p className="kecil redup">E-Sertifikat JamTerbangIn</p>
          <h1 id="judul-sertifikat">{s.j === 'pangkat' ? `${s.u} meraih pangkat ${s.p}` : `${s.u} meraih nilai ${s.v} di ${s.b}`}</h1>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- PNG dibuat route sendiri, bukan aset statis */}
        <img src={gambar} alt={kalimatSertifikat(s)} width={1200} height={630} className="gambar-sertifikat" />
        <div className="pesan pesan-sukses">
          <Ikon n="centang" />
          <span>
            Sertifikat asli. Ditandatangani JamTerbangIn untuk <b>{s.u}</b> pada {tanggal(new Date(s.iat * 1000).toISOString())}, kode{' '}
            <span className="mono">#{kodeSertifikat(token)}</span>. Angkanya adalah pencapaian saat sertifikat diterbitkan.
          </span>
        </div>
        <div className="deret-tombol">
          <TombolBagikan judul={`E-Sertifikat ${s.u}`} teks={kalimatSertifikat(s)} />
          <a href={`${gambar}?unduh=1`} className="btn btn-sekunder" download>
            <Ikon n="unduh" /> Unduh gambar
          </a>
          <Link href="/" className="btn btn-hantu">
            Latihan di JamTerbangIn
          </Link>
        </div>
      </section>
    </main>
  )
}
