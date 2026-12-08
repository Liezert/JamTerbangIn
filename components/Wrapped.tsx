'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { TOMBOL } from '@/lib/stik'
import { BULAN, julukan, type DataWrapped } from '@/lib/wrapped'
import { durasi, tanggal } from '@/lib/format'
import { Ikon } from './Ikon'
import { LambangPangkat } from './Pangkat'
import { Sprite } from './Piksel'
import { useStik } from './useStik'

const LAMA_SLIDE = 6500

/** Angka yang menghitung naik bertahap saat slide muncul (langsung nilai akhir jika gerak dikurangi). */
function Hitung({ nilai, akhiran = '' }: { nilai: number; akhiran?: string }) {
  const [kini, setKini] = useState(0)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const t = requestAnimationFrame(() => setKini(nilai))
      return () => cancelAnimationFrame(t)
    }
    const mulai = performance.now()
    let r = 0
    const jalan = (t: number) => {
      // Naik per anak tangga (12 langkah) seperti layar skor arcade, bukan mulus.
      const k = Math.min(1, (t - mulai) / 1100)
      setKini(Math.round((Math.floor(k * 12) / 12) * nilai))
      if (k < 1) r = requestAnimationFrame(jalan)
    }
    r = requestAnimationFrame(jalan)
    return () => cancelAnimationFrame(r)
  }, [nilai])
  return (
    <span className="wr-angka">
      {kini.toLocaleString('id-ID')}
      {akhiran}
    </span>
  )
}

/** Bagian slide yang muncul berurutan; `i` menentukan urutan munculnya. */
const M = ({ i, children, className, style }: { i: number; children: ReactNode; className?: string; style?: CSSProperties }) => (
  <div className={`wr-muncul ${className ?? ''}`} style={{ ...style, ['--i' as string]: i }}>
    {children}
  </div>
)

type Slide = { kunci: string; tema: string; isi: ReactNode }

