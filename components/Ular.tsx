'use client'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { akhiriUlar, jawabUlar, makanApel, mulaiUlar } from '@/lib/aksi-minigame'
import { bunyi } from '@/lib/audio'
import { POIN_ULAR, sasaranBerikut, terlewati, type BarisPapan } from '@/lib/minigame'
import type { SoalMain } from '@/lib/minigame-server'
import type { Jawaban } from '@/lib/soal'
import { SPRITE, WARNA } from '@/lib/sprite'
import { TOMBOL } from '@/lib/stik'
import { SoalMinigame } from './SoalMinigame'
import { useStik } from './useStik'

const N = 16
const SEL = 18
type Titik = { x: number; y: number }
type Fase = 'siap' | 'hitung' | 'main' | 'soal' | 'jeda' | 'kalah'
const ARAH: Record<string, Titik> = { atas: { x: 0, y: -1 }, bawah: { x: 0, y: 1 }, kiri: { x: -1, y: 0 }, kanan: { x: 1, y: 0 } }
const TOMBOL_ARAH: Record<string, keyof typeof ARAH> = {
  ArrowUp: 'atas',
  ArrowDown: 'bawah',
  ArrowLeft: 'kiri',
  ArrowRight: 'kanan',
  w: 'atas',
  s: 'bawah',
  a: 'kiri',
  d: 'kanan',
}
const PUTUS = 'Koneksi terputus. Periksa internet, lalu coba lagi.'
/** Ular makin cepat tiap apel: 150 ms per langkah, turun 5 ms per apel, paling cepat 65 ms. */
const tempo = (apel: number) => Math.max(65, 150 - apel * 5)

function apelBaru(ular: Titik[]): Titik {
  const kosong: Titik[] = []
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!ular.some((t) => t.x === x && t.y === y)) kosong.push({ x, y })
  return kosong[Math.floor(Math.random() * kosong.length)] ?? { x: 0, y: 0 }
}

const awalUlar = (): Titik[] => [
  { x: 5, y: 8 },
  { x: 4, y: 8 },
  { x: 3, y: 8 },
]

function gambar(c: CanvasRenderingContext2D, ular: Titik[], apel: Titik, arah: Titik) {
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      c.fillStyle = (x + y) % 2 ? '#1f2147' : '#191a3a'
      c.fillRect(x * SEL, y * SEL, SEL, SEL)
    }
  // Apel: sprite 9x9 digambar dua kali lipat, pas satu sel.
  SPRITE.apel[0].forEach((baris, py) =>
    [...baris].forEach((h, px) => {
      if (h === '.') return
      c.fillStyle = WARNA[h]
      c.fillRect(apel.x * SEL + px * 2, apel.y * SEL + py * 2, 2, 2)
    }),
  )
  ular.forEach((t, i) => {
    c.fillStyle = '#0f3d1f'
    c.fillRect(t.x * SEL, t.y * SEL, SEL, SEL)
    c.fillStyle = i === 0 ? '#6bd16b' : i % 2 ? '#2f8f46' : '#4cb94c'
    c.fillRect(t.x * SEL + 2, t.y * SEL + 2, SEL - 4, SEL - 4)
  })
  // Mata di kepala, menghadap arah gerak.
  const k = ular[0]
  const cx = k.x * SEL + SEL / 2 + arah.x * 3
  const cy = k.y * SEL + SEL / 2 + arah.y * 3
  const [dx, dy] = arah.x ? [0, 4] : [4, 0]
  for (const s of [-1, 1]) {
    c.fillStyle = '#ffffff'
    c.fillRect(cx + s * dx - 2, cy + s * dy - 2, 4, 4)
    c.fillStyle = '#191a3a'
    c.fillRect(cx + s * dx - 1 + arah.x, cy + s * dy - 1 + arah.y, 2, 2)
  }
}

