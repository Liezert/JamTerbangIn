'use client'
import { useRouter } from 'next/navigation'
import { useRef, useState, useTransition } from 'react'
import { hapusSuara, siapkanUnggah, simpanSuara } from '@/lib/aksi-admin'
import { PesanGalat, pesanDari, unggahLangsung } from '@/lib/unggah'
import { Ikon } from '../Ikon'

const BATAS = 1024 * 1024
const DETIK_MAKS = 6

/** Lama suara dalam detik menurut browser, atau null jika browser tidak bisa membacanya. */
function lamaSuara(f: File) {
  return new Promise<number | null>((selesai) => {
    const a = new Audio()
    const url = URL.createObjectURL(f)
    a.preload = 'metadata'
    a.onloadedmetadata = () => {
      URL.revokeObjectURL(url)
      selesai(Number.isFinite(a.duration) ? a.duration : null)
    }
    a.onerror = () => {
      URL.revokeObjectURL(url)
      selesai(null)
    }
    a.src = url
  })
}

export function TambahSuara() {
  const router = useRouter()
  const form = useRef<HTMLFormElement>(null)
  const [galat, setGalat] = useState('')
  const [sibuk, setSibuk] = useState(false)

  async function kirim(data: FormData) {
    setGalat('')
    const nama = String(data.get('nama') ?? '').trim()
    const f = data.get('berkas') as File | null
    if (!nama) return setGalat('Isi nama suara, misalnya "Tepuk tangan".')
    if (!f || !f.size) return setGalat('Pilih berkas suara.')
    if (f.size > BATAS) return setGalat('Berkas lebih dari 1 MB. Potong suaranya supaya lebih pendek.')
    const lama = await lamaSuara(f)
    if (lama === null) return setGalat('Browser tidak bisa memutar berkas ini. Pakai MP3 atau OGG.')
    if (lama > DETIK_MAKS) return setGalat(`Suara ${Math.round(lama)} detik. Maksimal ${DETIK_MAKS} detik supaya tidak mengganggu pemain.`)
    setSibuk(true)
    try {
      const siap = await siapkanUnggah('suara', f.name)
      if (!siap.ok) throw new PesanGalat(siap.galat)
      await unggahLangsung(siap.url, f)
      const h = await simpanSuara(siap.path, nama)
      if (h.galat) throw new PesanGalat(h.galat)
      form.current?.reset()
      router.refresh()
    } catch (e) {
      setGalat(pesanDari(e, 'Unggahan gagal karena koneksi atau server bermasalah. Coba lagi.'))
    }
    setSibuk(false)
  }

  return (
    <form ref={form} action={kirim} className="kartu kartu-isi tumpuk" aria-labelledby="judul-tambah-suara">
      <h2 id="judul-tambah-suara" className="judul-bagian">
        Tambah efek suara
      </h2>
      <div>
        <label className="label" htmlFor="nama-suara">
          Nama tombol
        </label>
        <input id="nama-suara" name="nama" className="input" maxLength={30} required placeholder="Nama yang tampil di soundboard" />
      </div>
      <div>
        <label className="label" htmlFor="berkas-suara">
          Berkas suara
        </label>
        <input
          id="berkas-suara"
          name="berkas"
          type="file"
          className="input"
          accept="audio/mpeg,audio/ogg,audio/wav,audio/mp4,audio/webm,.mp3,.ogg,.wav,.m4a,.webm"
          required
        />
        <p className="bantuan">MP3, OGG, WAV, M4A, atau WEBM. Paling besar 1 MB dan {DETIK_MAKS} detik.</p>
      </div>
      {galat && (
        <p className="galat-teks" role="alert">
          {galat}
        </p>
      )}
      <button type="submit" className="btn btn-primer" disabled={sibuk}>
        <Ikon n="unggah" /> {sibuk ? 'Mengunggah…' : 'Unggah'}
      </button>
    </form>
  )
}

export function DaftarSuara({ suara }: { suara: { id: string; nama: string; url: string }[] }) {
  const [sibuk, mulai] = useTransition()
  if (!suara.length)
    return (
      <p className="redup" style={{ padding: '0 24px 24px' }}>
        Belum ada efek suara. Soundboard di halaman tonton duel tampil setelah kamu mengunggah minimal satu suara.
      </p>
    )
  return (
    <ul className="daftar-segera">
      {suara.map((x) => (
        <li key={x.id}>
          <div className="baris-suara">
            <b>{x.nama}</b>
            <audio controls preload="none" src={x.url} aria-label={`Putar ${x.nama}`} />
          </div>
          <button type="button" className="btn btn-teks-bahaya" disabled={sibuk} onClick={() => mulai(() => hapusSuara(x.id))}>
            Hapus
          </button>
        </li>
      ))}
    </ul>
  )
}
