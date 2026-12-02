import type { Metadata } from 'next'
import { DaftarSuara, TambahSuara } from '@/components/admin/Soundboard'
import { daftarSuara } from '@/lib/duel-server'
import { halamanUntuk } from '@/lib/sesi'

export const metadata: Metadata = { title: 'Soundboard' }

export default async function Soundboard() {
  await halamanUntuk('admin')
  const suara = await daftarSuara()
  return (
    <>
      <div className="kepala">
        <div>
          <h1>Soundboard</h1>
          <p>
            Efek suara yang bisa dikirim penonton duel untuk mendukung pemain. Suara diputar di layar kedua pemain dan semua penonton duel itu, jadi
            pilih suara yang pendek dan pantas untuk siswa. Pemain bisa membisukannya.
          </p>
        </div>
      </div>
      <div className="kisi-duel">
        <TambahSuara />
        <section className="kartu" aria-labelledby="judul-daftar-suara">
          <h2 className="daftar-judul" id="judul-daftar-suara">
            Efek suara ({suara.length})
          </h2>
          <DaftarSuara suara={suara} />
        </section>
      </div>
    </>
  )
}