export function Ular(p: { userId: string; papan: BarisPapan[]; terbaik: number | null }) {
  const router = useRouter()
  const kanvas = useRef<HTMLCanvasElement>(null)
  const [fase, setFase] = useState<Fase>('siap')
  const [skor, setSkor] = useState(0)
  const [jumlahApel, setJumlahApel] = useState(0)
  const [soal, setSoal] = useState<SoalMain>(null)
  const [hasil, setHasil] = useState<string | null>(null)
  const [kabar, setKabar] = useState('')
  const [galat, setGalat] = useState('')
  const id = useRef<string | null>(null)
  const ular = useRef(awalUlar())
  const apel = useRef<Titik>({ x: 11, y: 8 })
  const arah = useRef<Titik>(ARAH.kanan)
  const antrean = useRef<Titik[]>([])
  const faseRef = useRef<Fase>('siap')
  const skorRef = useRef(0)
  const panggung = useRef<HTMLElement>(null)
  const [hitung, setHitung] = useState(3)

  const ganti = (f: Fase) => {
    faseRef.current = f
    setFase(f)
  }
  /** Hitung mundur 3-2-1 sebelum ular bergerak (mulai, lanjut dari jeda, kembali dari soal). */
  const mulaiHitung = useCallback(() => {
    setHitung(3)
    ganti('hitung')
    bunyi('hitung')
  }, [])
  useEffect(() => {
    if (fase !== 'hitung') return
    const t = setTimeout(() => {
      if (hitung > 1) {
        setHitung(hitung - 1)
        bunyi('hitung')
      } else {
        bunyi('mulai')
        setHasil(null)
        ganti('main')
      }
    }, 650)
    return () => clearTimeout(t)
  }, [fase, hitung])
  const lukis = useCallback(() => {
    const c = kanvas.current?.getContext('2d')
    if (c) gambar(c, ular.current, apel.current, arah.current)
  }, [])
  useEffect(lukis, [lukis])

  const belok = useCallback((nama: keyof typeof ARAH) => {
    const f = faseRef.current
    if (f !== 'main') return
    const a = ARAH[nama]
    const akhir = antrean.current.at(-1) ?? arah.current
    // Tidak bisa berbalik arah, dan tekanan ganda dalam satu langkah diantrekan supaya belokan cepat tidak hilang.
    if (a.x === -akhir.x && a.y === -akhir.y) return
    if (a.x === akhir.x && a.y === akhir.y) return
    if (antrean.current.length < 2) antrean.current.push(a)
  }, [])

  async function mulai() {
    setGalat('')
    setKabar('')
    const r = await mulaiUlar().catch(() => ({ galat: PUTUS }) as { id?: string; galat?: string })
    if (!r.id) return setGalat(r.galat ?? PUTUS)
    id.current = r.id
    ular.current = awalUlar()
    arah.current = ARAH.kanan
    antrean.current = []
    apel.current = apelBaru(ular.current)
    skorRef.current = 0
    setSkor(0)
    setJumlahApel(0)
    setHasil(null)
    lukis()
    mulaiHitung()
  }

  const kalah = useCallback(async () => {
    bunyi('tabrak')
    ganti('kalah')
    if (id.current) await akhiriUlar(id.current).catch(() => null)
    router.refresh()
  }, [router])

  const makan = useCallback(async () => {
    ganti('soal')
    setHasil(null)
    const r = await makanApel(id.current!).catch(() => ({ galat: PUTUS }) as Awaited<ReturnType<typeof makanApel>>)
    if (r.main) return setSoal(r.main)
    // Tanpa soal (belum ada bank siap atau koneksi putus): apel tetap dimakan, permainan lanjut.
    if (r.galat) setGalat(r.galat)
    ganti('main')
  }, [])

  // Satu langkah ular per tempo, hanya selama fase main.
  useEffect(() => {
    if (fase !== 'main') return
    const t = setInterval(() => {
      const a = antrean.current.shift() ?? arah.current
      arah.current = a
      const kepala = { x: ular.current[0].x + a.x, y: ular.current[0].y + a.y }
      const makanIni = kepala.x === apel.current.x && kepala.y === apel.current.y
      const badan = makanIni ? ular.current : ular.current.slice(0, -1)
      if (kepala.x < 0 || kepala.y < 0 || kepala.x >= N || kepala.y >= N || badan.some((b) => b.x === kepala.x && b.y === kepala.y)) {
        clearInterval(t)
        lukis()
        void kalah()
        return
      }
      ular.current = [kepala, ...badan]
      if (makanIni) {
        bunyi('makan')
        apel.current = apelBaru(ular.current)
        setJumlahApel((n) => n + 1)
        clearInterval(t)
        lukis()
        void makan()
        return
      }
      lukis()
    }, tempo(jumlahApel))
    return () => clearInterval(t)
  }, [fase, jumlahApel, kalah, makan, lukis])

  const jedaAtauLanjut = useCallback(() => {
    if (faseRef.current === 'main') ganti('jeda')
    else mulaiHitung()
  }, [mulaiHitung])

  // Tab disembunyikan: permainan dijeda supaya ular tidak menabrak tanpa terlihat.
  useEffect(() => {
    const cek = () => document.hidden && (faseRef.current === 'main' || faseRef.current === 'hitung') && ganti('jeda')
    document.addEventListener('visibilitychange', cek)
    return () => document.removeEventListener('visibilitychange', cek)
  }, [])

  useEffect(() => {
    function tekan(e: KeyboardEvent) {
      if ((e.target as HTMLElement).closest('input, textarea, select, [contenteditable]')) return
      const nama = TOMBOL_ARAH[e.key] ?? TOMBOL_ARAH[e.key.toLowerCase()]
      if (faseRef.current === 'main' && nama) {
        e.preventDefault()
        belok(nama)
      } else if ((e.key === ' ' || e.key === 'Escape' || e.key === 'p') && (faseRef.current === 'main' || faseRef.current === 'jeda')) {
        e.preventDefault()
        jedaAtauLanjut()
      }
    }
    window.addEventListener('keydown', tekan)
    return () => window.removeEventListener('keydown', tekan)
  }, [belok, jedaAtauLanjut])

  useStik((t) => {
    if (t === TOMBOL.dpadAtas) belok('atas')
    else if (t === TOMBOL.dpadBawah) belok('bawah')
    else if (t === TOMBOL.dpadKiri) belok('kiri')
    else if (t === TOMBOL.dpadKanan) belok('kanan')
    else if (t === TOMBOL.mulai && (faseRef.current === 'main' || faseRef.current === 'jeda')) jedaAtauLanjut()
  })

  // Usap di papan untuk berbelok di ponsel.
  const sentuh = useRef<Titik | null>(null)

  async function jawab(questionId: string, j: Jawaban) {
    const lama = skorRef.current
    const r = await jawabUlar(id.current!, questionId, j)
    if (r.skor !== undefined) {
      skorRef.current = r.skor
      setSkor(r.skor)
    }
    if (!r.umpan) return { galat: r.galat ?? PUTUS }
    const naik = (r.skor ?? lama) > lama
    setHasil(naik ? `+${POIN_ULAR} poin` : 'Tidak ada poin')
    const lewat = terlewati(p.papan, p.userId, lama, r.skor ?? lama)
    if (lewat.length) setKabar(`Kamu melewati ${lewat.join(', ')}!`)
    return { umpan: r.umpan }
  }

  /** Kembali dari soal: gulir ke papan (di ponsel soal ada di bawahnya), lalu hitung mundur sebelum ular bergerak lagi. */
  function lanjut() {
    setSoal(null)
    const el = panggung.current
    if (el) {
      const r = el.getBoundingClientRect()
      if (r.top < 0 || r.bottom > innerHeight) el.scrollIntoView({ block: 'start', behavior: 'smooth' })
    }
    mulaiHitung()
  }

  const sasaran = sasaranBerikut(p.papan, p.userId, skor)
  const rekorBaru = fase === 'kalah' && skor > 0 && skor > (p.terbaik ?? 0)

  return (
    <div className="ular">
      <section className="kartu ular-panggung" aria-label="Papan Ular" ref={panggung}>
        <div className="ular-atas">
          <div>
            <b className="mono skor-ular">{skor}</b> poin
          </div>
          <div className="kecil redup">
            {jumlahApel} apel · terbaikmu {p.terbaik ?? 0}
          </div>
        </div>
        <div
          className="ular-papan"
          onTouchStart={(e) => (sentuh.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
          onTouchEnd={(e) => {
            const a = sentuh.current
            if (!a) return
            const dx = e.changedTouches[0].clientX - a.x
            const dy = e.changedTouches[0].clientY - a.y
            if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return
            belok(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'kanan' : 'kiri') : dy > 0 ? 'bawah' : 'atas')
          }}
        >
          <canvas ref={kanvas} width={N * SEL} height={N * SEL} aria-label={`Papan ular, ${skor} poin`} role="img" />
          {fase !== 'main' && fase !== 'soal' && (
            <div className="ular-tirai">
              {fase === 'siap' && (
                <>
                  <p>Arahkan ular ke apel. Tiap apel membuka satu soal dari bank soal JamTerbangIn; jawab benar untuk +{POIN_ULAR} poin.</p>
                  <button type="button" className="btn btn-primer" onClick={mulai} autoFocus>
                    Mulai
                  </button>
                </>
              )}
              {fase === 'hitung' && (
                <>
                  {hasil && <p>{hasil}</p>}
                  <p className="hitung-mundur" key={hitung} aria-live="assertive">
                    {hitung}
                  </p>
                </>
              )}
              {fase === 'jeda' && (
                <>
                  <p>Permainan dijeda.</p>
                  <button type="button" className="btn btn-primer" onClick={mulaiHitung} autoFocus>
                    Lanjut
                  </button>
                </>
              )}
              {fase === 'kalah' && (
                <>
                  <p className="judul-kalah">{rekorBaru ? 'Rekor baru!' : 'Ular menabrak'}</p>
                  <p>
                    {skor} poin dari {jumlahApel} apel.
                  </p>
                  <button type="button" className="btn btn-primer" onClick={mulai} autoFocus>
                    Main lagi
                  </button>
                </>
              )}
            </div>
          )}
        </div>
        <div className="ular-dpad" aria-label="Tombol arah">
          {(['atas', 'kiri', 'kanan', 'bawah'] as const).map((n) => (
            <button
              key={n}
              type="button"
              className={`btn btn-sekunder dpad-${n}`}
              onClick={() => belok(n)}
              aria-label={`Belok ${n}`}
              disabled={fase !== 'main'}
            >
              {{ atas: '▲', kiri: '◀', kanan: '▶', bawah: '▼' }[n]}
            </button>
          ))}
        </div>
        <div role="status" className="kebun-kabar">
          {kabar && <p className="kabar">{kabar}</p>}
          {galat && <p className="galat-teks">{galat}</p>}
          {sasaran ? (
            <p className="kecil">
              Kurang <b>{sasaran.kurang} poin</b> lagi untuk melewati <b>{sasaran.username}</b>.
            </p>
          ) : (
            skor > 0 && <p className="kecil">Kamu memimpin papan Ular!</p>
          )}
          <p className="kecil redup">Panah atau WASD untuk berbelok, Spasi untuk jeda. Di ponsel, usap papan atau pakai tombol arah.</p>
        </div>
      </section>
      {soal && (
        <SoalMinigame
          key={`${jumlahApel}:${soal.soal.id}`}
          main={soal}
          judul={`Soal apel ke-${jumlahApel}`}
          kirim={jawab}
          lanjut={lanjut}
          labelLanjut="Lanjut main"
          otomatis
          hasil={hasil && <p className={`hasil-siram ${hasil.startsWith('+') ? 'tumbuh' : 'petir'}`}>{hasil}</p>}
        />
      )}
    </div>
  )
}
