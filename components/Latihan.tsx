'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, useTransition, type ReactNode } from 'react'
import { akhiriEndless, jawabEndless, lanjutEndless, periksaPraktis } from '@/lib/aksi-latihan'
import { bunyi } from '@/lib/audio'
import type { KeadaanEndless, Umpan } from '@/lib/endless'
import { huruf, normalisasi, type Jawaban, type SoalPublik } from '@/lib/soal'
import { labelStik, TOMBOL, TOMBOL_OPSI } from '@/lib/stik'
import { acak } from '@/lib/undian'
import { GambarSoal } from './GambarSoal'
import { Ikon } from './Ikon'
import { DeretStik, IkonStik, LencanaStik } from './LencanaStik'
import { getar, useStik } from './useStik'
import { PapanSimbol } from './PapanSimbol'
import { Wordmark } from './Shell'
import { Teks } from './Teks'

const terisi = (j: Jawaban) => (Array.isArray(j) ? j.some((x) => x.trim() !== '') : !!j)
const PUTUS = 'Koneksi terputus. Periksa internet, lalu coba lagi.'

const LABEL: Record<Umpan['hasil'], [string, string]> = {
  benar: ['chip chip-titik chip-siap', 'Benar'],
  salah: ['chip chip-salah', 'Salah'],
  habis: ['chip chip-salah', 'Waktu habis'],
  kosong: ['chip chip-netral', 'Dilewati'],
}

