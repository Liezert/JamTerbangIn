'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, useTransition } from 'react'
import { kumpulkan, progresTes, simpanJawaban, type Progres, type StatusSimpan } from '@/lib/aksi-peserta'
import { huruf, type Jawaban, type SoalPublik } from '@/lib/soal'
import { labelStik, TOMBOL, TOMBOL_OPSI } from '@/lib/stik'
import { tunggu } from '@/lib/unggah'
import { GambarSoal } from './GambarSoal'
import { Ikon } from './Ikon'
import { DeretStik, IkonStik, LencanaStik } from './LencanaStik'
import { getar, useStik } from './useStik'
import { PapanSimbol } from './PapanSimbol'
import { Sprite } from './Piksel'
import { Wordmark } from './Shell'
import { Teks } from './Teks'

type Isi = { jawaban: Jawaban; ragu: boolean }
type Status = 'menyimpan' | 'tersimpan' | 'gagal'

const terisi = (j: Jawaban | undefined) => (Array.isArray(j) ? j.some((x) => x.trim() !== '') : !!j)

// Cadangan di browser: posisi soal dan jawaban yang belum terkirim, agar refresh atau Wi-Fi putus tidak menghilangkannya.
type Lokal = { t: number; idx: number; tertunda: Record<string, Isi> }
const AWALAN = 'jt-tes:'
function bacaLokal(kunci: string): Partial<Lokal> {
  try {
    return JSON.parse(localStorage.getItem(kunci) ?? '{}')
  } catch {
    return {}
  }
}
function tulisLokal(kunci: string, isi: Lokal | null) {
  try {
    if (isi) localStorage.setItem(kunci, JSON.stringify(isi))
    else localStorage.removeItem(kunci)
  } catch {
    // Mode privat atau penyimpanan penuh: jawaban tetap tersimpan di server, hanya cadangannya yang tidak ada.
  }
}

function jamMenit(ms: number) {
  const t = Math.max(0, Math.ceil(ms / 1000))
  const j = Math.floor(t / 3600)
  const m = String(Math.floor((t % 3600) / 60)).padStart(2, '0')
  const d = String(t % 60).padStart(2, '0')
  return j ? `${j}:${m}:${d}` : `${m}:${d}`
}

