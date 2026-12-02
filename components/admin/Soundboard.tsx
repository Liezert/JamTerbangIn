'use client'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition, type KeyboardEvent, type PointerEvent } from 'react'
import { hapusSuara, siapkanUnggah, simpanSuara } from '@/lib/aksi-admin'
import { detik, DETIK_MAKS, jendelaBaru, puncak, RATE_POTONGAN, wav, type Jendela } from '@/lib/suara'
import { PesanGalat, pesanDari, unggahLangsung } from '@/lib/unggah'
import { Ikon } from '../Ikon'

/** Berkas asli hanya dibaca di browser; yang diunggah adalah potongannya. */
const BATAS_ASLI = 20 * 1024 * 1024
const BATAS = 1024 * 1024
const BATANG = 96

type Berkas = { buf: AudioBuffer; batang: number[] }
type Tarik = { jenis: 'awal' | 'akhir' | 'geser'; geser: number }

/** Potongan dirender ulang ke mono 32 kHz dengan pudar 10 ms di kedua ujung supaya tidak berbunyi klik. */
async function potong(buf: AudioBuffer, { mulai, selesai }: Jendela) {
  const lama = selesai - mulai
  const off = new OfflineAudioContext(1, Math.ceil(lama * RATE_POTONGAN), RATE_POTONGAN)
  const src = off.createBufferSource()
  src.buffer = buf
  const g = off.createGain()
  g.gain.setValueAtTime(0, 0)
  g.gain.linearRampToValueAtTime(1, 0.01)
  g.gain.setValueAtTime(1, lama - 0.01)
  g.gain.linearRampToValueAtTime(0, lama)
  src.connect(g).connect(off.destination)
  src.start(0, mulai, lama)
  const hasil = await off.startRendering()
  return new File([wav(hasil.getChannelData(0), RATE_POTONGAN)], 'potongan.wav', { type: 'audio/wav' })
}

/**
 * Unggah efek suara seperti soundboard Discord: pilih berkas, tarik kedua tepi di bentuk gelombang (atau geser seluruh
 * potongan) sampai paling lama 6 detik, dengarkan, lalu unggah potongannya saja.
 */