/** Satu soal dengan isian jawabannya. Setelah diperiksa, kunci dan pembahasan tampil di kartu yang sama. */
export function KartuSoal(p: {
  soal: SoalPublik
  jawaban: Jawaban
  ubah: (j: Jawaban) => void
  umpan: Umpan | null
  papanSimbol: boolean
  kepala: ReactNode
  kirim: () => void
  aksi: ReactNode
}) {
  const { soal, jawaban, umpan } = p
  const kunci = new Set(umpan?.kunci ?? [])
  const dipilih = (id: string) => (Array.isArray(jawaban) ? jawaban.includes(id) : jawaban === id)
  const isian = (k: number) => (Array.isArray(jawaban) ? (jawaban[k] ?? '') : '')

  // Bunyi benar/salah saat hasil baru tiba (bukan saat kartu dipasang ulang dengan hasil lama).
  const umpanLama = useRef(umpan)
  useEffect(() => {
    if (umpan && !umpanLama.current && umpan.hasil !== 'kosong') bunyi(umpan.hasil === 'benar' ? 'benar' : 'salah')
    umpanLama.current = umpan
  }, [umpan])

  function pilih(id: string) {
    if (soal.tipe === 'pilihan_ganda') return p.ubah(jawaban === id ? null : id)
    const lama = Array.isArray(jawaban) ? jawaban : []
    p.ubah(lama.includes(id) ? lama.filter((x) => x !== id) : [...lama, id])
  }

  // Keyboard: A sampai E memilih opsi selama soal belum diperiksa; Enter mengirim lewat form.
  const pilihRef = useRef(pilih)
  useEffect(() => {
    pilihRef.current = pilih
  })
  useEffect(() => {
    if (umpan || soal.tipe === 'isian') return
    function tekan(e: KeyboardEvent) {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return
      if ((e.target as HTMLElement).closest('input, textarea, select, [contenteditable]') || document.querySelector('dialog[open]')) return
      const o = soal.opsi['abcde'.indexOf(e.key.toLowerCase())]
      if (!o) return
      e.preventDefault()
      pilihRef.current(o.id)
    }
    window.addEventListener('keydown', tekan)
    return () => window.removeEventListener('keydown', tekan)
  }, [soal, umpan])

  // Stik PlayStation/Xbox: tombol muka dan R2/RT memilih opsi; Options/Menu menekan tombol utama kartu (Periksa, Jawab,
  // Soal berikutnya). Setelah jawaban diperiksa, silang/A juga melanjutkan, karena opsi sudah tidak bisa dipilih.
  const form = useRef<HTMLFormElement>(null)
  const stik = useStik((t, gp) => {
    if (document.querySelector('dialog[open]')) return
    const utama = () => form.current?.querySelector<HTMLButtonElement>('.aksi-latihan .btn-primer:not(:disabled)')?.click()
    if (t === TOMBOL.mulai || (umpan && t === TOMBOL.bawah)) return utama()
    const o = umpan || soal.tipe === 'isian' ? undefined : soal.opsi[TOMBOL_OPSI.indexOf(t)]
    if (o) {
      pilih(o.id)
      getar(gp)
    }
  })
  const label = stik ? labelStik(stik) : null

  const isiOpsi = (o: SoalPublik['opsi'][number], k: number) => (
    <span className="isi">
      <Teks isi={o.teks} as="span" />
      {o.gambar && <GambarSoal gambar={[o.gambar]} kecil label={`Gambar opsi ${huruf(k)}`} />}
    </span>
  )

  return (
    <form
      ref={form}
      className="kartu kartu-soal"
      aria-labelledby="judul-soal"
      onSubmit={(e) => {
        e.preventDefault()
        if (!umpan) p.kirim()
      }}
    >
      <div className="soal-atas">
        <h1 id="judul-soal" className="nomor" style={{ fontSize: 14, fontWeight: 500 }}>
          {p.kepala}
        </h1>
        {umpan && (
          <span className={LABEL[umpan.hasil][0]} role="status">
            {LABEL[umpan.hasil][1]}
          </span>
        )}
      </div>
      {soal.konteks && <Teks isi={soal.konteks} className="konteks" />}
      <Teks isi={soal.pertanyaan} className="pertanyaan" nomorKosong={soal.tipe === 'isian'} />
      <GambarSoal gambar={soal.gambar} />
      {soal.tipe === 'isian' ? (
        umpan ? (
          <div className="isian-hasil">
            {umpan.diterima.map((d, k) => {
              const cocok = d.some((x) => normalisasi(x) === normalisasi(isian(k)))
              return (
                <div key={k} className={`opsi ${cocok ? 'benar' : isian(k) ? 'salah' : ''}`}>
                  <span className="huruf mono">{k + 1}</span>
                  <span className="isi">
                    <b>{isian(k) || 'Tidak diisi'}</b>
                    <br />
                    <span className="kecil">Jawaban benar: {d.join('; ')}</span>
                  </span>
                </div>
              )
            })}
          </div>
        ) : (
          <PapanSimbol key={soal.id} aktif={p.papanSimbol}>
            {Array.from({ length: soal.jumlahKosong }, (_, k) => (
              <div key={k}>
                <label className="label" htmlFor={`isian-${k}`}>
                  Jawaban bagian ({k + 1})
                </label>
                <input
                  id={`isian-${k}`}
                  className="input"
                  autoComplete="off"
                  maxLength={500}
                  value={isian(k)}
                  onChange={(e) => {
                    const arr = Array.from({ length: soal.jumlahKosong }, (_, x) => isian(x))
                    arr[k] = e.target.value
                    p.ubah(arr)
                  }}
                />
              </div>
            ))}
          </PapanSimbol>
        )
      ) : (
        <div className="opsi-daftar" role="group" aria-labelledby="judul-soal">
          {soal.tipe === 'kotak_centang' && !umpan && <p className="kecil redup">Pilih semua jawaban yang benar.</p>}
          {soal.opsi.map((o, k) =>
            umpan ? (
              <div key={o.id} className={`opsi ${kunci.has(o.id) ? 'benar' : dipilih(o.id) ? 'salah' : ''}`}>
                <span className="huruf">{huruf(k)}</span>
                {isiOpsi(o, k)}
                {(dipilih(o.id) || kunci.has(o.id)) && (
                  <span className="kecil tanda-jawaban">
                    {[dipilih(o.id) && 'Jawabanmu', kunci.has(o.id) && 'Jawaban benar'].filter(Boolean).join(', ')}
                  </span>
                )}
              </div>
            ) : (
              <button key={o.id} type="button" className="opsi" aria-pressed={dipilih(o.id)} onClick={() => pilih(o.id)}>
                <span className="huruf" aria-hidden="true">
                  {huruf(k)}
                </span>
                <span className="sr-only">Opsi {huruf(k)}:</span>
                {isiOpsi(o, k)}
                {label && k < label.opsi.length && (
                  <span className="tombol-stik" title={`Tombol ${label.nama[k]}`}>
                    <LencanaStik label={label.opsi[k]} />
                    <span className="sr-only">, tombol {label.nama[k]}</span>
                  </span>
                )}
              </button>
            ),
          )}
        </div>
      )}
      {umpan?.pembahasan && (
        <div className="kotak-pembahasan">
          <b>Pembahasan</b>
          <Teks isi={umpan.pembahasan} />
        </div>
      )}
      {label && (
        <p className="petunjuk-stik" role="status">
          <b>
            <IkonStik /> {label.stik}
          </b>
          <span>
            {umpan ? (
              <>
                <DeretStik label={label.opsi.slice(0, 1)} nama={label.nama.slice(0, 1)} /> atau {label.menu} lanjut
              </>
            ) : (
              <>
                {soal.tipe !== 'isian' && (
                  <>
                    <DeretStik label={label.opsi} nama={label.nama} /> pilih opsi ·{' '}
                  </>
                )}
                {label.menu} kirim
              </>
            )}
          </span>
        </p>
      )}
      <div className="soal-bawah aksi-latihan">{p.aksi}</div>
    </form>
  )
}

