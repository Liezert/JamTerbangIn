'use client'
/* eslint-disable @next/next/no-img-element -- pratinjau berkas lokal (object URL) sebelum diunggah */
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition, type KeyboardEvent, type PointerEvent } from 'react'
import { hapusFoto, siapkanFoto, simpanFoto } from '@/lib/aksi-peserta'
import { batasi, letak, SISI_FOTO as SISI, zMaks, type Gambar, type Potong } from '@/lib/potong'
import { PesanGalat, pesanDari, unggahLangsung } from '@/lib/unggah'
import { Ikon } from './Ikon'

async function baca(f: File): Promise<Gambar> {
  if (!f.type.startsWith('image/')) throw new PesanGalat('Pilih berkas gambar, misalnya JPG, PNG, atau WEBP.')
  if (f.size > 15 * 1024 * 1024) throw new PesanGalat('Gambar lebih dari 15 MB. Pilih gambar yang lebih kecil.')
  try {
    const bitmap = await createImageBitmap(f)
    return { bitmap, url: URL.createObjectURL(f), w: bitmap.width, h: bitmap.height }
  } catch {
    throw new PesanGalat('Gambar ini tidak bisa dibaca. Pilih gambar lain.')
  }
}

/** Potongan pilihan peserta dikecilkan ke JPG 256 piksel, supaya unggahan kecil dan cepat dimuat. */
async function keJpg(g: Gambar, p: Potong): Promise<File> {
  const s = Math.min(g.w, g.h) / p.z
  const kanvas = document.createElement('canvas')
  kanvas.width = kanvas.height = SISI
  const k = kanvas.getContext('2d')!
  k.fillStyle = '#ffffff'
  k.fillRect(0, 0, SISI, SISI)
  k.imageSmoothingQuality = 'high'
  k.drawImage(g.bitmap, p.cx - s / 2, p.cy - s / 2, s, s, 0, 0, SISI, SISI)
  const blob = await new Promise<Blob | null>((ok) => kanvas.toBlob(ok, 'image/jpeg', 0.88))
  if (!blob) throw new PesanGalat('Gambar belum bisa diproses. Coba lagi.')
  return new File([blob], 'foto.jpg', { type: 'image/jpeg' })
}

const PANAH: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }

