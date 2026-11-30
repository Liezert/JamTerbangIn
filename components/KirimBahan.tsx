'use client'
/* eslint-disable @next/next/no-img-element -- pratinjau berkas lokal lewat object URL */
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { catatKiriman, siapkanKiriman } from '@/lib/aksi-relawan'
import { ekstensiKiriman, periksaBerkasKiriman, TERIMA_BERKAS, ukuranBerkas } from '@/lib/relawan'
import { pesanDari, PesanGalat, unggahLangsung } from '@/lib/unggah'
import { Ikon } from './Ikon'

/** Satu berkas yang dipilih: pratinjau (gambar/PDF) lewat object URL lokal, belum terkirim. */
type Item = { id: string; file: File; url: string | null; galat: string | null }

const bisaDiintip = (f: File) => f.type.startsWith('image/') || f.type === 'application/pdf'

/** Unggah bahan soal relawan: pilih beberapa berkas, intip dan hapus yang salah, lalu kirim langsung ke Storage. */
export function KirimBahan({ rencanaId }: { rencanaId: string }) {
  const router = useRouter()
  const [daftar, setDaftar] = useState<Item[]>([])
  const [catatan, setCatatan] = useState('')
  const [proses, setProses] = useState('')
  const [terkirim, setTerkirim] = useState(0)
  // Object URL dilepas saat berkas dihapus dari daftar dan saat halaman ditinggalkan.
  const urlAktif = useRef(new Set<string>())
  useEffect(() => {
    const semua = urlAktif.current
    return () => semua.forEach((u) => URL.revokeObjectURL(u))
  }, [])

  function tambah(files: FileList | null) {
    setTerkirim(0)
    const baru: Item[] = []
    for (const f of Array.from(files ?? [])) {
      const id = `${f.name}:${f.size}:${f.lastModified}`
      if (daftar.some((x) => x.id === id) || baru.some((x) => x.id === id)) continue
      const url = bisaDiintip(f) ? URL.createObjectURL(f) : null
      if (url) urlAktif.current.add(url)
      baru.push({ id, file: f, url, galat: periksaBerkasKiriman(f.name, f.size)?.replace(`${f.name}: `, '') ?? null })
    }
    setDaftar((d) => [...d, ...baru])
  }

  function hapus(id: string) {
    const item = daftar.find((x) => x.id === id)
    if (item?.url) {
      URL.revokeObjectURL(item.url)
      urlAktif.current.delete(item.url)
    }
    setDaftar((d) => d.filter((x) => x.id !== id))
  }

  const siap = daftar.filter((x) => !x.galat)

  async function kirim() {
    setTerkirim(0)
    let ok = 0
    for (const [i, item] of siap.entries()) {
      const f = item.file
      setProses(`Mengunggah ${i + 1} dari ${siap.length}: ${f.name}`)
      try {
        const tautan = await siapkanKiriman(rencanaId, f.name, f.size)
        if (!tautan.ok) throw new PesanGalat(tautan.galat)
        await unggahLangsung(tautan.url, f)
        const h = await catatKiriman(rencanaId, tautan.path, f.name, catatan)
        if (h.galat) throw new PesanGalat(h.galat)
        ok++
        hapus(item.id)
      } catch (e) {
        const pesan = pesanDari(e, 'Unggahan terputus. Coba lagi.').replace(`${f.name}: `, '')
        setDaftar((d) => d.map((x) => (x.id === item.id ? { ...x, galat: pesan } : x)))
      }
    }
    setProses('')
    setTerkirim(ok)
    if (ok) {
      setCatatan('')
      router.refresh()
    }
  }

  const sibuk = !!proses
  return (
    <div className="tumpuk">
      <div>
        <label className="btn btn-sekunder pilih-berkas">
          <Ikon n="tambah" /> Pilih berkas bahan soal
          <input
            type="file"
            multiple
            accept={TERIMA_BERKAS}
            className="sr-only"
            disabled={sibuk}
            aria-describedby="bantuan-berkas"
            onChange={(e) => {
              tambah(e.target.files)
              // Dikosongkan agar berkas yang sama bisa dipilih lagi setelah dihapus dari daftar.
              e.target.value = ''
            }}
          />
        </label>
        <p className="bantuan" id="bantuan-berkas">
          PDF, Word (.doc/.docx), atau screenshot (PNG, JPG, WEBP). Maksimal 10 MB per berkas. Pilih lagi untuk menambah berkas.
        </p>
      </div>

      {daftar.length > 0 && (
        <ul className="pratinjau-berkas" aria-label="Berkas yang akan dikirim">
          {daftar.map((x) => (
            <li key={x.id} className={x.galat ? 'bermasalah' : undefined}>
              {x.url && x.file.type.startsWith('image/') ? (
                <img src={x.url} alt={`Pratinjau ${x.file.name}`} className="gambar-kecil" />
              ) : (
                <span className="gambar-kecil jenis-berkas" aria-hidden="true">
                  {ekstensiKiriman(x.file.name).toUpperCase() || 'FILE'}
                </span>
              )}
              <span className="info-berkas">
                <b>{x.file.name}</b>
                <span className="kecil redup">{ukuranBerkas(x.file.size)}</span>
                {x.galat && <span className="galat-teks">{x.galat}</span>}
              </span>
              <span className="deret-tombol">
                {x.url && (
                  <a href={x.url} target="_blank" rel="noopener" className="btn btn-hantu">
                    Lihat
                  </a>
                )}
                <button type="button" className="btn btn-teks-bahaya" disabled={sibuk} onClick={() => hapus(x.id)} aria-label={`Hapus ${x.file.name} dari daftar`}>
                  <Ikon n="sampah" /> Hapus
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      <div>
        <label className="label" htmlFor="catatan-bahan">
          Catatan untuk admin <span className="redup">(opsional)</span>
        </label>
        <textarea
          id="catatan-bahan"
          className="input"
          rows={2}
          maxLength={500}
          disabled={sibuk}
          value={catatan}
          onChange={(e) => setCatatan(e.target.value)}
          placeholder="Contoh: soal UTS semester 1, kunci jawaban ada di halaman terakhir."
        />
      </div>
      {proses && (
        <p className="kecil redup" role="status">
          {proses}
        </p>
      )}
      {terkirim > 0 && (
        <div className="pesan pesan-sukses" role="status">
          <Ikon n="centang" /> {terkirim} berkas terkirim. Terima kasih sudah membantu.
        </div>
      )}
      <button type="button" className="btn btn-primer" style={{ alignSelf: 'flex-start' }} disabled={sibuk || !siap.length} onClick={kirim}>
        <Ikon n="unggah" /> {sibuk ? 'Mengirim…' : siap.length ? `Kirim ${siap.length} berkas` : 'Kirim berkas'}
      </button>
    </div>
  )
}