const Galat = ({ teks }: { teks: string }) =>
  teks ? (
    <p className="galat-teks" role="alert" style={{ marginTop: 0 }}>
      {teks}
    </p>
  ) : null

/** Mode Praktis: semua soal berkunci satu per satu tanpa batas waktu, kunci dan pembahasan langsung terlihat. */
export function Praktis(p: { judul: string; bankId: string; papanSimbol: boolean; soal: SoalPublik[] }) {
  const [daftar, setDaftar] = useState(p.soal)
  const [idx, setIdx] = useState(0)
  const [jawaban, setJawaban] = useState<Jawaban>(null)
  const [umpan, setUmpan] = useState<Umpan | null>(null)
  const [rekap, setRekap] = useState({ benar: 0, dijawab: 0 })
  const [galat, setGalat] = useState('')
  const [proses, mulai] = useTransition()
  const n = daftar.length
  const soal = daftar[idx]
  const keluar = `/ujian/${p.bankId}?mode=praktis`

  function periksa(j: Jawaban) {
    mulai(async () => {
      setGalat('')
      const r: { umpan?: Umpan; galat?: string } = await periksaPraktis(soal.id, j).catch(() => ({ galat: PUTUS }))
      if (!r.umpan) return setGalat(r.galat ?? PUTUS)
      const u = r.umpan
      setUmpan(u)
      if (u.hasil !== 'kosong') setRekap((x) => ({ benar: x.benar + (u.hasil === 'benar' ? 1 : 0), dijawab: x.dijawab + 1 }))
    })
  }
  function berikut() {
    setIdx(idx + 1)
    setJawaban(null)
    setUmpan(null)
    setGalat('')
  }
  function ulangi() {
    setDaftar(acak(daftar))
    setRekap({ benar: 0, dijawab: 0 })
    setIdx(0)
    setJawaban(null)
    setUmpan(null)
  }

  return (
    <div className="tes">
      <header className="tes-atas">
        <Link href={keluar} className="btn btn-ikon hanya-ponsel" aria-label="Keluar dari mode Praktis">
          <Ikon n="tutup" />
        </Link>
        <Wordmark />
        <div className="tes-judul">
          <b>{p.judul}</b>
          <span>Praktis · tanpa batas waktu</span>
        </div>
        <div className="kemajuan">
          <span className="kemajuan-teks">
            {Math.min(idx + (umpan ? 1 : 0), n)} dari {n} soal
          </span>
          <div className="bilah" role="progressbar" aria-label="Soal dikerjakan" aria-valuemin={0} aria-valuemax={n} aria-valuenow={idx}>
            <i style={{ width: `${(Math.min(idx + (umpan ? 1 : 0), n) / n) * 100}%` }} />
          </div>
        </div>
        <div className="angka-latihan">
          <b className="mono">{rekap.benar}</b>
          <span>benar</span>
        </div>
        <Link href={keluar} className="btn btn-sekunder hanya-desktop">
          Selesai
        </Link>
      </header>

      <main className="latihan-isi">
        {idx >= n ? (
          <section className="kartu kartu-isi" aria-labelledby="judul-akhir">
            <h1 id="judul-akhir" style={{ fontSize: 24, fontWeight: 800 }}>
              Satu putaran selesai
            </h1>
            <p className="skor-besar">
              {rekap.benar}
              <small>benar dari {rekap.dijawab} soal yang kamu jawab</small>
            </p>
            <p className="redup">Ulangi untuk mengerjakan semua soal lagi dengan urutan baru.</p>
            <div className="deret-tombol">
              <button type="button" className="btn btn-primer" onClick={ulangi} autoFocus>
                Ulangi dengan urutan baru
              </button>
              <Link href={keluar} className="btn btn-sekunder">
                Kembali ke pilihan mode
              </Link>
            </div>
          </section>
        ) : (
          <KartuSoal
            key={`${idx}:${soal.id}`}
            soal={soal}
            jawaban={jawaban}
            ubah={setJawaban}
            umpan={umpan}
            papanSimbol={p.papanSimbol}
            kepala={
              <>
                <b>Soal {idx + 1}</b> dari {n}
              </>
            }
            kirim={() => periksa(jawaban)}
            aksi={
              umpan ? (
                <button type="button" className="btn btn-primer" onClick={berikut} autoFocus>
                  {idx + 1 < n ? 'Soal berikutnya' : 'Lihat rekap'}
                </button>
              ) : (
                <>
                  {galat ? (
                    <button type="button" className="btn btn-hantu" onClick={berikut}>
                      Lewati soal
                    </button>
                  ) : (
                    <button type="button" className="btn btn-hantu" onClick={() => periksa(null)} disabled={proses}>
                      Lihat jawaban
                    </button>
                  )}
                  <Galat teks={galat} />
                  <button type="submit" className="btn btn-primer" disabled={proses || !terisi(jawaban)}>
                    {proses ? 'Memeriksa…' : 'Periksa jawaban'}
                  </button>
                </>
              )
            }
          />
        )}
      </main>
    </div>
  )
}