/** Pasang, atur (geser dan perbesar), ganti, dan hapus foto profil di profil sendiri. */
export function UbahFoto({ nama, adaFoto }: { nama: string; adaFoto: boolean }) {
  const router = useRouter()
  const input = useRef<HTMLInputElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const seret = useRef<{ x: number; y: number; p: Potong } | null>(null)
  const [gambar, setGambar] = useState<Gambar | null>(null)
  const [potong, setPotong] = useState<Potong>({ cx: 0, cy: 0, z: 1 })
  const [galat, setGalat] = useState('')
  const [proses, mulai] = useTransition()

  useEffect(() => {
    if (gambar && !dialog.current?.open) dialog.current?.showModal()
  }, [gambar])

  async function pilih(f: File) {
    setGalat('')
    try {
      const g = await baca(f)
      setPotong({ cx: g.w / 2, cy: g.h / 2, z: 1 })
      setGambar(g)
    } catch (e) {
      setGalat(pesanDari(e, 'Gambar ini tidak bisa dibaca. Pilih gambar lain.'))
    }
  }

  function tutup() {
    if (gambar) {
      URL.revokeObjectURL(gambar.url)
      gambar.bitmap.close()
    }
    setGambar(null)
  }

  function simpan() {
    const g = gambar!
    mulai(async () => {
      setGalat('')
      try {
        const foto = await keJpg(g, potong)
        const siap = await siapkanFoto()
        if (!siap.ok) throw new PesanGalat(siap.galat)
        await unggahLangsung(siap.url, foto)
        const h = await simpanFoto(siap.path)
        if (h.galat) throw new PesanGalat(h.galat)
        dialog.current?.close()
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

  /** Seret dengan jari atau tetikus: foto ikut arah seretan. */
  function gerak(e: PointerEvent<HTMLDivElement>) {
    const a = seret.current
    if (!a || !gambar) return
    const k = Math.min(gambar.w, gambar.h) / a.p.z / e.currentTarget.clientWidth
    setPotong(batasi(gambar, { ...a.p, cx: a.p.cx - (e.clientX - a.x) * k, cy: a.p.cy - (e.clientY - a.y) * k }))
  }

  function panah(e: KeyboardEvent<HTMLDivElement>) {
    const arah = PANAH[e.key]
    if (!arah || !gambar) return
    e.preventDefault()
    const langkah = Math.min(gambar.w, gambar.h) / potong.z / 20
    setPotong(batasi(gambar, { ...potong, cx: potong.cx - arah[0] * langkah, cy: potong.cy - arah[1] * langkah }))
  }

  const bingkai = (kelas: string) =>
    gambar && (
      <span className={`${kelas} potong-isi`} aria-hidden="true">
        <img src={gambar.url} alt="" style={letak(gambar, potong)} draggable={false} />
      </span>
    )

  return (
    <div className="ubah-foto">
      <div className="deret-tombol">
        <button type="button" className="btn btn-sekunder" disabled={proses} onClick={() => input.current?.click()}>
          <Ikon n="gambar" /> {adaFoto ? 'Ganti foto' : 'Pasang foto'}
        </button>
        {adaFoto && (
          <button type="button" className="btn btn-hantu" disabled={proses} onClick={buang}>
            {proses && !gambar ? 'Menghapus…' : 'Hapus foto'}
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
          if (f) pilih(f)
        }}
      />
      {galat && !gambar ? (
        <p className="galat-teks" role="alert" style={{ marginTop: 0 }}>
          {galat}
        </p>
      ) : (
        <p className="kecil redup">Setelah memilih foto, kamu bisa mengatur bagian yang tampil. Foto bisa dilihat peserta lain.</p>
      )}

      <dialog ref={dialog} className="dialog dialog-foto" aria-labelledby="judul-foto" onClose={tutup} onCancel={(e) => proses && e.preventDefault()}>
        {gambar && (
          <>
            <h2 id="judul-foto">Atur foto profil</h2>
            <p>Seret foto untuk memilih bagian yang tampil, lalu perbesar bila perlu.</p>
            <div className="potong-tata">
              <div
                className="potong"
                tabIndex={0}
                role="group"
                aria-label="Bingkai foto. Geser foto dengan tombol panah."
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId)
                  seret.current = { x: e.clientX, y: e.clientY, p: potong }
                }}
                onPointerMove={gerak}
                onPointerUp={() => (seret.current = null)}
                onPointerCancel={() => (seret.current = null)}
                onKeyDown={panah}
              >
                {bingkai('potong-besar')}
              </div>
              <div className="potong-pratinjau">
                <p className="kecil redup">Pratinjau</p>
                <div className="pratinjau-profil">
                  {bingkai('avatar avatar-besar')}
                  <b>{nama}</b>
                </div>
                <div className="pratinjau-baris">
                  {bingkai('avatar')}
                  <span>{nama}</span>
                </div>
              </div>
            </div>
            <label className="perbesar">
              <span className="kecil">Perbesar</span>
              <input
                type="range"
                min={1}
                max={zMaks(gambar)}
                step={0.01}
                value={potong.z}
                disabled={zMaks(gambar) === 1}
                onChange={(e) => setPotong(batasi(gambar, { ...potong, z: Number(e.target.value) }))}
              />
            </label>
            {galat && (
              <p className="galat-teks" role="alert">
                {galat}
              </p>
            )}
            <div className="dialog-aksi">
              <button type="button" className="btn btn-hantu" disabled={proses} onClick={() => dialog.current?.close()}>
                Batal
              </button>
              <button type="button" className="btn btn-primer" disabled={proses} onClick={simpan}>
                {proses ? 'Menyimpan…' : 'Simpan foto'}
              </button>
            </div>
          </>
        )}
      </dialog>
    </div>
  )
}