function susunSlide(d: DataWrapped): Slide[] {
  const j = julukan(d.jamFavorit)
  const puncakJam = Math.max(...d.jam, 1)
  const slide: Slide[] = [
    {
      kunci: 'buka',
      tema: 'malam',
      isi: (
        <>
          <M i={0}>
            <Sprite n="pipit" skala={7} className="wr-pipit" />
          </M>
          <M i={1} className="wr-kecil">
            JamTerbangIn
          </M>
          <M i={2}>
            <h1 className="wr-judul-besar">
              Wrapped <span className="wr-angka">{d.tahun}</span>
            </h1>
          </M>
          <M i={3} className="wr-teks">
            Setahun terbangmu, {d.username}. Siap melihat rutemu?
          </M>
        </>
      ),
    },
    {
      kunci: 'tryout',
      tema: 'aksen',
      isi: (
        <>
          <M i={0} className="wr-kecil">
            Tahun ini kamu lepas landas
          </M>
          <M i={1} className="wr-raksasa">
            <Hitung nilai={d.jumlah} />
          </M>
          <M i={2} className="wr-judul">
            kali try out
          </M>
          <M i={3} className="wr-kotak-dua">
            <div>
              <b className="wr-angka">{durasi(d.menit)}</b>
              <span>jam terbang</span>
            </div>
            <div>
              <b>
                <Hitung nilai={d.dijawab} />
              </b>
              <span>soal dijawab</span>
            </div>
          </M>
          <M i={4}>
            <Sprite n="pesawat" skala={5} className="wr-pesawat" />
          </M>
        </>
      ),
    },
    {
      kunci: 'ujian',
      tema: 'malam',
      isi: (
        <>
          <M i={0} className="wr-kecil">
            Rute favoritmu
          </M>
          <M i={1}>
            <h2 className="wr-judul">{d.ujian[0].judul}</h2>
          </M>
          <M i={2} className="wr-teks">
            {d.ujian[0].jumlah} kali kamu terbang ke sini.
          </M>
          <M i={3} className="wr-daftar">
            {d.ujian.slice(0, 3).map((u, k) => (
              <div key={u.judul} className="wr-baris">
                <span className="wr-angka">{k + 1}</span>
                <span className="wr-baris-isi">
                  <span>{u.judul}</span>
                  <i style={{ ['--lebar' as string]: `${(u.jumlah / d.ujian[0].jumlah) * 100}%`, ['--i' as string]: k }} />
                </span>
                <b className="wr-angka">{u.jumlah}</b>
              </div>
            ))}
          </M>
        </>
      ),
    },
  ]
  if (d.terbaik)
    slide.push({
      kunci: 'terbaik',
      tema: 'oranye',
      isi: (
        <>
          <M i={0} className="wr-kecil">
            Pendaratan terbaikmu
          </M>
          <M i={1} className="wr-raksasa">
            <Hitung nilai={d.terbaik.nilai} />
          </M>
          <M i={2} className="wr-judul">
            {d.terbaik.judul}
          </M>
          <M i={3} className="wr-teks">
            {tanggal(d.terbaik.tanggal)}
            {d.terbaik.naik > 0 ? `. Naik ${d.terbaik.naik} poin dari try out pertamamu di ujian ini.` : '.'}
          </M>
          <M i={4}>
            <Sprite n="mahkota" skala={8} className="wr-goyang" />
          </M>
        </>
      ),
    })
  slide.push(
    {
      kunci: 'jam',
      tema: 'malam',
      isi: (
        <>
          <M i={0} className="wr-kecil">
            Kamu paling sering terbang pukul
          </M>
          <M i={1} className="wr-raksasa">
            <span className="wr-angka">{String(d.jamFavorit).padStart(2, '0')}.00</span>
          </M>
          <M i={2}>
            <h2 className="wr-judul">Kamu {j.nama}</h2>
          </M>
          <M i={3} className="wr-teks">
            {j.teks}
          </M>
          <M i={4} className="wr-jam" style={{ ['--puncak' as string]: puncakJam }}>
            <div role="img" aria-label={`Try out per jam, terbanyak pukul ${d.jamFavorit}.00`}>
              {d.jam.map((n, k) => (
                <i key={k} className={k === d.jamFavorit ? 'puncak' : undefined} style={{ ['--t' as string]: n / puncakJam, ['--i' as string]: k }} />
              ))}
            </div>
            <span aria-hidden="true">
              <span>00</span>
              <span>06</span>
              <span>12</span>
              <span>18</span>
              <span>23</span>
            </span>
          </M>
        </>
      ),
    },
    {
      kunci: 'rekor',
      tema: 'aksen',
      isi: (
        <>
          <M i={0} className="wr-kecil">
            Rekor beruntunmu
          </M>
          <M i={1} className="wr-raksasa">
            <Hitung nilai={d.rekor} />
          </M>
          <M i={2} className="wr-judul">
            hari berturut-turut
          </M>
          <M i={3} className="wr-kotak-dua">
            <div>
              <b className="wr-angka">{d.hariTersibuk.jumlah}</b>
              <span>try out pada {tanggal(`${d.hariTersibuk.tanggal}T05:00:00Z`)}, hari tersibukmu</span>
            </div>
            <div>
              <b>{BULAN[d.bulanTeraktif]}</b>
              <span>bulan paling aktif</span>
            </div>
          </M>
        </>
      ),
    },
    {
      kunci: 'akurasi',
      tema: 'malam',
      isi: (
        <>
          <M i={0} className="wr-kecil">
            Dari semua soal yang kamu jawab
          </M>
          <M i={1} className="wr-raksasa">
            <Hitung nilai={d.benar} />
          </M>
          <M i={2} className="wr-judul">
            jawaban tepat sasaran
          </M>
          <M i={3} className="wr-akurasi" style={{ ['--akurasi' as string]: `${d.akurasi}%` }}>
            <div className="wr-bilah-akurasi">
              <i />
            </div>
            <span>
              Akurasi <b className="wr-angka">{d.akurasi}%</b>
            </span>
          </M>
        </>
      ),
    },
  )
  if (d.endless > 0 || d.duel.main > 0)
    slide.push({
      kunci: 'arena',
      tema: 'oranye-gelap',
      isi: (
        <>
          <M i={0} className="wr-kecil">
            Di luar try out
          </M>
          <M i={1}>
            <h2 className="wr-judul">Arena</h2>
          </M>
          <M i={2} className="wr-kotak-dua">
            {d.endless > 0 && (
              <div>
                <b>
                  <Hitung nilai={d.endless} />
                </b>
                <span>skor Endless terbaik</span>
              </div>
            )}
            {d.duel.main > 0 && (
              <div>
                <b className="wr-angka">
                  {d.duel.menang}/{d.duel.main}
                </b>
                <span>duel dimenangkan</span>
              </div>
            )}
          </M>
          <M i={3}>
            <Sprite n="badai" skala={5} className="wr-goyang" />
          </M>
        </>
      ),
    })
  slide.push({
    kunci: 'pangkat',
    tema: `pangkat p-${d.pangkat.toLowerCase()}`,
    isi: (
      <>
        <M i={0} className="wr-kecil">
          Kamu menutup tahun sebagai
        </M>
        <M i={1} className="wr-lambang">
          <LambangPangkat nama={d.pangkat} besar />
        </M>
        <M i={2}>
          <h2 className="wr-judul-besar">{d.pangkat}</h2>
        </M>
        {d.peringkat && (
          <M i={3} className="wr-teks">
            Peringkat #{d.peringkat.r} dari {d.peringkat.dari} peserta.{' '}
            {d.peringkat.persen <= 50 ? `Kamu termasuk ${d.peringkat.persen}% teratas.` : 'Terus terbang, tahun depan naik lagi.'}
          </M>
        )}
      </>
    ),
  })
  return slide
}