export function TambahSuara() {
  const router = useRouter()
  const form = useRef<HTMLFormElement>(null)
  const nama = useRef<HTMLInputElement>(null)
  const area = useRef<HTMLDivElement>(null)
  const ctx = useRef<AudioContext | null>(null)
  const sumber = useRef<AudioBufferSourceNode | null>(null)
  const tarik = useRef<Tarik | null>(null)
  const [berkas, setBerkas] = useState<Berkas | null>(null)
  const [j, setJ] = useState<Jendela>({ mulai: 0, selesai: 0 })
  const [posisi, setPosisi] = useState<number | null>(null)
  const [galat, setGalat] = useState('')
  const [sibuk, setSibuk] = useState(false)
  const lama = berkas?.buf.duration ?? 0

  useEffect(() => () => void ctx.current?.close(), [])

  const berhenti = () => sumber.current?.stop()

  async function pilih(f: File | undefined) {
    berhenti()
    setGalat('')
    setBerkas(null)
    if (!f) return
    if (f.size > BATAS_ASLI) return setGalat('Berkas lebih dari 20 MB. Pilih berkas yang lebih kecil.')
    try {
      const c = (ctx.current ??= new AudioContext())
      const buf = await c.decodeAudioData(await f.arrayBuffer())
      setBerkas({ buf, batang: puncak(buf.getChannelData(0), BATANG) })
      setJ({ mulai: 0, selesai: Math.min(buf.duration, DETIK_MAKS) })
      if (nama.current && !nama.current.value)
        nama.current.value = f.name
          .replace(/\.[^.]+$/, '')
          .replace(/[-_]+/g, ' ')
          .slice(0, 30)
    } catch {
      setGalat('Browser tidak bisa membaca berkas ini. Pakai MP3, OGG, atau WAV.')
    }
  }

  function putar() {
    if (!berkas) return
    if (sumber.current) return berhenti()
    const c = (ctx.current ??= new AudioContext())
    void c.resume()
    const s = c.createBufferSource()
    s.buffer = berkas.buf
    s.connect(c.destination)
    const { mulai, selesai } = j
    const awal = c.currentTime
    s.start(0, mulai, selesai - mulai)
    sumber.current = s
    s.onended = () => {
      if (sumber.current === s) sumber.current = null
      setPosisi(null)
    }
    const jalan = () => {
      if (sumber.current !== s) return
      setPosisi(Math.min(selesai, mulai + c.currentTime - awal))
      requestAnimationFrame(jalan)
    }
    requestAnimationFrame(jalan)
  }

  const detikDari = (x: number) => {
    const r = area.current!.getBoundingClientRect()
    return ((x - r.left) / r.width) * lama
  }

  function tekan(e: PointerEvent<HTMLDivElement>) {
    if (!berkas || e.button !== 0) return
    const t = detikDari(e.clientX)
    const pegangan = (e.target as HTMLElement).dataset.pegangan as 'awal' | 'akhir' | undefined
    // Klik di luar potongan memindahkan potongan ke titik itu; tarik di dalamnya menggeser seluruh potongan.
    const di = t >= j.mulai && t <= j.selesai
    tarik.current = pegangan ? { jenis: pegangan, geser: 0 } : { jenis: 'geser', geser: di ? t - j.mulai : 0 }
    if (!pegangan && !di) setJ((x) => jendelaBaru('geser', t, x, lama))
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  function gerak(e: PointerEvent<HTMLDivElement>) {
    const d = tarik.current
    if (d) setJ((x) => jendelaBaru(d.jenis, detikDari(e.clientX) - d.geser, x, lama))
  }

  function tombol(jenis: 'awal' | 'akhir', e: KeyboardEvent) {
    const arah = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]
    if (!arah) return
    e.preventDefault()
    setJ((x) => jendelaBaru(jenis, (jenis === 'awal' ? x.mulai : x.selesai) + arah * (e.shiftKey ? 1 : 0.1), x, lama))
  }

  async function kirim(data: FormData) {
    setGalat('')
    const n = String(data.get('nama') ?? '').trim()
    if (!n) return setGalat('Isi nama suara, misalnya "Tepuk tangan".')
    if (!berkas) return setGalat('Pilih berkas suara.')
    berhenti()
    setSibuk(true)
    try {
      const f = await potong(berkas.buf, j)
      if (f.size > BATAS) throw new PesanGalat('Potongan lebih dari 1 MB. Perpendek potongannya.')
      const siap = await siapkanUnggah('suara', f.name)
      if (!siap.ok) throw new PesanGalat(siap.galat)
      await unggahLangsung(siap.url, f)
      const h = await simpanSuara(siap.path, n)
      if (h.galat) throw new PesanGalat(h.galat)
      form.current?.reset()
      setBerkas(null)
      router.refresh()
    } catch (e) {
      setGalat(pesanDari(e, 'Unggahan gagal karena koneksi atau server bermasalah. Coba lagi.'))
    }
    setSibuk(false)
  }

  const persen = (t: number) => `${lama ? (t / lama) * 100 : 0}%`
  const pegangan = (jenis: 'awal' | 'akhir') => {
    const nilai = jenis === 'awal' ? j.mulai : j.selesai
    return (
      <span
        className={`pegangan pegangan-${jenis}`}
        style={{ left: persen(nilai) }}
        data-pegangan={jenis}
        role="slider"
        tabIndex={0}
        aria-label={jenis === 'awal' ? 'Awal potongan' : 'Akhir potongan'}
        aria-valuemin={0}
        aria-valuemax={Number(lama.toFixed(1))}
        aria-valuenow={Number(nilai.toFixed(1))}
        aria-valuetext={`${detik(nilai)} detik`}
        onKeyDown={(e) => tombol(jenis, e)}
      />
    )
  }

  return (
    <form ref={form} action={kirim} className="kartu kartu-isi tumpuk" aria-labelledby="judul-tambah-suara">
      <h2 id="judul-tambah-suara" className="judul-bagian">
        Tambah efek suara
      </h2>
      <div>
        <label className="label" htmlFor="berkas-suara">
          Berkas suara
        </label>
        <input
          id="berkas-suara"
          name="berkas"
          type="file"
          className="input"
          accept="audio/*,.mp3,.ogg,.wav,.m4a,.webm"
          required
          onChange={(e) => pilih(e.target.files?.[0])}
        />
        <p className="bantuan">MP3, OGG, WAV, M4A, atau WEBM sampai 20 MB. Kamu memilih bagian paling lama {DETIK_MAKS} detik setelahnya.</p>
      </div>
      {berkas && (
        <div className="pemotong">
          <div ref={area} className="pemotong-area" onPointerDown={tekan} onPointerMove={gerak} onPointerUp={() => (tarik.current = null)}>
            <div className="pemotong-jendela" style={{ left: persen(j.mulai), width: persen(j.selesai - j.mulai) }} />
            <div className="pemotong-gelombang" aria-hidden="true">
              {berkas.batang.map((v, i) => {
                const t = ((i + 0.5) / BATANG) * lama
                return (
                  <span key={i} className={t >= j.mulai && t <= j.selesai ? 'dipilih' : undefined} style={{ height: `${Math.max(4, v * 100)}%` }} />
                )
              })}
            </div>
            {posisi !== null && <div className="pemotong-jarum" style={{ left: persen(posisi) }} />}
            {pegangan('awal')}
            {pegangan('akhir')}
          </div>
          <div className="pemotong-bawah">
            <button type="button" className="btn btn-sekunder" onClick={putar}>
              <Ikon n={posisi !== null ? 'senyap' : 'suara'} /> {posisi !== null ? 'Berhenti' : 'Dengarkan'}
            </button>
            <span className="kecil redup" aria-live="polite">
              <span className="mono">
                {detik(j.mulai)}–{detik(j.selesai)}
              </span>{' '}
              dari {detik(lama)} detik · potongan <b className="mono">{detik(j.selesai - j.mulai)}</b> detik
            </span>
          </div>
          <p className="bantuan">Tarik kedua tepi biru, atau geser potongannya. Tepi bisa juga digeser dengan tombol panah.</p>
        </div>
      )}
      <div>
        <label className="label" htmlFor="nama-suara">
          Nama tombol
        </label>
        <input ref={nama} id="nama-suara" name="nama" className="input" maxLength={30} required placeholder="Nama yang tampil di soundboard" />
      </div>
      {galat && (
        <p className="galat-teks" role="alert">
          {galat}
        </p>
      )}
      <button type="submit" className="btn btn-primer" disabled={sibuk || !berkas}>
        <Ikon n="unggah" /> {sibuk ? 'Mengunggah…' : 'Unggah potongan'}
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