type Lalu = { soal: SoalPublik; jawaban: Jawaban; umpan: Umpan }
type HasilAksi = { umpan?: Umpan; keadaan?: KeadaanEndless; galat?: string }

/** Mode Endless: soal diputar tanpa ujung dengan batas waktu per soal, sampai peserta mengakhiri sesinya. */
export function Endless(p: {
  id: string
  judul: string
  bankId: string
  papanSimbol: boolean
  detik: number
  awal: KeadaanEndless
  lalu: Lalu | null
}) {
  const router = useRouter()
  const [k, setK] = useState(p.awal)
  const [lalu, setLalu] = useState(p.lalu)
  const [jawaban, setJawaban] = useState<{ kunci: string; j: Jawaban } | null>(null)
  const [sisa, setSisa] = useState(p.awal.batas ? p.awal.batas - p.awal.kini : 0)
  const [galat, setGalat] = useState('')
  const [proses, mulai] = useTransition()
  const akhiri = useRef<HTMLDialogElement>(null)
  const sibuk = useRef(false)
  const keluar = `/ujian/${p.bankId}?mode=endless`

  // Jawaban disimpan bersama kunci soalnya, jadi otomatis kosong saat soal berganti (termasuk soal yang sama di putaran berikutnya).
  const kunciSoal = k.soal ? `${k.putaran}:${k.nomor}:${k.soal.id}` : ''
  const jIni = jawaban?.kunci === kunciSoal ? jawaban.j : null
  const jRef = useRef(jIni)
  useEffect(() => {
    jRef.current = jIni
  })

  function pakai(baru: KeadaanEndless) {
    setK(baru)
    if (baru.batas) setSisa(baru.batas - baru.kini)
  }

  const jawab = useCallback(
    (otomatis: boolean) => {
      const soal = k.soal
      if (!soal || sibuk.current) return
      sibuk.current = true
      const j = jRef.current
      mulai(async () => {
        setGalat('')
        const r: HasilAksi = await jawabEndless(p.id, soal.id, j).catch(() => ({
          galat: otomatis ? 'Waktu habis, tetapi jawaban belum terkirim karena koneksi terputus. Muat ulang halaman saat internet kembali.' : PUTUS,
        }))
        sibuk.current = false
        if (r.galat) setGalat(r.galat)
        if (r.umpan) setLalu({ soal, jawaban: j, umpan: r.umpan })
        if (r.keadaan) pakai(r.keadaan)
      })
    },
    [k.soal, p.id],
  )

  // Waktu soal dihitung dari batas di server. Saat habis, jawaban yang sudah dipilih dikirim otomatis.
  const jawabRef = useRef(jawab)
  useEffect(() => {
    jawabRef.current = jawab
  }, [jawab])
  useEffect(() => {
    if (!k.batas || lalu) return
    const batas = k.batas
    const selisih = k.kini - Date.now()
    const t = setInterval(() => {
      const s = batas - (Date.now() + selisih)
      setSisa(s)
      if (s <= 0) {
        clearInterval(t)
        jawabRef.current(true)
      }
    }, 200)
    return () => clearInterval(t)
  }, [k.batas, k.kini, lalu])

  function lanjut() {
    if (k.selesai) return router.refresh()
    mulai(async () => {
      setGalat('')
      const r: HasilAksi = await lanjutEndless(p.id).catch(() => ({ galat: PUTUS }))
      if (r.galat) return setGalat(r.galat)
      if (!r.keadaan) return
      pakai(r.keadaan)
      setLalu(null)
      if (r.keadaan.selesai) router.refresh()
    })
  }

  const detik = Math.max(0, Math.ceil(sisa / 1000))
  const hidup = !!k.soal && !lalu
  const soal = lalu?.soal ?? k.soal
  const akhiriTombol = (
    <button type="button" className="btn btn-hantu" onClick={() => akhiri.current?.showModal()} disabled={proses}>
      Akhiri sesi
    </button>
  )

  return (
    <div className="tes">
      <header className="tes-atas">
        <Link href={keluar} className="btn btn-ikon hanya-ponsel" aria-label="Keluar. Waktu soal yang terbuka tetap berjalan.">
          <Ikon n="tutup" />
        </Link>
        <Wordmark />
        <div className="tes-judul">
          <b>{p.judul}</b>
          <span>Endless · putaran {k.putaran}</span>
        </div>
        <div className="angka-latihan">
          <b className="mono">{k.skor}</b>
          <span>benar</span>
        </div>
        <div className="angka-latihan">
          <b className="mono">{k.dijawab}</b>
          <span>dijawab</span>
        </div>
        <div className="timer mono" role="timer" aria-label="Sisa waktu soal">
          <Ikon n="jam" />
          {hidup ? `${detik}` : '-'}
          <small>detik</small>
        </div>
        <Link href={keluar} className="btn btn-sekunder hanya-desktop" title="Waktu soal yang terbuka tetap berjalan">
          Keluar
        </Link>
        <p className="sr-only" aria-live="polite">
          {hidup && detik <= 10 && detik > 0 ? `Sisa ${detik <= 5 ? detik : 10} detik.` : ''}
        </p>
        <div className="bilah-waktu" aria-hidden="true">
          <i style={{ width: hidup ? `${Math.min(100, (sisa / (p.detik * 1000)) * 100)}%` : '0%' }} />
        </div>
      </header>

      <main className="latihan-isi">
        {soal ? (
          <KartuSoal
            key={lalu ? `lalu:${k.putaran}:${k.nomor}` : kunciSoal}
            soal={soal}
            jawaban={lalu ? lalu.jawaban : jIni}
            ubah={(j) => setJawaban({ kunci: kunciSoal, j })}
            umpan={lalu?.umpan ?? null}
            papanSimbol={p.papanSimbol}
            kepala={
              <>
                <b>Soal {lalu ? k.nomor - 1 : k.nomor}</b> dari {k.total} · putaran {k.putaran}
              </>
            }
            kirim={() => jawab(false)}
            aksi={
              lalu ? (
                <>
                  {!k.selesai && akhiriTombol}
                  <p className="status-simpan" role="status">
                    {k.skor} benar dari {k.dijawab} soal dijawab
                  </p>
                  <Galat teks={galat} />
                  <button type="button" className="btn btn-primer" onClick={lanjut} disabled={proses} autoFocus>
                    {k.selesai ? 'Lihat hasil akhir' : proses ? 'Menyiapkan…' : 'Soal berikutnya'}
                  </button>
                </>
              ) : (
                <>
                  {akhiriTombol}
                  <Galat teks={galat} />
                  <button type="submit" className="btn btn-primer" disabled={proses || !terisi(jIni)}>
                    {proses ? 'Memeriksa…' : 'Jawab'}
                  </button>
                </>
              )
            }
          />
        ) : (
          <section className="kartu kartu-isi" aria-labelledby="judul-jeda">
            <h1 id="judul-jeda" style={{ fontSize: 24, fontWeight: 800 }}>
              {k.selesai ? 'Sesi selesai' : 'Siap lanjut?'}
            </h1>
            <p className="redup">
              {k.selesai
                ? `${k.skor} benar dari ${k.dijawab} soal dijawab.`
                : `${k.skor} benar dari ${k.dijawab} soal dijawab. Waktu ${p.detik} detik untuk soal berikutnya mulai berjalan saat kamu menekan tombol di bawah.`}
            </p>
            <Galat teks={galat} />
            <div className="deret-tombol">
              <button type="button" className="btn btn-primer" onClick={lanjut} disabled={proses} autoFocus>
                {k.selesai ? 'Lihat hasil akhir' : proses ? 'Menyiapkan…' : 'Soal berikutnya'}
              </button>
              {!k.selesai && akhiriTombol}
            </div>
          </section>
        )}
      </main>

      <dialog ref={akhiri} className="dialog" aria-labelledby="judul-akhiri" aria-describedby="isi-akhiri">
        <h2 id="judul-akhiri">Akhiri sesi?</h2>
        <p id="isi-akhiri">
          {k.skor} soal terjawab benar dari {k.dijawab} soal tersimpan dan masuk peringkat Endless. Soal yang sedang terbuka tidak dihitung, dan sesi
          ini tidak bisa dilanjutkan lagi.
        </p>
        <div className="dialog-aksi">
          <button type="button" className="btn btn-sekunder" autoFocus onClick={() => akhiri.current?.close()}>
            Lanjutkan sesi
          </button>
          <button type="button" className="btn btn-primer" disabled={proses} onClick={() => mulai(() => akhiriEndless(p.id))}>
            {proses ? 'Mengakhiri…' : 'Akhiri'}
          </button>
        </div>
      </dialog>
    </div>
  )
}
