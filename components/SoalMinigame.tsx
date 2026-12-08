'use client'
import { useEffect, useRef, useState, useTransition, type ReactNode } from 'react'
import type { Umpan } from '@/lib/endless'
import type { SoalMain } from '@/lib/minigame-server'
import type { Jawaban } from '@/lib/soal'
import { KartuSoal } from './Latihan'

const PUTUS = 'Koneksi terputus. Periksa internet, lalu coba lagi.'
const terisi = (j: Jawaban) => (Array.isArray(j) ? j.some((x) => x.trim() !== '') : !!j)
const jam = (ms: number) => {
  const d = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(d / 60)}:${String(d % 60).padStart(2, '0')}`
}

/**
 * Soal minigame dengan batas waktu dari server. Saat waktu habis, jawaban yang sudah dipilih dikirim otomatis.
 * Pasang dengan key soal supaya isiannya kosong lagi untuk soal berikutnya.
 */
export function SoalMinigame(p: {
  main: NonNullable<SoalMain>
  judul: string
  kirim: (questionId: string, j: Jawaban) => Promise<{ umpan?: Umpan; galat?: string }>
  lanjut: () => void
  labelLanjut: string
  /** Tampil di bawah soal setelah dijawab, misalnya poin yang didapat. */
  hasil?: ReactNode
  /** Kembali sendiri setelah dijawab: 3 detik jika benar, 6 detik jika salah (sempat membaca kunci). Bisa ditahan. */
  otomatis?: boolean
}) {
  const [jawaban, setJawaban] = useState<Jawaban>(null)
  const [umpan, setUmpan] = useState<Umpan | null>(null)
  const [galat, setGalat] = useState('')
  const [proses, mulai] = useTransition()
  // Selisih jam browser dan server saat soal diterima, supaya hitung mundur mengikuti batas di server.
  const [selisih] = useState(() => Date.now() - p.main.kini)
  const [sisa, setSisa] = useState(p.main.batas - p.main.kini)
  const jRef = useRef(jawaban)
  const kirimP = useRef(p.kirim)
  const lanjutP = useRef(p.lanjut)
  const otomatisP = useRef(p.otomatis)
  const sibuk = useRef(false)
  const [mundur, setMundur] = useState<number | null>(null)
  useEffect(() => {
    jRef.current = jawaban
    kirimP.current = p.kirim
    lanjutP.current = p.lanjut
    otomatisP.current = p.otomatis
  })

  const kirimRef = useRef((otomatis: boolean) => {
    if (sibuk.current) return
    sibuk.current = true
    mulai(async () => {
      setGalat('')
      const r = await kirimP
        .current(p.main.soal.id, jRef.current)
        .catch(
          () =>
            ({ galat: otomatis ? 'Waktu habis, tetapi jawaban belum terkirim karena koneksi terputus. Coba lagi.' : PUTUS }) as {
              galat: string
              umpan?: Umpan
            },
        )
      sibuk.current = false
      if (r.umpan) {
        setUmpan(r.umpan)
        if (otomatisP.current) setMundur(r.umpan.hasil === 'benar' ? 3 : 6)
      } else setGalat(r.galat ?? PUTUS)
    })
  })

  useEffect(() => {
    if (umpan) return
    const t = setInterval(() => {
      const s = p.main.batas - (Date.now() - selisih)
      setSisa(s)
      if (s <= 0) {
        clearInterval(t)
        kirimRef.current(true)
      }
    }, 250)
    return () => clearInterval(t)
  }, [umpan, p.main.batas, selisih])

  useEffect(() => {
    if (mundur === null) return
    if (mundur <= 0) return lanjutP.current()
    const t = setTimeout(() => setMundur(mundur - 1), 1000)
    return () => clearTimeout(t)
  }, [mundur])

  // Kartu soal yang belum tampil utuh (di bawah papan Ular, atau di ponsel) digulir ke layar saat terbuka.
  const wadah = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = wadah.current
    if (!el) return
    const r = el.getBoundingClientRect()
    if (r.top < 0 || (r.bottom > innerHeight && r.top > 80)) el.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }, [])

  const kritis = !umpan && sisa <= 10_000
  return (
    <div className="soal-minigame" ref={wadah}>
      <KartuSoal
        soal={p.main.soal}
        jawaban={jawaban}
        ubah={setJawaban}
        umpan={umpan}
        papanSimbol={p.main.papanSimbol}
        kepala={
          <>
            <b>{p.judul}</b>
            {!umpan && (
              <span className={`waktu-soal mono${kritis ? ' kritis' : ''}`} role="timer" aria-label={`Sisa waktu ${jam(sisa)}`}>
                {' '}
                · {jam(sisa)}
              </span>
            )}
          </>
        }
        kirim={() => kirimRef.current(false)}
        aksi={
          umpan ? (
            <>
              {p.hasil}
              {mundur !== null && (
                <>
                  <span className="kecil redup">Lanjut otomatis dalam {mundur}</span>
                  <button type="button" className="btn btn-sekunder" onClick={() => setMundur(null)}>
                    Tahan
                  </button>
                </>
              )}
              <button type="button" className="btn btn-primer" onClick={p.lanjut} autoFocus>
                {p.labelLanjut}
              </button>
            </>
          ) : (
            <>
              {galat && (
                <p className="galat-teks" role="alert" style={{ marginTop: 0 }}>
                  {galat}
                </p>
              )}
              <button type="submit" className="btn btn-primer" disabled={proses || !terisi(jawaban)}>
                {proses ? 'Memeriksa…' : 'Jawab'}
              </button>
            </>
          )
        }
      />
    </div>
  )
}