export function Ujian(p: {
  attemptId: string
  judul: string
  papanSimbol: boolean
  nomor: number
  batas: string
  kiniServer: number
  soal: SoalPublik[]
  awal: Record<string, Isi>
}) {
  const router = useRouter()
  const n = p.soal.length
  const [idx, setIdx] = useState(0)
  const [isi, setIsi] = useState(p.awal)
  const [status, setStatus] = useState<Record<string, Status>>({})
  const [sembunyi, setSembunyi] = useState(false)
  const [sisa, setSisa] = useState(() => Date.parse(p.batas) - p.kiniServer)
  const [galatKumpul, setGalatKumpul] = useState('')
  const [mengumpulkan, mulaiKumpul] = useTransition()
  const dialog = useRef<HTMLDialogElement>(null)
  const lembar = useRef<HTMLDialogElement>(null)
  const selisihJam = useRef(0)
  const antre = useRef(new Map<string, Isi>())
  const jalan = useRef(new Set<string>())
  const ulang = useRef(new Map<string, number>())
  const tunda = useRef(new Map<string, ReturnType<typeof setTimeout>>())
  const tutup = useRef(false)
  const tertunda = useRef(new Map<string, Isi>())
  const idxRef = useRef(0)
  const pulih = useRef(false)
  const kunciLokal = AWALAN + p.attemptId
  const simpanLokal = useCallback(
    () => tulisLokal(kunciLokal, { t: Date.now(), idx: idxRef.current, tertunda: Object.fromEntries(tertunda.current) }),
    [kunciLokal],
  )

  const soal = p.soal[idx]
  const isiIni = isi[soal.id] ?? { jawaban: null, ragu: false }

  // Kirim jawaban terbaru satu soal. Jika gagal, coba lagi dengan jeda yang makin panjang.
  const kirim = useCallback(
    async function kirimSoal(qid: string): Promise<void> {
      if (jalan.current.has(qid) || tutup.current) return
      const data = antre.current.get(qid)
      if (!data) return
      antre.current.delete(qid)
      jalan.current.add(qid)
      setStatus((s) => ({ ...s, [qid]: 'menyimpan' }))
      let hasil: StatusSimpan
      try {
        hasil = await simpanJawaban(p.attemptId, qid, data.jawaban, data.ragu)
      } catch {
        hasil = { ok: false, galat: 'Jaringan terputus.' }
      }
      jalan.current.delete(qid)
      if (hasil.ok) {
        ulang.current.delete(qid)
        if (antre.current.has(qid)) return kirimSoal(qid)
        tertunda.current.delete(qid)
        simpanLokal()
        setStatus((s) => ({ ...s, [qid]: 'tersimpan' }))
        return
      }
      if (hasil.selesai) {
        tutup.current = true
        tulisLokal(kunciLokal, null)
        router.replace(`/hasil/${p.attemptId}`)
        return
      }
      if (!antre.current.has(qid)) antre.current.set(qid, data)
      setStatus((s) => ({ ...s, [qid]: 'gagal' }))
      const ke = (ulang.current.get(qid) ?? 0) + 1
      ulang.current.set(qid, ke)
      setTimeout(() => kirimSoal(qid), Math.min(15_000, 1000 * 2 ** ke))
    },
    [p.attemptId, router, simpanLokal, kunciLokal],
  )

  function ubah(qid: string, ubahan: Partial<Isi>, jeda = 0) {
    const baru = { ...(isi[qid] ?? { jawaban: null, ragu: false }), ...ubahan }
    setIsi({ ...isi, [qid]: baru })
    setStatus((s) => ({ ...s, [qid]: 'menyimpan' }))
    antre.current.set(qid, baru)
    tertunda.current.set(qid, baru)
    simpanLokal()
    clearTimeout(tunda.current.get(qid))
    if (jeda)
      tunda.current.set(
        qid,
        setTimeout(() => kirim(qid), jeda),
      )
    else kirim(qid)
  }

  function pilih(id: string) {
    if (soal.tipe === 'pilihan_ganda') return ubah(soal.id, { jawaban: isiIni.jawaban === id ? null : id })
    const lama = Array.isArray(isiIni.jawaban) ? isiIni.jawaban : []
    ubah(soal.id, { jawaban: lama.includes(id) ? lama.filter((x) => x !== id) : [...lama, id] })
  }

  const pindah = useCallback((d: number) => setIdx((i) => Math.min(n - 1, Math.max(0, i + d))), [n])

  const kumpulkanSekarang = useCallback(() => {
    mulaiKumpul(async () => {
      setGalatKumpul('')
      // Kirim sisa antrean dulu, tunggu paling lama 8 detik.
      for (const [qid, t] of tunda.current) {
        clearTimeout(t)
        kirim(qid)
      }
      await tunggu(() => !antre.current.size && !jalan.current.size, 8000)
      tutup.current = true
      if (!tertunda.current.size) tulisLokal(kunciLokal, null)
      try {
        await kumpulkan(p.attemptId)
      } catch {
        tutup.current = false
        simpanLokal()
        setGalatKumpul('Jawaban belum terkumpul karena koneksi terputus. Periksa internet, lalu tekan Kumpulkan lagi.')
        if (!dialog.current?.open) dialog.current?.showModal()
      }
    })
  }, [kirim, p.attemptId, kunciLokal, simpanLokal])

  // Timer dihitung dari batas waktu di server, jadi tetap benar walau halaman dimuat ulang.
  const kumpulRef = useRef(kumpulkanSekarang)
  useEffect(() => {
    kumpulRef.current = kumpulkanSekarang
  }, [kumpulkanSekarang])
  useEffect(() => {
    selisihJam.current = p.kiniServer - Date.now()
    const t = setInterval(() => {
      const s = Date.parse(p.batas) - (Date.now() + selisihJam.current)
      setSisa(s)
      if (s <= 0) {
        clearInterval(t)
        kumpulRef.current()
      }
    }, 1000)
    return () => clearInterval(t)
  }, [p.batas, p.kiniServer])

  // Pulihkan progres setiap halaman tes tampil: dari server (jawaban tersimpan dan jam terbaru) dan dari cadangan
  // browser (posisi soal dan jawaban yang belum terkirim). Tombol mundur/maju browser memulihkan halaman dari cache
  // dengan data lama, jadi data awal dari props tidak bisa dipercaya.
  useEffect(() => {
    let batal = false
    const lokal = bacaLokal(kunciLokal)
    const ada = new Set(p.soal.map((q) => q.id))
    // Dimuat ke ref sekarang juga, supaya jawaban baru sebelum pemulihan selesai tidak menimpa cadangan ini.
    for (const [qid, v] of Object.entries(lokal.tertunda ?? {})) if (ada.has(qid)) tertunda.current.set(qid, v)
    const idxLokal = typeof lokal.idx === 'number' && lokal.idx >= 0 && lokal.idx < p.soal.length ? lokal.idx : null
    if (idxLokal !== null) idxRef.current = idxLokal
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k?.startsWith(AWALAN) && k !== kunciLokal && (bacaLokal(k).t ?? 0) < Date.now() - 2 * 86_400_000) tulisLokal(k, null)
    }
    function terapkan(r: Progres | null) {
      if (batal) return
      if (r?.selesai) {
        tutup.current = true
        tulisLokal(kunciLokal, null)
        router.replace(`/hasil/${p.attemptId}`)
        return
      }
      if (r) selisihJam.current = r.kini - Date.now()
      pulih.current = true
      setIsi((s) => ({ ...s, ...(r?.jawaban ?? {}), ...Object.fromEntries(tertunda.current) }))
      if (idxLokal !== null) setIdx(idxLokal)
      for (const [qid, v] of tertunda.current) {
        antre.current.set(qid, v)
        kirim(qid)
      }
    }
    progresTes(p.attemptId).then(terapkan, () => terapkan(null))
    return () => {
      batal = true
    }
  }, [kunciLokal, p.attemptId, p.soal, kirim, router])

  useEffect(() => {
    if (!pulih.current) return
    idxRef.current = idx
    simpanLokal()
  }, [idx, simpanLokal])

  // Keyboard: A sampai E memilih opsi, panah kiri dan kanan pindah soal.
  const pilihRef = useRef(pilih)
  useEffect(() => {
    pilihRef.current = pilih
  })
  useEffect(() => {
    function tekan(e: KeyboardEvent) {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return
      const t = e.target as HTMLElement
      if (t.closest('input, textarea, select, [contenteditable]') || document.querySelector('dialog[open]')) return
      if (e.key === 'ArrowRight') pindah(1)
      else if (e.key === 'ArrowLeft') pindah(-1)
      else {
        const k = 'abcde'.indexOf(e.key.toLowerCase())
        const o = soal.opsi[k]
        if (o) pilihRef.current(o.id)
        else return
      }
      e.preventDefault()
    }
    window.addEventListener('keydown', tekan)
    return () => window.removeEventListener('keydown', tekan)
  }, [pindah, soal])

  const dijawab = p.soal.filter((q) => terisi(isi[q.id]?.jawaban)).length
  const ragu = p.soal.filter((q) => isi[q.id]?.ragu).length
  const kosong = n - dijawab
  const st = status[soal.id]
  const teksStatus =
    sisa <= 0
      ? 'Waktu habis. Mengumpulkan jawaban…'
      : st === 'gagal'
        ? 'Belum tersimpan, mencoba lagi'
        : st === 'menyimpan'
          ? 'Menyimpan…'
          : st === 'tersimpan'
            ? 'Jawaban tersimpan'
            : terisi(isiIni.jawaban)
              ? 'Jawaban tersimpan'
              : ''
  const peringatanWaktu = sisa <= 60_000 ? 'Sisa waktu 1 menit.' : sisa <= 300_000 ? 'Sisa waktu 5 menit.' : ''

  function bukaKumpul() {
    lembar.current?.close()
    dialog.current?.showModal()
  }

  // Stik PlayStation/Xbox: tombol muka dan R2/RT memilih opsi, L1/R1 (LB/RB) atau D-pad kiri/kanan pindah soal, L2/LT ragu-ragu,
  // Options/Menu membuka dialog Kumpulkan. Di dialog, Options/Menu sekali lagi mengumpulkan dan lingkaran/B kembali;
  // tombol silang/A tidak dipakai di sana karena juga memilih opsi A, jadi rawan tertekan tanpa sengaja.
  const stik = useStik((t, gp) => {
    if (sisa <= 0 || mengumpulkan) return
    if (dialog.current?.open) {
      if (t === TOMBOL.mulai) kumpulkanSekarang()
      else if (t === TOMBOL.kanan) dialog.current.close()
      return
    }
    if (lembar.current?.open) {
      if (t === TOMBOL.kanan) lembar.current.close()
      return
    }
    if (t === TOMBOL.r1 || t === TOMBOL.dpadKanan) pindah(1)
    else if (t === TOMBOL.l1 || t === TOMBOL.dpadKiri) pindah(-1)
    else if (t === TOMBOL.l2) ubah(soal.id, { ragu: !isiIni.ragu })
    else if (t === TOMBOL.mulai) bukaKumpul()
    else {
      const o = soal.tipe === 'isian' ? undefined : soal.opsi[TOMBOL_OPSI.indexOf(t)]
      if (o) {
        pilih(o.id)
        getar(gp)
      }
    }
  })
  const label = stik ? labelStik(stik) : null

  const panel = (keLembar: boolean) => (
    <>
      {!keLembar && <h2>Nomor soal</h2>}
      <div className="grid-nomor">
        {p.soal.map((q, i) => {
          const j = terisi(isi[q.id]?.jawaban)
          const r = isi[q.id]?.ragu
          return (
            <button
              key={q.id}
              type="button"
              className={`sel mono ${r ? 'ragu' : j ? 'dijawab' : ''}`}
              aria-current={i === idx}
              aria-label={`Soal ${i + 1}, ${r ? 'ragu-ragu' : j ? 'dijawab' : 'belum dijawab'}`}
              onClick={() => {
                setIdx(i)
                if (keLembar) lembar.current?.close()
              }}
            >
              {i + 1}
            </button>
          )
        })}
      </div>
      <div className="legenda-nomor">
        <span>
          <i className="dijawab" /> Dijawab · {p.soal.filter((q) => terisi(isi[q.id]?.jawaban) && !isi[q.id]?.ragu).length}
        </span>
        <span>
          <i className="ragu" /> Ragu-ragu · {ragu}
        </span>
        <span>
          <i /> Belum dijawab · {p.soal.filter((q) => !terisi(isi[q.id]?.jawaban) && !isi[q.id]?.ragu).length}
        </span>
      </div>
      <button type="button" className="btn btn-primer btn-penuh" onClick={bukaKumpul}>
        Kumpulkan jawaban
      </button>
      <p className="kecil redup">Kunci dan pembahasan baru terlihat setelah dikumpulkan.</p>
      {label && (
        <div className="petunjuk-stik" role="status">
          <b>
            <IkonStik /> {label.stik} terhubung
          </b>
          <span>
            <DeretStik label={label.opsi} nama={label.nama} /> pilih opsi ·{' '}
            <DeretStik label={[label.mundur, label.maju]} nama={['Soal sebelumnya', 'Soal berikutnya']} /> pindah soal ·{' '}
            <DeretStik label={[label.ragu]} nama={['Ragu-ragu']} /> ragu-ragu · {label.menu} kumpulkan
          </span>
        </div>
      )}
    </>
  )

  const tombolLanjut =
    idx < n - 1 ? (
      <button type="button" className="btn btn-primer" onClick={() => pindah(1)}>
        Berikutnya
      </button>
    ) : (
      <button type="button" className="btn btn-primer" onClick={bukaKumpul}>
        Kumpulkan
      </button>
    )

  return (
    <div className="tes">
      <header className="tes-atas">
        <Link href="/beranda" className="btn btn-ikon hanya-ponsel" aria-label="Keluar dari tes. Waktu tetap berjalan.">
          <Ikon n="tutup" />
        </Link>
        <Wordmark />
        <div className="tes-judul hanya-desktop">
          <b>{p.judul}</b>
          <span>
            Percobaan ke-{p.nomor} · {n} soal acak
          </span>
        </div>
        <div className="tes-judul hanya-ponsel">
          <b>
            Soal {idx + 1} dari {n}
          </b>
          <span>{p.judul}</span>
        </div>
        <div className="kemajuan">
          <span className="kemajuan-teks">
            {dijawab} dari {n} dijawab
          </span>
          <div className="bilah" role="progressbar" aria-label="Soal dijawab" aria-valuemin={0} aria-valuemax={n} aria-valuenow={dijawab}>
            <i style={{ width: `${(dijawab / n) * 100}%` }} />
          </div>
          {/* Pesawat terbang di ujung bilah kemajuan. */}
          <Sprite n="pesawat" skala={2} className="pesawat-kemajuan" style={{ left: `${(dijawab / n) * 100}%` }} />
        </div>
        <div className="timer mono" role="timer" aria-label="Sisa waktu">
          {sembunyi ? (
            <Ikon n="jam" />
          ) : (
            <>
              <Ikon n="jam" />
              {jamMenit(sisa)} <small>tersisa</small>
            </>
          )}
        </div>
        <button
          type="button"
          className="btn btn-ikon"
          aria-pressed={sembunyi}
          aria-label={sembunyi ? 'Tampilkan timer' : 'Sembunyikan timer'}
          title={sembunyi ? 'Tampilkan timer' : 'Sembunyikan timer'}
          onClick={() => setSembunyi(!sembunyi)}
        >
          <Ikon n={sembunyi ? 'mataTutup' : 'mata'} />
        </button>
        <Link href="/beranda" className="btn btn-sekunder hanya-desktop" title="Waktu tetap berjalan setelah keluar">
          Keluar
        </Link>
        <p className="sr-only" aria-live="polite">
          {peringatanWaktu}
        </p>
      </header>

      <main className="tes-isi">
        <section className="kartu kartu-soal" aria-labelledby="judul-soal">
          <div className="soal-atas">
            <h1 id="judul-soal" className="nomor" style={{ fontSize: 14, fontWeight: 500 }}>
              <span className="hanya-desktop">
                <b>Soal {idx + 1}</b> dari {n}
              </span>
              <span className="hanya-ponsel">
                {dijawab} dijawab · {ragu} ragu
              </span>
            </h1>
            <button
              type="button"
              className="btn btn-sekunder btn-ragu"
              aria-pressed={isiIni.ragu}
              onClick={() => ubah(soal.id, { ragu: !isiIni.ragu })}
            >
              <Ikon n="bendera" />
              <span className="hanya-desktop">Tandai ragu-ragu</span>
              <span className="hanya-ponsel">Ragu-ragu</span>
            </button>
          </div>
          {soal.konteks && <Teks isi={soal.konteks} className="konteks" />}
          <Teks isi={soal.pertanyaan} className="pertanyaan" nomorKosong={soal.tipe === 'isian'} />
          <GambarSoal gambar={soal.gambar} />
          {soal.tipe === 'isian' ? (
            <PapanSimbol key={soal.id} aktif={p.papanSimbol}>
              {Array.from({ length: soal.jumlahKosong }, (_, k) => {
                const nilai = Array.isArray(isiIni.jawaban) ? (isiIni.jawaban[k] ?? '') : ''
                return (
                  <div key={k}>
                    <label className="label" htmlFor={`isian-${k}`}>
                      Jawaban bagian ({k + 1})
                    </label>
                    <input
                      id={`isian-${k}`}
                      className="input"
                      autoComplete="off"
                      maxLength={500}
                      value={nilai}
                      onChange={(e) => {
                        const arr = Array.from({ length: soal.jumlahKosong }, (_, x) =>
                          Array.isArray(isiIni.jawaban) ? (isiIni.jawaban[x] ?? '') : '',
                        )
                        arr[k] = e.target.value
                        ubah(soal.id, { jawaban: arr }, 700)
                      }}
                      onBlur={() => {
                        if (tunda.current.has(soal.id)) {
                          clearTimeout(tunda.current.get(soal.id))
                          tunda.current.delete(soal.id)
                          kirim(soal.id)
                        }
                      }}
                    />
                  </div>
                )
              })}
            </PapanSimbol>
          ) : (
            <div className="opsi-daftar" role="group" aria-labelledby="judul-soal">
              {soal.tipe === 'kotak_centang' && <p className="kecil redup">Pilih semua jawaban yang benar.</p>}
              {soal.opsi.map((o, k) => {
                const dipilih = Array.isArray(isiIni.jawaban) ? isiIni.jawaban.includes(o.id) : isiIni.jawaban === o.id
                return (
                  <button key={o.id} type="button" className="opsi" aria-pressed={dipilih} onClick={() => pilih(o.id)}>
                    <span className="huruf" aria-hidden="true">
                      {huruf(k)}
                    </span>
                    <span className="sr-only">Opsi {huruf(k)}:</span>
                    <span className="isi">
                      <Teks isi={o.teks} as="span" />
                      {o.gambar && <GambarSoal gambar={[o.gambar]} kecil label={`Gambar opsi ${huruf(k)}`} />}
                    </span>
                    {label && k < label.opsi.length && (
                      <span className="tombol-stik" title={`Tombol ${label.nama[k]}`}>
                        <LencanaStik label={label.opsi[k]} />
                        <span className="sr-only">, tombol {label.nama[k]}</span>
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          )}
          <div className="soal-bawah">
            <button type="button" className="btn btn-sekunder" disabled={idx === 0} onClick={() => pindah(-1)}>
              Sebelumnya
            </button>
            <span className={`status-simpan ${st === 'gagal' ? 'gagal' : ''}`} role="status">
              {teksStatus && st !== 'gagal' && st !== 'menyimpan' && sisa > 0 && <Ikon n="centang" ukuran={16} />}
              {teksStatus}
            </span>
            {tombolLanjut}
          </div>
        </section>

        <aside className="kartu panel-nomor" aria-label="Daftar nomor soal">
          {panel(false)}
        </aside>
      </main>

      <nav className="tes-bawah" aria-label="Navigasi soal">
        <button type="button" className="btn btn-sekunder btn-ikon" aria-label="Soal sebelumnya" disabled={idx === 0} onClick={() => pindah(-1)}>
          <Ikon n="kiri" />
        </button>
        <button type="button" className="btn btn-sekunder" onClick={() => lembar.current?.showModal()}>
          <Ikon n="grid" /> Nomor
        </button>
        {tombolLanjut}
      </nav>

      <dialog ref={lembar} className="lembar" aria-labelledby="judul-lembar" onClick={(e) => e.target === e.currentTarget && lembar.current?.close()}>
        <div className="lembar-pegangan" />
        <div className="lembar-kepala">
          <h2 id="judul-lembar">Nomor soal</h2>
          <button type="button" className="btn btn-hantu" onClick={() => lembar.current?.close()}>
            Tutup
          </button>
        </div>
        <div className="tumpuk">{panel(true)}</div>
      </dialog>

      <dialog ref={dialog} className="dialog" aria-labelledby="judul-kumpul" aria-describedby="isi-kumpul">
        <h2 id="judul-kumpul">Kumpulkan sekarang?</h2>
        <p id="isi-kumpul">
          {kosong || ragu
            ? `Masih ada ${kosong} soal kosong dan ${ragu} soal ragu-ragu. Setelah dikumpulkan, jawaban tidak bisa diubah.`
            : 'Semua soal sudah dijawab. Setelah dikumpulkan, jawaban tidak bisa diubah.'}
        </p>
        {galatKumpul && (
          <p className="galat-teks" role="alert">
            {galatKumpul}
          </p>
        )}
        {label && (
          <p className="kecil redup">
            Stik: tekan {label.menu} sekali lagi untuk mengumpulkan, atau {label.batal} untuk kembali mengerjakan.
          </p>
        )}
        <div className="dialog-aksi">
          <button type="button" className="btn btn-sekunder" autoFocus onClick={() => dialog.current?.close()} disabled={mengumpulkan}>
            Kembali mengerjakan
          </button>
          <button type="button" className="btn btn-primer" disabled={mengumpulkan} onClick={kumpulkanSekarang}>
            {mengumpulkan ? 'Mengumpulkan…' : 'Kumpulkan'}
          </button>
        </div>
      </dialog>
    </div>
  )
}