/** Cerita Wrapped layar penuh: ketuk kanan maju, ketuk kiri mundur, tahan untuk berhenti sejenak. */
export function Wrapped({ data }: { data: DataWrapped }) {
  const router = useRouter()
  const slide = susunSlide(data)
  const n = slide.length + 1 // ditambah slide ringkasan
  const [ke, setKe] = useState(0)
  const [jeda, setJeda] = useState(false)
  const tekan = useRef<number | null>(null)
  const akhir = ke === n - 1

  const maju = () => setKe((k) => Math.min(n - 1, k + 1))
  const mundur = () => setKe((k) => Math.max(0, k - 1))

  useEffect(() => {
    if (jeda || akhir) return
    const t = setTimeout(() => setKe((k) => Math.min(n - 1, k + 1)), LAMA_SLIDE)
    return () => clearTimeout(t)
  }, [ke, jeda, akhir, n])

  useEffect(() => {
    function tombol(e: KeyboardEvent) {
      if (e.key === 'ArrowRight' || e.key === ' ') setKe((k) => Math.min(n - 1, k + 1))
      else if (e.key === 'ArrowLeft') setKe((k) => Math.max(0, k - 1))
      else if (e.key === 'Escape') router.push('/beranda')
      else return
      e.preventDefault()
    }
    const sembunyi = () => setJeda(document.hidden)
    window.addEventListener('keydown', tombol)
    document.addEventListener('visibilitychange', sembunyi)
    return () => {
      window.removeEventListener('keydown', tombol)
      document.removeEventListener('visibilitychange', sembunyi)
    }
  }, [n, router])

  useStik((t) => {
    if (t === TOMBOL.dpadKanan || t === TOMBOL.r1 || t === TOMBOL.bawah) maju()
    else if (t === TOMBOL.dpadKiri || t === TOMBOL.l1 || t === TOMBOL.kanan) mundur()
    else if (t === TOMBOL.mulai) setJeda((j) => !j)
  })

  return (
    <div className="wrapped">
      <div className={`wr-panggung tema-${akhir ? 'malam' : slide[ke].tema}`}>
        <div className="wr-bintang" aria-hidden="true">
          {[...Array(9)].map((_, k) => (
            <Sprite key={k} n="bintang" skala={4} style={{ ['--k' as string]: k }} />
          ))}
        </div>
        <div className="wr-atas">
          <div className="wr-bilah" aria-hidden="true">
            {[...Array(n)].map((_, k) => (
              <i
                key={k}
                className={k < ke ? 'penuh' : k === ke ? `jalan${jeda || akhir ? ' jeda' : ''}` : undefined}
                style={{ ['--lama' as string]: `${LAMA_SLIDE}ms` }}
              >
                <b key={k === ke ? `${ke}` : undefined} />
              </i>
            ))}
          </div>
          <div className="wr-kendali">
            <span className="wr-kecil" aria-live="polite">
              {ke + 1} / {n}
              {jeda && !akhir ? ' · dijeda' : ''}
            </span>
            <button
              type="button"
              className="wr-tombol"
              onClick={() => setJeda((j) => !j)}
              aria-label={jeda ? 'Lanjutkan cerita' : 'Jeda cerita'}
              disabled={akhir}
            >
              <Ikon n={jeda ? 'kanan' : 'jeda'} />
            </button>
            <Link href="/beranda" className="wr-tombol" aria-label="Tutup Wrapped, kembali ke Beranda">
              <Ikon n="tutup" />
            </Link>
          </div>
        </div>

        {akhir ? (
          <Ringkasan data={data} ulang={() => setKe(0)} />
        ) : (
          <section
            key={slide[ke].kunci}
            className="wr-slide"
            aria-roledescription="slide"
            aria-label={`${ke + 1} dari ${n}`}
            onPointerDown={() => {
              tekan.current = performance.now()
              setJeda(true)
            }}
            onPointerUp={(e) => {
              const lama = tekan.current ? performance.now() - tekan.current : 0
              tekan.current = null
              setJeda(false)
              if (lama > 250) return
              const r = e.currentTarget.getBoundingClientRect()
              if (e.clientX - r.left < r.width * 0.3) mundur()
              else maju()
            }}
            onPointerCancel={() => {
              tekan.current = null
              setJeda(false)
            }}
          >
            {slide[ke].isi}
          </section>
        )}

        {!akhir && (
          <div className="wr-navigasi">
            <button type="button" className="wr-tombol" onClick={mundur} disabled={ke === 0} aria-label="Slide sebelumnya">
              <Ikon n="kiri" />
            </button>
            <span className="wr-kecil">
              <span className="hanya-ponsel">Ketuk untuk lanjut</span>
              <span className="hanya-desktop">Klik atau tekan → untuk lanjut</span>
            </span>
            <button type="button" className="wr-tombol" onClick={maju} aria-label="Slide berikutnya">
              <Ikon n="kanan" />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function Ringkasan({ data: d, ulang }: { data: DataWrapped; ulang: () => void }) {
  const [pesan, setPesan] = useState('')
  const gambar = '/wrapped/gambar'
  async function bagikan() {
    setPesan('Menyiapkan kartu…')
    try {
      const blob = await (await fetch(gambar)).blob()
      const berkas = new File([blob], `jamterbangin-wrapped-${d.tahun}.png`, { type: 'image/png' })
      if (navigator.canShare?.({ files: [berkas] })) {
        await navigator.share({ files: [berkas], title: `JamTerbangIn Wrapped ${d.tahun}`, text: `Wrapped ${d.tahun}-ku di JamTerbangIn` })
        return setPesan('')
      }
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: berkas.name })
      a.click()
      URL.revokeObjectURL(a.href)
      setPesan('Kartu tersimpan. Bagikan dari galeri atau folder unduhan.')
    } catch (e) {
      setPesan((e as Error).name === 'AbortError' ? '' : 'Kartu belum bisa dibuat. Periksa internet, lalu coba lagi.')
    }
  }
  return (
    <section className="wr-slide wr-ringkasan" aria-labelledby="judul-ringkasan">
      <M i={0} className="wr-kecil">
        Wrapped {d.tahun} · {d.username}
      </M>
      <M i={1}>
        <h2 id="judul-ringkasan" className="wr-judul">
          Rekap terbangmu
        </h2>
      </M>
      <M i={2} className="wr-kartu-ringkas">
        <div>
          <b className="wr-angka">{d.jumlah}</b>
          <span>try out</span>
        </div>
        <div>
          <b className="wr-angka">{durasi(d.menit)}</b>
          <span>jam terbang</span>
        </div>
        <div>
          <b className="wr-angka">{d.terbaik?.nilai ?? '-'}</b>
          <span>nilai terbaik</span>
        </div>
        <div>
          <b className="wr-angka">{d.rekor}</b>
          <span>hari beruntun</span>
        </div>
        <div className="lebar">
          <b>{d.ujian[0].judul}</b>
          <span>rute favorit</span>
        </div>
        <div className="lebar">
          <b>
            {julukan(d.jamFavorit).nama} · {d.pangkat}
          </b>
          <span>julukan dan pangkat</span>
        </div>
      </M>
      <M i={3} className="wr-aksi">
        <button type="button" className="btn btn-primer" onClick={bagikan}>
          <Ikon n="bagikan" /> Bagikan kartu
        </button>
        <a href={`${gambar}?unduh=1`} download className="btn btn-sekunder">
          <Ikon n="unduh" /> Unduh
        </a>
        <button type="button" className="btn btn-hantu wr-hantu" onClick={ulang}>
          Putar lagi
        </button>
      </M>
      {pesan && (
        <p className="wr-kecil" role="status">
          {pesan}
        </p>
      )}
    </section>
  )
}
