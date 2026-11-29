'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { prosesImpor, siapkanUnggah } from '@/lib/aksi-admin'
import { PesanGalat, pesanDari, unggahLangsung } from '@/lib/unggah'
import { Ikon } from '../Ikon'

const BATAS = 50 * 1024 * 1024

export function Impor() {
  const router = useRouter()
  const input = useRef<HTMLInputElement>(null)
  const [tahap, setTahap] = useState<'diam' | 'unggah' | 'periksa' | 'buka'>('diam')
  const [galat, setGalat] = useState<string[]>([])
  const [nama, setNama] = useState('')
  const [seret, setSeret] = useState(false)

  async function proses(f: File) {
    setGalat([])
    setNama(f.name)
    if (!/\.(json|zip)$/i.test(f.name)) return setGalat(['File harus berakhiran .json atau .zip.'])
    if (f.size > BATAS) return setGalat(['File lebih dari 50 MB. Kecilkan gambar di dalamnya, lalu unggah ulang.'])
    try {
      setTahap('unggah')
      const siap = await siapkanUnggah('impor', f.name)
      if (!siap.ok) throw new PesanGalat(siap.galat)
      await unggahLangsung(siap.url, f)
      setTahap('periksa')
      const h = await prosesImpor(siap.path, f.name)
      if (!h.ok) {
        setGalat(h.galat)
        setTahap('diam')
        return
      }
      setTahap('buka')
      router.push(`/admin/bank/${h.bankId}`)
    } catch (e) {
      setGalat([pesanDari(e, 'Impor gagal karena koneksi atau server bermasalah. Coba unggah ulang.')])
      setTahap('diam')
    }
  }

  const sibuk = tahap !== 'diam'
  return (
    <section aria-label="Impor bank soal" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div
        className={`dropzone ${seret ? 'aktif' : ''}`}
        onDragOver={(e) => {
          e.preventDefault()
          setSeret(true)
        }}
        onDragLeave={() => setSeret(false)}
        onDrop={(e) => {
          e.preventDefault()
          setSeret(false)
          const f = e.dataTransfer.files[0]
          if (f && !sibuk) proses(f)
        }}
      >
        <span className="ikon-kotak">
          <Ikon n="unggah" />
        </span>
        <div className="isi">
          <b>Tarik file .json atau .zip ke sini</b>
          <p className="kecil redup">File diperiksa dulu sebelum disimpan. Soal tanpa kunci tetap masuk sebagai draf.</p>
        </div>
        <Link href="/panduan-format" className="btn btn-hantu">
          Lihat panduan format
        </Link>
        <button type="button" className="btn btn-primer" disabled={sibuk} onClick={() => input.current?.click()}>
          {tahap === 'unggah' ? 'Mengunggah…' : tahap === 'periksa' ? 'Memeriksa…' : tahap === 'buka' ? 'Membuka editor…' : 'Pilih file'}
        </button>
        <input
          ref={input}
          type="file"
          accept=".json,.zip,application/json,application/zip"
          hidden
          aria-label="Pilih file bank soal"
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) proses(f)
          }}
        />
      </div>
      <p className="sr-only" role="status">
        {tahap === 'unggah' ? `Mengunggah ${nama}` : tahap === 'periksa' ? `Memeriksa ${nama}` : ''}
      </p>
      {galat.length > 0 && (
        <div className="pesan pesan-galat" role="alert">
          <Ikon n="awas" />
          <div>
            <b>
              {nama} ditolak. Perbaiki {galat.length} kesalahan berikut, lalu unggah ulang. Tidak ada yang disimpan.
            </b>
            <ul className="daftar-galat">
              {galat.slice(0, 300).map((g, i) => (
                <li key={i}>{g}</li>
              ))}
              {galat.length > 300 && <li>Dan {galat.length - 300} kesalahan lain.</li>}
            </ul>
          </div>
        </div>
      )}
    </section>
  )
}
