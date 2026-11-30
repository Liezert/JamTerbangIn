'use client'
import { useActionState } from 'react'
import { buatRencana } from '@/lib/aksi-relawan'
import { Kirim } from '../Form'

export function FormRencana() {
  const [status, aksi] = useActionState(buatRencana, {})
  return (
    <form action={aksi} className="kartu kartu-isi" aria-labelledby="judul-rencana-baru">
      <h2 id="judul-rencana-baru" style={{ fontSize: 18 }}>
        Tambah mata pelajaran segera hadir
      </h2>
      <div>
        <label className="label" htmlFor="judul-rencana">
          Nama mata pelajaran
        </label>
        <input id="judul-rencana" name="judul" className="input" required maxLength={120} placeholder="Contoh: Matematika XI Semester 2" />
      </div>
      <div>
        <label className="label" htmlFor="deskripsi-rencana">
          Keterangan untuk relawan <span className="redup">(opsional)</span>
        </label>
        <textarea
          id="deskripsi-rencana"
          name="deskripsi"
          className="input"
          rows={3}
          maxLength={1000}
          placeholder="Contoh: butuh soal pilihan ganda bab trigonometri dan limit, sertakan kunci jawaban."
        />
      </div>
      <div className="deret-tombol">
        <Kirim menunggu="Menyimpan…">Tambah</Kirim>
        <span role="status" className={status.galat ? 'galat-teks' : 'kecil redup'} style={{ marginTop: 0 }}>
          {status.galat ?? (status.ok ? 'Tersimpan. Peserta sudah bisa mengirim bahan dari Beranda.' : '')}
        </span>
      </div>
    </form>
  )
}
