import type { Metadata } from 'next'
import Link from 'next/link'
import { Wrapped } from '@/components/Wrapped'
import { halamanUntuk } from '@/lib/sesi'
import { tahunWrapped } from '@/lib/wrapped'
import { muatWrapped } from '@/lib/wrapped-server'

export const metadata: Metadata = { title: 'Wrapped' }

/** Wrapped tahunan: cerita layar penuh tanpa navigasi aplikasi, seperti Spotify Wrapped. */
export default async function HalamanWrapped() {
  const s = await halamanUntuk('peserta')
  const tahun = tahunWrapped(new Date())
  const data = tahun ? await muatWrapped(s.id, s.username, tahun) : null
  if (!data)
    return (
      <main className="halaman-sertifikat">
        <section className="kartu kosong">
          <h1>{tahun ? `Wrapped ${tahun} belum ada` : 'Wrapped belum dibuka'}</h1>
          <p>
            {tahun
              ? `Wrapped ${tahun} merangkum try out yang kamu kumpulkan tahun ini dengan minimal separuh soal dijawab. Kumpulkan satu try out, lalu buka lagi halaman ini.`
              : 'Wrapped dibuka setiap Desember sampai pertengahan Januari dan merangkum setahun latihanmu.'}
          </p>
          <Link href="/beranda" className="btn btn-primer">
            Ke Beranda
          </Link>
        </section>
      </main>
    )
  return <Wrapped data={data} />
}
