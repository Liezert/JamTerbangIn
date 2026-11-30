import type { Metadata } from 'next'
import Link from 'next/link'
import { Wordmark } from '@/components/Shell'
import { tanggal } from '@/lib/format'
import { PERUBAHAN } from '@/lib/perubahan'

export const metadata: Metadata = { title: 'Catatan perubahan' }

export default function CatatanPerubahan() {
  return (
    <main className="halaman-lepas">
      <div className="halaman-lepas-atas">
        <Wordmark />
        <Link href="/" className="btn btn-sekunder">
          Kembali
        </Link>
      </div>
      <div>
        <h1 style={{ fontSize: 28, fontWeight: 800 }}>Catatan perubahan</h1>
        <p className="redup">Pembaruan JamTerbangIn, terbaru di atas.</p>
      </div>
      <ol className="daftar-perubahan">
        {PERUBAHAN.map((p) => (
          <li key={`${p.tanggal}-${p.judul}`} className="kartu kartu-isi">
            <time dateTime={p.tanggal} className="kecil redup mono">
              {tanggal(`${p.tanggal}T00:00:00+07:00`)}
            </time>
            <h2 style={{ fontSize: 18 }}>{p.judul}</h2>
            <ul>
              {p.isi.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </main>
  )
}
