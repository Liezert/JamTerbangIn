'use client'
import Link from 'next/link'
import { useEffect, useRef, useState, useTransition, type CSSProperties } from 'react'
import { batalkanTantangan, jawabDuel, menyerahDuel, soraki, terimaDuel, type HasilJawab } from '@/lib/aksi-duel'
import type { HasilDuel, KeadaanDuel, SisiDuel, Sorakan } from '@/lib/duel'
import type { Jawaban, SoalPublik } from '@/lib/soal'
import { Avatar } from './Avatar'
import { Ikon } from './Ikon'
import { KartuSoal } from './Latihan'
import { Sprite } from './Piksel'
import { Wordmark } from './Shell'

export type Suara = { id: string; nama: string; url: string }

const PUTUS = 'Koneksi terputus. Periksa internet, lalu coba lagi.'
const terisi = (j: Jawaban) => (Array.isArray(j) ? j.some((x) => x.trim() !== '') : !!j)
const JENIS: Record<KeadaanDuel['jenis'], string> = { acak: 'Duel acak', teman: 'Duel teman', bot: 'Duel lawan bot' }
const KILAT: Record<HasilDuel, string> = { benar: 'Benar', salah: 'Salah', habis: 'Waktu habis' }

type Gelembung = { id: number; untuk: number; teks: string }

/** Satu sisi papan skor: foto, nama, poin, jejak soal, dan sisa waktu soal yang sedang dikerjakan. */
function Sisi({ s, urut, k, jam, gelembung }: { s: SisiDuel | null; urut: 0 | 1; k: KeadaanDuel; jam: number; gelembung: Gelembung[] }) {
  if (!s)
    return (
      <div className={`sisi-duel sisi-${urut} sisi-kosong`}>
        <Sprite n="awan" skala={3} />
        <b>Menunggu lawan</b>
      </div>
    )
  const menang = k.pemenang === urut
  const sisa = s.batas && k.mulai && jam >= k.mulai ? Math.max(0, s.batas - jam) : null
  return (
    <div className={`sisi-duel sisi-${urut}${menang ? ' sisi-menang' : ''}`}>
      <div className="sisi-kepala">
        <span className="sisi-potret">
          {menang && <Sprite n="mahkota" skala={3} className="mahkota-duel" />}
          {s.bot ? (
            <span className="avatar avatar-bot" aria-hidden="true">
              <Sprite n="pipit" skala={2} bingkai={0} />
            </span>
          ) : (
            <Avatar nama={s.nama} foto={s.foto} />
          )}
        </span>
        <span className="sisi-nama">
          <b>{s.nama}</b>
          <span className="kecil redup">
            {k.saya === urut ? 'Kamu · ' : s.bot ? 'Bot · ' : ''}
            {s.elo} poin duel
          </span>
        </span>
      </div>
      <p className="sisi-poin" aria-label={`${s.nama}: ${s.poin} poin`}>
        {s.poin}
      </p>
      <p className="kecil redup">
        {s.menyerah ? 'Menyerah' : s.selesai ? `Selesai · ${s.benar} benar` : `Soal ${Math.min(s.posisi + 1, k.n)} dari ${k.n} · ${s.benar} benar`}
      </p>
      <ol className="jejak-duel" aria-label={`Jejak soal ${s.nama}`} style={{ '--n': k.n } as CSSProperties}>
        {Array.from({ length: k.n }, (_, i) => {
          const h = s.jejak[i]
          return (
            <li key={i} className={h ?? (i === s.posisi && k.status === 'berjalan' ? 'kini' : '')}>
              <span className="sr-only">
                Soal {i + 1}: {h ? KILAT[h] : 'belum'}
              </span>
            </li>
          )
        })}
      </ol>
      <div className="bilah-waktu bilah-sisi" aria-hidden="true">
        <i style={{ width: sisa !== null ? `${Math.min(100, (sisa / (k.detik * 1000)) * 100)}%` : '0%' }} />
      </div>
      <div className="gelembung-wadah" aria-live="polite">
        {gelembung
          .filter((g) => g.untuk === urut)
          .map((g) => (
            <span key={g.id} className="gelembung-sorak">
              <Ikon n="suara" ukuran={14} /> {g.teks}
            </span>
          ))}
      </div>
    </div>
  )
}

