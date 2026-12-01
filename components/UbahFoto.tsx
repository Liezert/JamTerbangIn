'use client'
import { useRouter } from 'next/navigation'
import { useRef, useState, useTransition } from 'react'
import { hapusFoto, siapkanFoto, simpanFoto } from '@/lib/aksi-peserta'
import { PesanGalat, pesanDari, unggahLangsung } from '@/lib/unggah'
import { Ikon } from './Ikon'

const SISI = 256

/** Potong bagian tengah gambar menjadi persegi dan kecilkan ke JPG 256 piksel, supaya unggahan kecil dan cepat dimuat. */
async function kecilkan(f: File): Promise<File> {
  if (!f.type.startsWith('image/')) throw new PesanGalat('Pilih berkas gambar, misalnya JPG, PNG, atau WEBP.')
  if (f.size > 15 * 1024 * 1024) throw new PesanGalat('Gambar lebih dari 15 MB. Pilih gambar yang lebih kecil.')
  let g: ImageBitmap
  try {
    g = await createImageBitmap(f)
  } catch {
    throw new PesanGalat('Gambar ini tidak bisa dibaca. Pilih gambar lain.')
  }
  const sisi = Math.min(g.width, g.height)
  const kanvas = document.createElement('canvas')
  kanvas.width = kanvas.height = SISI
  const k = kanvas.getContext('2d')!
  k.fillStyle = '#ffffff'
  k.fillRect(0, 0, SISI, SISI)
  k.drawImage(g, (g.width - sisi) / 2, (g.height - sisi) / 2, sisi, sisi, 0, 0, SISI, SISI)
  g.close()
  const blob = await new Promise<Blob | null>((ok) => kanvas.toBlob(ok, 'image/jpeg', 0.88))
  if (!blob) throw new PesanGalat('Gambar belum bisa diproses. Coba lagi.')
  return new File([blob], 'foto.jpg', { type: 'image/jpeg' })
}

/** Tombol pasang, ganti, dan hapus foto profil di profil sendiri. */
export function UbahFoto({ adaFoto }: { adaFoto: boolean }) {
  const router = useRouter()
  const input = useRef<HTMLInputElement>(null)
  const [galat, setGalat] = useState('')
  const [proses, mulai] = useTransition()

  function pasang(f: File) {
    mulai(async () => {
      setGalat('')
      try {
        const foto = await kecilkan(f)
        const siap = await siapkanFoto()
        if (!siap.ok) throw new PesanGalat(siap.galat)
        await unggahLangsung(siap.url, foto)
        const h = await simpanFoto(siap.path)
        if (h.galat) throw new PesanGalat(h.galat)
        router.refresh()
      } catch (e) {
        setGalat(pesanDari(e, 'Foto belum terunggah karena koneksi terputus. Coba lagi.'))
      }
    })
  }

  function buang() {
    mulai(async () => {
      setGalat('')
      const h = await hapusFoto().catch(() => ({ galat: 'Foto belum terhapus karena koneksi terputus. Coba lagi.' }))
      if (h.galat) return setGalat(h.galat)
      router.refresh()
    })
  }

  return (
    <div className="ubah-foto">
      <div className="deret-tombol">
        <button type="button" className="btn btn-sekunder" disabled={proses} onClick={() => input.current?.click()}>
          <Ikon n="gambar" /> {proses ? 'Menyimpan…' : adaFoto ? 'Ganti foto' : 'Pasang foto'}
        </button>
        {adaFoto && (
          <button type="button" className="btn btn-hantu" disabled={proses} onClick={buang}>
            Hapus foto
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        aria-label="Pilih foto profil"
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) pasang(f)
        }}
      />
      {galat ? (
        <p className="galat-teks" role="alert" style={{ marginTop: 0 }}>
          {galat}
        </p>
      ) : (
        <p className="kecil redup">Foto dipotong persegi dari bagian tengahnya dan bisa dilihat peserta lain.</p>
      )}
    </div>
  )
}
