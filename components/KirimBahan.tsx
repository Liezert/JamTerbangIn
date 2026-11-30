'use client'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { catatKiriman, siapkanKiriman } from '@/lib/aksi-relawan'
import { periksaBerkasKiriman, TERIMA_BERKAS } from '@/lib/relawan'
import { pesanDari, PesanGalat, unggahLangsung } from '@/lib/unggah'
import { Ikon } from './Ikon'

/** Unggah bahan soal relawan: beberapa berkas sekaligus, langsung ke Storage, lalu dicatat di server. */
export function KirimBahan({ rencanaId }: { rencanaId: string }) {
  const router = useRouter()
  const pilih = useRef<HTMLInputElement>(null)
  const [berkas, setBerkas] = useState<File[]>([])
  const [catatan, setCatatan] = useState('')
  const [proses, setProses] = useState('')
  const [galat, setGalat] = useState<string[]>([])
  const [terkirim, setTerkirim] = useState(0)

  async function kirim() {
    setGalat([])
    setTerkirim(0)
    const salah: string[] = []
    let ok = 0
    for (const [i, f] of berkas.entries()) {
      setProses(`Mengunggah ${i + 1} dari ${berkas.length}: ${f.name}`)
      try {
        const awal = periksaBerkasKiriman(f.name, f.size)
        if (awal) throw new PesanGalat(awal)
        const siap = await siapkanKiriman(rencanaId, f.name, f.size)
        if (!siap.ok) throw new PesanGalat(siap.galat)
        await unggahLangsung(siap.url, f)
        const h = await catatKiriman(rencanaId, siap.path, f.name, catatan)
        if (h.galat) throw new PesanGalat(h.galat)
        ok++
      } catch (e) {
        salah.push(`${f.name}: ${pesanDari(e, 'Unggahan terputus. Coba lagi.').replace(`${f.name}: `, '')}`)
      }
    }
    setProses('')
    setGalat(salah)
    setTerkirim(ok)
    if (ok) {
      setBerkas([])
      setCatatan('')
      if (pilih.current) pilih.current.value = ''
      router.refresh()
    }
  }

  const sibuk = !!proses
  return (
    <div className="tumpuk">
      <div>
        <label className="label" htmlFor="berkas-bahan">
          Berkas bahan soal
        </label>
        <input
          ref={pilih}
          id="berkas-bahan"
          type="file"
          multiple
          accept={TERIMA_BERKAS}
          className="input"
          disabled={sibuk}
          aria-describedby="bantuan-berkas"
          onChange={(e) => {
            setBerkas(Array.from(e.target.files ?? []))
            setTerkirim(0)
            setGalat([])
          }}
        />
        <p className="bantuan" id="bantuan-berkas">
          PDF, Word (.doc/.docx), atau screenshot (PNG, JPG, WEBP). Maksimal 10 MB per berkas. Boleh pilih beberapa berkas sekaligus.
        </p>
      </div>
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
      {galat.length > 0 && (
        <div className="pesan pesan-galat" role="alert">
          <Ikon n="awas" />
          <span>
            {galat.map((g) => (
              <span key={g} style={{ display: 'block' }}>
                {g}
              </span>
            ))}
          </span>
        </div>
      )}
      <button type="button" className="btn btn-primer" style={{ alignSelf: 'flex-start' }} disabled={sibuk || !berkas.length} onClick={kirim}>
        <Ikon n="unggah" /> {sibuk ? 'Mengirim…' : berkas.length ? `Kirim ${berkas.length} berkas` : 'Kirim berkas'}
      </button>
    </div>
  )
}