/** Lintasan langit: pesawat tiap pemain maju sesuai jumlah soal yang sudah dilewati. */
function Lintasan({ k }: { k: KeadaanDuel }) {
  return (
    <div className="lintasan-duel" aria-hidden="true">
      {k.sisi.map((s, i) => (
        <div key={i} className={`jalur jalur-${i}`}>
          <span className="pesawat-duel" style={{ '--maju': `${s ? (Math.min(s.posisi, k.n) / k.n) * 100 : 0}%` } as CSSProperties}>
            <Sprite n="pesawat" skala={3} />
          </span>
        </div>
      ))}
      <span className="garis-finis" />
    </div>
  )
}

export function Duel(p: {
  awal: KeadaanDuel
  soal: SoalPublik | null
  bank: string
  papanSimbol: boolean
  suara: Suara[]
  bisaMain: boolean
  tautan: string
}) {
  const [k, setK] = useState(p.awal)
  const [soal, setSoal] = useState(p.soal)
  const [jawaban, setJawaban] = useState<{ nomor: number; j: Jawaban } | null>(null)
  const [jam, setJam] = useState(p.awal.kini)
  const [kilat, setKilat] = useState<{ hasil: HasilDuel; poin: number; kunci: number } | null>(null)
  const [gelembung, setGelembung] = useState<Gelembung[]>([])
  const [toast, setToast] = useState('')
  const [galat, setGalat] = useState('')
  const [senyap, setSenyap] = useState(false)
  const [dukung, setDukung] = useState<0 | 1>(0)
  const [jeda, setJeda] = useState(false)
  const [tersalin, setTersalin] = useState(false)
  const [proses, mulai] = useTransition()
  const menyerah = useRef<HTMLDialogElement>(null)

  const saya = k.saya
  const sisiSaya = saya !== null ? k.sisi[saya] : null
  const nomor = soal && sisiSaya ? sisiSaya.posisi : -1
  const jIni = jawaban?.nomor === nomor ? jawaban.j : null

  // Semua yang dibaca interval disimpan di ref supaya interval tidak dibuat ulang setiap keadaan berubah.
  const ref = useRef({ k, nomor, jIni, selisih: 0, versi: 0, sibuk: false, otomatis: -1, milik: new Set<number>(), senyap })
  useEffect(() => {
    Object.assign(ref.current, { k, nomor, jIni, senyap })
  })
  useEffect(() => {
    ref.current.selisih = p.awal.kini - Date.now()
  }, [p.awal.kini])

  const audio = useRef(new Map<string, HTMLAudioElement>())
  function putar(id: string) {
    const x = p.suara.find((s) => s.id === id)
    if (!x || ref.current.senyap) return
    let a = audio.current.get(id)
    if (!a) audio.current.set(id, (a = new Audio(x.url)))
    const salin = a.cloneNode() as HTMLAudioElement
    salin.volume = 0.6
    salin.play().catch(() => {})
  }

  function tampilkanToast(teks: string) {
    setToast(teks)
    setTimeout(() => setToast((t) => (t === teks ? '' : t)), 3500)
  }

  function terima(baru: KeadaanDuel) {
    const lama = ref.current.k
    ref.current.selisih = baru.kini - Date.now()
    ref.current.k = baru
    if (baru.soal !== undefined) {
      setSoal(baru.soal)
      ref.current.nomor = baru.saya !== null ? (baru.sisi[baru.saya]?.posisi ?? -1) : -1
    }
    if (baru.penonton > lama.penonton) tampilkanToast(`+${baru.penonton - lama.penonton} penonton · ${baru.penonton} orang menonton duel ini`)
    const sorak = baru.sorakan.filter((x: Sorakan) => !ref.current.milik.has(x.id))
    for (const x of sorak) putar(x.suara)
    if (sorak.length) {
      const nama = (id: string) => p.suara.find((s) => s.id === id)?.nama ?? 'Sorakan'
      const baruG = sorak.map((x) => ({ id: x.id, untuk: x.untuk, teks: `${x.dari}: ${nama(x.suara)}` }))
      setGelembung((g) => [...g, ...baruG].slice(-6))
      setTimeout(() => setGelembung((g) => g.filter((x) => !baruG.some((b) => b.id === x.id))), 3200)
    }
    setK({ ...baru, kursor: Math.max(baru.kursor, lama.kursor) })
  }

  async function tanya() {
    const r = ref.current
    if (document.hidden || r.sibuk) return
    const versi = r.versi
    try {
      const res = await fetch(`/api/duel/${r.k.id}?soal=${r.nomor}&sejak=${r.k.kursor}`, { cache: 'no-store' })
      if (!res.ok) return
      const baru: KeadaanDuel = await res.json()
      // Jawaban yang baru terkirim lebih baru daripada jawaban polling yang dimulai sebelumnya.
      if (versi === ref.current.versi && !ref.current.sibuk) terima(baru)
    } catch {}
  }

  // Polling keadaan duel selama belum selesai. Penonton bertanya lebih jarang.
  const selesai = k.status === 'selesai' || k.status === 'batal'
  useEffect(() => {
    if (selesai) return
    const t = setInterval(tanya, k.saya === null ? 2000 : 1500)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- tanya membaca ref
  }, [selesai, k.saya])

  // Jam lokal yang disamakan dengan jam server, untuk hitung mundur dan sisa waktu soal.
  useEffect(() => {
    if (selesai) return
    const t = setInterval(() => setJam(Date.now() + ref.current.selisih), 200)
    return () => clearInterval(t)
  }, [selesai])

  function kirim(j: Jawaban) {
    const r = ref.current
    if (r.sibuk || r.nomor < 0) return
    r.sibuk = true
    const n = r.nomor
    mulai(async () => {
      setGalat('')
      const h: HasilJawab = await jawabDuel(r.k.id, n, j).catch(() => ({ galat: PUTUS }))
      ref.current.sibuk = false
      ref.current.versi++
      if (h.galat) setGalat(h.galat)
      if (h.hasil) setKilat({ hasil: h.hasil, poin: h.poin ?? 0, kunci: Date.now() })
      if (h.keadaan) terima(h.keadaan)
    })
  }

  // Hitung mundur selesai: langsung minta soal pertama. Waktu soal habis: kirim jawaban yang sudah dipilih (atau kosong).
  const hitung = k.status === 'berjalan' && k.mulai && jam < k.mulai ? Math.ceil((k.mulai - jam) / 1000) : 0
  const sisaSaya = sisiSaya?.batas && !hitung ? sisiSaya.batas - jam : null
  useEffect(() => {
    if (k.status !== 'berjalan' || saya === null) return
    if (!hitung && !soal && sisiSaya && !sisiSaya.selesai) tanya()
    if (soal && sisaSaya !== null && sisaSaya <= 0 && ref.current.otomatis !== nomor) {
      ref.current.otomatis = nomor
      kirim(ref.current.jIni)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- dipicu jam
  }, [hitung === 0, sisaSaya !== null && sisaSaya <= 0, soal, nomor])

  useEffect(() => {
    if (!kilat) return
    const t = setTimeout(() => setKilat(null), 1100)
    return () => clearTimeout(t)
  }, [kilat])

  function sorak(id: string) {
    setJeda(true)
    putar(id)
    setTimeout(() => setJeda(false), 2500)
    mulai(async () => {
      const r = await soraki(k.id, id, dukung).catch(() => ({ galat: PUTUS }) as { id?: number; galat?: string })
      if (r.id) ref.current.milik.add(r.id)
      setGalat(r.galat ?? '')
    })
  }

  const main = saya !== null && k.status === 'berjalan' && sisiSaya && !sisiSaya.selesai
  const lawan = saya !== null ? k.sisi[saya === 0 ? 1 : 0] : null
  const detik = sisaSaya !== null ? Math.max(0, Math.ceil(sisaSaya / 1000)) : null

  return (
    <div className="tes duel">
      <header className="tes-atas">
        <Link href="/duel" className="btn btn-ikon hanya-ponsel" aria-label="Keluar dari halaman duel">
          <Ikon n="tutup" />
        </Link>
        <Wordmark />
        <div className="tes-judul">
          <b>{p.bank}</b>
          <span>
            {JENIS[k.jenis]} · {k.n} soal · {k.detik} detik per soal
          </span>
        </div>
        <span className="pengisi" aria-hidden="true" />
        {k.status !== 'menunggu' && k.status !== 'batal' && (
          <button type="button" className="chip-penonton" onClick={() => tampilkanToast(`${k.penonton} orang sedang menonton duel ini`)}>
            <Ikon n="mata" ukuran={18} />
            <span className="mono">{k.penonton}</span>
            <span className="sr-only">penonton</span>
          </button>
        )}
        {saya !== null && k.status === 'berjalan' && (
          <button
            type="button"
            className="btn btn-ikon"
            aria-pressed={!senyap}
            aria-label={senyap ? 'Nyalakan suara sorakan' : 'Bisukan suara sorakan'}
            title={senyap ? 'Nyalakan suara sorakan' : 'Bisukan suara sorakan'}
            onClick={() => setSenyap(!senyap)}
          >
            <Ikon n={senyap ? 'senyap' : 'suara'} />
          </button>
        )}
        {main && k.status === 'berjalan' ? (
          <button type="button" className="btn btn-hantu" onClick={() => menyerah.current?.showModal()}>
            Menyerah
          </button>
        ) : (
          <Link href="/duel" className="btn btn-sekunder hanya-desktop">
            Keluar
          </Link>
        )}
      </header>

      <main className="duel-isi">
        {k.status === 'menunggu' ? (
          <section className="kartu kartu-isi duel-tunggu" aria-labelledby="judul-tunggu">
            <Sprite n="pipit" skala={4} />
            {saya === 0 ? (
              <>
                <h1 id="judul-tunggu">Menunggu temanmu</h1>
                <p className="redup">
                  Kirim tautan ini ke temanmu. Duel mulai begitu tantangan diterima. Tantangan berlaku 15 menit dan hanya bisa diterima satu orang.
                </p>
                <div className="salin-tautan">
                  <label className="sr-only" htmlFor="tautan-duel">
                    Tautan tantangan
                  </label>
                  <input id="tautan-duel" className="input mono" readOnly value={p.tautan} onFocus={(e) => e.currentTarget.select()} />
                  <button
                    type="button"
                    className="btn btn-primer"
                    onClick={async () => {
                      if (navigator.share) await navigator.share({ title: 'Tantangan duel JamTerbangIn', url: p.tautan }).catch(() => {})
                      else {
                        await navigator.clipboard?.writeText(p.tautan)
                        setTersalin(true)
                      }
                    }}
                  >
                    {tersalin ? 'Tersalin' : 'Bagikan'}
                  </button>
                </div>
                <form action={batalkanTantangan.bind(null, k.id)}>
                  <button type="submit" className="btn btn-hantu">
                    Batalkan tantangan
                  </button>
                </form>
              </>
            ) : (
              <>
                <h1 id="judul-tunggu">{k.sisi[0]?.nama ?? 'Seseorang'} menantangmu duel</h1>
                <p className="redup">
                  {p.bank}: {k.n} soal, {k.detik} detik per soal. Jawab benar secepat mungkin. Pemenang mendapat poin duel, dan lawan yang poinnya
                  lebih tinggi memberi lebih banyak poin.
                </p>
                {p.bisaMain ? (
                  <button
                    type="button"
                    className="btn btn-primer"
                    disabled={proses}
                    autoFocus
                    onClick={() =>
                      mulai(async () => {
                        const r = await terimaDuel(k.id).catch(() => ({ galat: PUTUS }))
                        if (r.galat) setGalat(r.galat)
                        else await tanya()
                      })
                    }
                  >
                    {proses ? 'Menerima…' : 'Terima tantangan'}
                  </button>
                ) : (
                  <p className="redup">Hanya peserta yang bisa menerima tantangan.</p>
                )}
              </>
            )}
            {galat && (
              <p className="galat-teks" role="alert">
                {galat}
              </p>
            )}
          </section>
        ) : k.status === 'batal' ? (
          <section className="kartu kartu-isi duel-tunggu">
            <Sprite n="slime" skala={4} />
            <h1>Tantangan tidak berlaku</h1>
            <p className="redup">Tantangan ini dibatalkan atau sudah lewat 15 menit tanpa diterima.</p>
            <Link href="/duel" className="btn btn-primer">
              Ke halaman Duel
            </Link>
          </section>
        ) : (
          <>
            <section className={`papan-duel${kilat ? ` kilat-${kilat.hasil}` : ''}`} aria-label="Papan skor duel">
              <Sisi s={k.sisi[0]} urut={0} k={k} jam={jam} gelembung={gelembung} />
              <div className="duel-tengah" aria-hidden="true">
                <span className="vs">VS</span>
              </div>
              <Sisi s={k.sisi[1]} urut={1} k={k} jam={jam} gelembung={gelembung} />
              <Lintasan k={k} />
              {kilat && saya !== null && (
                <span key={kilat.kunci} className={`poin-terbang sisi-${saya} ${kilat.hasil}`} role="status">
                  {kilat.hasil === 'benar' ? `+${kilat.poin}` : KILAT[kilat.hasil]}
                </span>
              )}
            </section>

            {k.status === 'selesai' ? (
              <Hasil k={k} />
            ) : main ? (
              soal ? (
                <div className="duel-soal">
                  <div className="timer mono duel-timer" role="timer" aria-label="Sisa waktu soal">
                    <Ikon n="jam" />
                    {detik ?? '-'}
                    <small>detik</small>
                  </div>
                  <p className="sr-only" aria-live="polite">
                    {detik !== null && detik <= 5 && detik > 0 ? `Sisa ${detik} detik.` : ''}
                  </p>
                  <KartuSoal
                    key={`${nomor}:${soal.id}`}
                    soal={soal}
                    jawaban={jIni}
                    ubah={(j) => setJawaban({ nomor, j })}
                    umpan={null}
                    papanSimbol={p.papanSimbol}
                    kepala={
                      <>
                        <b>Soal {nomor + 1}</b> dari {k.n}
                      </>
                    }
                    kirim={() => kirim(jIni)}
                    aksi={
                      <>
                        <button type="button" className="btn btn-hantu" onClick={() => kirim(null)} disabled={proses}>
                          Lewati
                        </button>
                        {galat && (
                          <p className="galat-teks" role="alert" style={{ marginTop: 0 }}>
                            {galat}
                          </p>
                        )}
                        <button type="submit" className="btn btn-primer" disabled={proses || !terisi(jIni)}>
                          {proses ? 'Memeriksa…' : 'Jawab'}
                        </button>
                      </>
                    }
                  />
                </div>
              ) : (
                <section className="kartu kartu-isi duel-tunggu">
                  <p className="redup">{hitung ? 'Bersiap…' : 'Memuat soal…'}</p>
                </section>
              )
            ) : saya !== null ? (
              <section className="kartu kartu-isi duel-tunggu" aria-live="polite">
                <Sprite n="pipit" skala={4} />
                <h1>{sisiSaya?.menyerah ? 'Kamu menyerah' : 'Kamu sudah selesai'}</h1>
                <p className="redup">
                  {lawan?.selesai
                    ? 'Menghitung hasil…'
                    : `Menunggu ${lawan?.nama ?? 'lawan'} menyelesaikan soal ${Math.min((lawan?.posisi ?? 0) + 1, k.n)} dari ${k.n}.`}
                </p>
              </section>
            ) : (
              <section className="kartu soundboard" aria-labelledby="judul-soundboard">
                <h2 id="judul-soundboard">Soundboard</h2>
                <p className="redup">
                  Pilih pemain yang kamu dukung, lalu tekan suara. Sorakanmu terdengar di layar kedua pemain dan semua penonton.
                </p>
                <div className="pilih-dukung" role="radiogroup" aria-label="Pemain yang didukung">
                  {k.sisi.map((s, i) =>
                    s ? (
                      <button
                        key={i}
                        type="button"
                        role="radio"
                        aria-checked={dukung === i}
                        className={`dukung dukung-${i}`}
                        onClick={() => setDukung(i as 0 | 1)}
                      >
                        Dukung {s.nama}
                      </button>
                    ) : null,
                  )}
                </div>
                {p.suara.length === 0 ? (
                  <p className="redup">Admin belum mengunggah efek suara. Soundboard muncul di sini setelah ada suara.</p>
                ) : (
                  <div className="kisi-suara">
                    {p.suara.map((x) => (
                      <button key={x.id} type="button" className="btn btn-sekunder" disabled={jeda} onClick={() => sorak(x.id)}>
                        <Ikon n="suara" ukuran={18} /> {x.nama}
                      </button>
                    ))}
                  </div>
                )}
                {galat && (
                  <p className="galat-teks" role="alert">
                    {galat}
                  </p>
                )}
              </section>
            )}
          </>
        )}
      </main>

      {hitung > 0 && (
        <div className="duel-vs" role="status" aria-live="assertive">
          <span className="vs-nama vs-kiri">{k.sisi[0]?.nama}</span>
          <span className="vs-besar">VS</span>
          <span className="vs-nama vs-kanan">{k.sisi[1]?.nama}</span>
          <span key={hitung} className="vs-hitung">
            {hitung}
          </span>
        </div>
      )}

      {toast && (
        <div className="toast" role="status">
          <Ikon n="mata" ukuran={18} /> {toast}
        </div>
      )}

      <dialog ref={menyerah} className="dialog" aria-labelledby="judul-menyerah">
        <h2 id="judul-menyerah">Menyerah?</h2>
        <p>Duel langsung berakhir dan lawanmu menang. Poin duelmu berkurang seperti saat kalah.</p>
        <form action={menyerahDuel.bind(null, k.id)} className="dialog-aksi">
          <button type="button" className="btn btn-sekunder" autoFocus onClick={() => menyerah.current?.close()}>
            Lanjut bertanding
          </button>
          <button type="submit" className="btn btn-bahaya">
            Menyerah
          </button>
        </form>
      </dialog>
    </div>
  )
}

function Hasil({ k }: { k: KeadaanDuel }) {
  const [a, b] = k.sisi
  const pemenang = k.pemenang !== null ? k.sisi[k.pemenang] : null
  const saya = k.saya !== null ? k.sisi[k.saya] : null
  const judul = k.pemenang === null ? 'Seri!' : k.saya === null ? `${pemenang?.nama} menang` : k.pemenang === k.saya ? 'Kamu menang!' : 'Kamu kalah'
  return (
    <section className={`kartu kartu-isi duel-hasil${k.saya !== null && k.pemenang === k.saya ? ' hasil-menang' : ''}`} aria-labelledby="judul-hasil">
      {k.saya !== null && k.pemenang === k.saya && (
        <div className="konfeti" aria-hidden="true">
          {Array.from({ length: 18 }, (_, i) => (
            <i key={i} style={{ '--i': i } as CSSProperties} />
          ))}
        </div>
      )}
      <h1 id="judul-hasil">{judul}</h1>
      <p className="skor-besar duel-skor">
        {a?.poin ?? 0} <small>:</small> {b?.poin ?? 0}
      </p>
      <p className="redup">
        {a?.nama} {a?.benar ?? 0} benar · {b?.nama} {b?.benar ?? 0} benar
        {a?.menyerah || b?.menyerah ? ` · ${a?.menyerah ? a.nama : b?.nama} menyerah` : ''}
      </p>
      {saya && saya.eloUbah !== null && (
        <p className="ubah-elo">
          Poin duel {saya.elo} → <b>{saya.elo + saya.eloUbah}</b>{' '}
          <span className={saya.eloUbah >= 0 ? 'naik' : 'turun'}>
            ({saya.eloUbah >= 0 ? '+' : ''}
            {saya.eloUbah})
          </span>
        </p>
      )}
      <div className="deret-tombol">
        <Link href="/duel" className="btn btn-primer">
          {k.saya !== null ? 'Duel lagi' : 'Ke halaman Duel'}
        </Link>
        <Link href="/beranda" className="btn btn-sekunder">
          Beranda
        </Link>
      </div>
    </section>
  )
}
