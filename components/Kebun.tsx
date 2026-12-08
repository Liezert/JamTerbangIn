'use client'
import { useRouter } from 'next/navigation'
import { useRef, useState, useTransition, type ReactNode } from 'react'
import { jawabKebun, jualPohon, naikkanKebun, siramPohon, tanamBiji, type HasilKebun } from '@/lib/aksi-minigame'
import { bunyi } from '@/lib/audio'
import {
  BIJI,
  formatKoin,
  hargaJual,
  hitungMutasi,
  KALI,
  MUTASI,
  mutasiTerlangka,
  peluangMutasi,
  RARITAS,
  tingkatRaritas,
  UNTUNG,
  type HurufMutasi,
} from '@/lib/kebun'
import { sasaranBerikut, terlewati, type BarisPapan } from '@/lib/minigame'
import type { KeadaanKebun, SoalMain } from '@/lib/minigame-server'
import type { Jawaban } from '@/lib/soal'
import type { NamaSprite } from '@/lib/sprite'
import { Sprite } from './Piksel'
import { ButirMutasi, PohonPiksel } from './Pohon'
import { SoalMinigame } from './SoalMinigame'

const PUTUS = 'Koneksi terputus. Periksa internet, lalu coba lagi.'
type Efek = { jenis: 'siram' | 'petir' | 'tumbuh' | 'jual'; teks?: string; n: number }
const persen = (x: number) => `${(x * 100).toLocaleString('id-ID', { maximumFractionDigits: 2 })}%`

/** Nama mutasi yang muncul di batang baru, misalnya "Emas, Kristal". */
const namaMutasi = (batang: string) =>
  hitungMutasi(batang)
    .map(([h]) => MUTASI[h].nama)
    .join(', ')

function Angka({ ikon, label, nilai }: { ikon: NamaSprite | ReactNode; label: string; nilai: string }) {
  return (
    <div>
      {typeof ikon === 'string' ? <Sprite n={ikon as NamaSprite} skala={3} /> : ikon}
      <span>
        <dt>{label}</dt>
        <dd>{nilai}</dd>
      </span>
    </div>
  )
}

/** Deret kotak tingkat peningkatan, terisi sampai tingkat sekarang. */
function Tingkat({ n, dari }: { n: number; dari: number }) {
  return (
    <span className="pip-tingkat" aria-hidden="true">
      {Array.from({ length: dari - 1 }, (_, i) => (
        <i key={i} className={i < n ? 'isi' : undefined} />
      ))}
    </span>
  )
}

export function Kebun(p: { userId: string; awal: KeadaanKebun; petirAwal: boolean; papan: { koin: BarisPapan[]; pohon: BarisPapan[][] } }) {
  const router = useRouter()
  const [k, setK] = useState(p.awal)
  const [soal, setSoal] = useState<SoalMain>(p.awal.main)
  const [hasilSoal, setHasilSoal] = useState<{ petir: boolean; baru: string } | null>(null)
  const [efek, setEfek] = useState<Efek | null>(p.petirAwal ? { jenis: 'petir', n: 0 } : null)
  const [langka, setLangka] = useState<{ h: HurufMutasi; n: number } | null>(null)
  const [kabar, setKabar] = useState(p.petirAwal ? 'Waktu soal habis saat kamu pergi, jadi pohonmu tersambar petir.' : '')
  const [galat, setGalat] = useState('')
  const [proses, mulai] = useTransition()
  const nEfek = useRef(1)
  const panggung = useRef<HTMLElement>(null)

  const tinggi = k.batang.length
  const biji = k.biji === null ? null : BIJI[k.biji]
  const papanPohon = k.biji === null ? [] : (p.papan.pohon[k.biji] ?? [])
  const rekorSaya = k.biji === null ? 0 : (k.rekor[k.biji]?.[0] ?? 0)
  const sasaranPohon = biji && tinggi > 0 ? sasaranBerikut(papanPohon, p.userId, tinggi) : null
  const sasaranKoin = sasaranBerikut(p.papan.koin, p.userId, k.koinTotal)
  const efekBaru = (e: Omit<Efek, 'n'>) => setEfek({ ...e, n: nEfek.current++ })
  const mutasiPohon = hitungMutasi(k.batang)
  const peluang = UNTUNG[k.untung].peluang

  function pakai(r: HasilKebun) {
    if (r.galat) setGalat(r.galat)
    if (r.keadaan) setK(r.keadaan)
  }
  function aksi(f: () => Promise<HasilKebun>, setelah?: (r: HasilKebun, lama: KeadaanKebun) => void) {
    const lama = k
    mulai(async () => {
      setGalat('')
      setKabar('')
      const r = await f().catch(() => ({ galat: PUTUS }) as HasilKebun)
      pakai(r)
      setelah?.(r, lama)
    })
  }

  function siram() {
    bunyi('siram')
    efekBaru({ jenis: 'siram' })
    setLangka(null)
    aksi(siramPohon, (r) => {
      if (r.keadaan?.main) {
        setHasilSoal(null)
        setSoal(r.keadaan.main)
      }
    })
  }

  async function jawab(questionId: string, j: Jawaban) {
    const lama = k
    const r = await jawabKebun(questionId, j)
    if (r.keadaan) setK(r.keadaan)
    if (!r.umpan) return { galat: r.galat ?? PUTUS }
    setHasilSoal({ petir: !!r.petir, baru: r.baru ?? '' })
    if (r.petir) {
      bunyi('petir')
      efekBaru({ jenis: 'petir' })
    } else {
      const h = mutasiTerlangka(r.baru ?? '')
      if (h) {
        bunyi('mutasi', tingkatRaritas(MUTASI[h].raritas))
        setLangka({ h, n: nEfek.current })
      } else bunyi('tumbuh')
      efekBaru({ jenis: 'tumbuh', teks: `+${r.baru?.length ?? 0} batang` })
      const t = (r.keadaan?.batang ?? lama.batang).length
      const lewat = lama.biji === null ? [] : terlewati(p.papan.pohon[lama.biji] ?? [], p.userId, lama.batang.length, t)
      if (lewat.length) setKabar(`Kamu melewati ${lewat.join(', ')} di papan pohon ${BIJI[lama.biji!].nama}!`)
    }
    return { umpan: r.umpan }
  }

  /** Kembali ke kebun setelah soal: di ponsel, gulir lagi ke pohon supaya hasilnya terlihat. */
  function keKebun() {
    setSoal(null)
    requestAnimationFrame(() => {
      const el = panggung.current
      if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  function jual() {
    aksi(jualPohon, (r, lama) => {
      if (r.terjual === undefined || !r.keadaan) return
      if (r.terjual > 0) bunyi('koin')
      efekBaru({ jenis: 'jual', teks: `+${formatKoin(r.terjual)} koin` })
      setLangka(null)
      const lewat = terlewati(p.papan.koin, p.userId, lama.koinTotal, r.keadaan.koinTotal)
      setKabar(
        lewat.length
          ? `Terjual ${formatKoin(r.terjual)} koin. Kamu melewati ${lewat.join(', ')} di papan koin!`
          : `Terjual ${formatKoin(r.terjual)} koin.`,
      )
      router.refresh()
    })
  }

  function beli(f: () => Promise<HasilKebun>) {
    aksi(f, (r) => {
      if (!r.galat) bunyi('koin')
    })
  }

  const kaliBerikut = KALI[k.kali + 1]
  const untungBerikut = UNTUNG[k.untung + 1]
  const baruDari = efek?.jenis === 'tumbuh' ? tinggi - (hasilSoal?.baru.length ?? 0) : undefined
  const r = langka && RARITAS[MUTASI[langka.h].raritas]

  return (
    <div className="kebun">
      <dl className="kebun-angka kartu">
        <Angka ikon="koin" label="Koin" nilai={formatKoin(k.koin)} />
        <Angka ikon="mahkota" label="Total panen" nilai={formatKoin(k.koinTotal)} />
        <Angka ikon="kantong" label="Pengali koin" nilai={`×${KALI[k.kali].kali}`} />
        <Angka ikon={<ButirMutasi h="p" />} label="Peluang mutasi" nilai={persen(peluang)} />
      </dl>

      <div className="kebun-isi">
        <section className="kartu kebun-panggung" aria-labelledby="judul-pot" ref={panggung}>
          <div className={`kebun-langit${efek?.jenis === 'petir' ? ' tersambar' : ''}`} key={efek?.jenis === 'petir' ? efek.n : 'langit'}>
            {efek?.jenis === 'petir' && (
              <div className="kilat" aria-hidden="true">
                <Sprite n="badai" skala={4} />
                <Sprite n="petir" skala={6} className="baut" />
              </div>
            )}
            <Sprite n="awan" skala={4} className="awan-hias" style={{ top: 28, left: '8%' }} />
            <Sprite n="awan" skala={3} className="awan-hias lambat" style={{ top: 84, right: '10%' }} />
            {langka && r && (
              <p className="kabar-mutasi" key={langka.n} style={{ ['--r' as string]: r.warna }}>
                <ButirMutasi h={langka.h} />
                <span>
                  <i className="raritas">Mutasi {r.nama}</i>
                  <b>
                    {MUTASI[langka.h].nama} ×{MUTASI[langka.h].kali}
                  </b>
                </span>
              </p>
            )}
            <div className="pohon-wadah">
              {k.biji !== null && (
                <PohonPiksel
                  key={efek?.jenis === 'tumbuh' ? efek.n : 'pohon'}
                  biji={k.biji}
                  batang={k.batang}
                  baru={baruDari}
                  className={efek?.jenis === 'tumbuh' ? 'tumbuh' : undefined}
                />
              )}
              <Sprite n="pot" skala={5} className="pot" />
            </div>
            {efek?.jenis === 'siram' && (
              <div className="siraman" key={efek.n} aria-hidden="true">
                <Sprite n="siram" skala={4} />
                <span className="tetes" />
              </div>
            )}
            {efek?.teks && (
              <span className="teks-melayang" key={efek.n} aria-hidden="true">
                {efek.teks}
              </span>
            )}
          </div>

          <div className="kebun-info">
            <div className="kebun-judul">
              <h2 id="judul-pot">{biji ? biji.nama : 'Pot kosong'}</h2>
              <p className="redup kecil">
                {biji ? `Tinggi ${tinggi} batang · rekormu ${rekorSaya}` : 'Pilih biji di toko. Kacang gratis untuk memulai.'}
              </p>
              {mutasiPohon.length > 0 && (
                <ul className="chip-mutasi" aria-label="Mutasi di pohon ini">
                  {mutasiPohon.map(([h, n]) => (
                    <li key={h} style={{ ['--r' as string]: RARITAS[MUTASI[h].raritas].warna }}>
                      <ButirMutasi h={h} /> {MUTASI[h].nama} <b>{n}</b>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {biji && (
              <div className="deret-tombol">
                <button type="button" className="btn btn-primer" onClick={siram} disabled={proses || !!soal}>
                  <Sprite n="siram" skala={2} /> Siram
                </button>
                <button type="button" className="btn btn-sekunder" onClick={jual} disabled={proses || !!soal}>
                  {tinggi ? (
                    <>
                      <Sprite n="koin" skala={2} /> Jual {formatKoin(k.harga)}
                    </>
                  ) : (
                    'Cabut'
                  )}
                </button>
              </div>
            )}
          </div>
          <div role="status" className="kebun-kabar">
            {kabar && <p className="kabar">{kabar}</p>}
            {galat && <p className="galat-teks">{galat}</p>}
            {sasaranPohon && (
              <p className="kecil">
                Kurang <b>{sasaranPohon.kurang} batang</b> lagi untuk melewati <b>{sasaranPohon.username}</b> di papan pohon {biji!.nama}.
              </p>
            )}
            {sasaranKoin && (
              <p className="kecil redup">
                Kurang {formatKoin(sasaranKoin.kurang)} koin panen lagi untuk melewati {sasaranKoin.username} di papan koin.
              </p>
            )}
          </div>
        </section>

        {soal ? (
          <SoalMinigame
            key={soal.soal.id}
            main={soal}
            judul="Soal siraman"
            kirim={jawab}
            lanjut={keKebun}
            labelLanjut="Kembali ke kebun"
            hasil={
              hasilSoal && (
                <p className={`hasil-siram ${hasilSoal.petir ? 'petir' : 'tumbuh'}`}>
                  {hasilSoal.petir
                    ? 'Petir menyambar! Tinggi pohon kembali 0.'
                    : `Pohon tumbuh ${hasilSoal.baru.length} batang${namaMutasi(hasilSoal.baru) ? `, mutasi ${namaMutasi(hasilSoal.baru)}` : ''}.`}
                </p>
              )
            }
          />
        ) : (
          <aside className="kebun-toko">
            <section className="kartu kartu-isi" aria-labelledby="judul-toko">
              <h2 id="judul-toko">Toko biji</h2>
              <ul className="toko-biji">
                {BIJI.map((b, i) => {
                  const kurang = b.harga - k.koin
                  const ditanam = k.biji === i
                  return (
                    <li key={b.nama} className={ditanam ? 'ditanam' : kurang > 0 ? 'terkunci' : undefined}>
                      <PohonPiksel biji={i} batang="" tinggi={24} ikon className="ikon-biji" />
                      <b>{b.nama}</b>
                      <span className="kecil redup">
                        +{b.tumbuh} batang/siram · {b.nilai} koin/batang
                        {k.rekor[i] ? ` · rekor ${k.rekor[i][0]}` : ''}
                      </span>
                      {ditanam ? (
                        <span className="tanda-tanam">Sedang ditanam</span>
                      ) : (
                        <>
                          {kurang > 0 && (
                            <span className="kemajuan" title={`Kurang ${formatKoin(kurang)} koin`}>
                              <i style={{ width: `${Math.max(2, (k.koin / b.harga) * 100)}%` }} />
                            </span>
                          )}
                          <button
                            type="button"
                            className="btn btn-sekunder"
                            onClick={() => beli(() => tanamBiji(i))}
                            disabled={proses || k.biji !== null || kurang > 0}
                            title={k.biji !== null ? 'Jual tanamanmu dulu' : kurang > 0 ? `Kurang ${formatKoin(kurang)} koin` : undefined}
                          >
                            {b.harga ? (
                              <>
                                <Sprite n="koin" skala={2} /> {formatKoin(b.harga)}
                              </>
                            ) : (
                              'Gratis'
                            )}
                          </button>
                        </>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
            <section className="kartu kartu-isi" aria-labelledby="judul-tingkat">
              <h2 id="judul-tingkat">Peningkatan</h2>
              <ul className="daftar-biji">
                <li>
                  <ButirMutasi h="p" />
                  <span className="nama-biji">
                    <b>Keberuntungan</b>
                    <span className="kecil redup">
                      {untungBerikut ? `Peluang mutasi ${persen(peluang)} → ${persen(untungBerikut.peluang)}` : 'Tingkat tertinggi'}
                    </span>
                    <Tingkat n={k.untung} dari={UNTUNG.length} />
                  </span>
                  {untungBerikut && (
                    <button
                      type="button"
                      className="btn btn-sekunder"
                      onClick={() => beli(() => naikkanKebun('untung'))}
                      disabled={proses || k.koin < untungBerikut.harga}
                    >
                      <Sprite n="koin" skala={2} /> {formatKoin(untungBerikut.harga)}
                    </button>
                  )}
                </li>
                <li>
                  <Sprite n="kantong" skala={3} className="ikon-biji" />
                  <span className="nama-biji">
                    <b>Pengali koin</b>
                    <span className="kecil redup">
                      {kaliBerikut ? `Hasil panen ×${KALI[k.kali].kali} → ×${kaliBerikut.kali}` : 'Tingkat tertinggi'}
                    </span>
                    <Tingkat n={k.kali} dari={KALI.length} />
                  </span>
                  {kaliBerikut && (
                    <button
                      type="button"
                      className="btn btn-sekunder"
                      onClick={() => beli(() => naikkanKebun('kali'))}
                      disabled={proses || k.koin < kaliBerikut.harga}
                    >
                      <Sprite n="koin" skala={2} /> {formatKoin(kaliBerikut.harga)}
                    </button>
                  )}
                </li>
              </ul>
            </section>
            <section className="kartu kartu-isi" aria-labelledby="judul-mutasi">
              <h2 id="judul-mutasi">Mutasi</h2>
              <p className="kecil redup">
                Tiap batang baru berpeluang {persen(peluang)} bermutasi. Mutasi tumbuh sebagai buah dan melipatgandakan nilai batangnya.
              </p>
              <ul className="katalog-mutasi">
                {(Object.keys(MUTASI) as HurufMutasi[]).map((h) => {
                  const m = MUTASI[h]
                  const rr = RARITAS[m.raritas]
                  return (
                    <li key={h} style={{ ['--r' as string]: rr.warna }}>
                      <ButirMutasi h={h} />
                      <span>
                        <b>{m.nama}</b>
                        <i className="raritas">{rr.nama}</i>
                      </span>
                      <span className="mutasi-angka">
                        <b>×{m.kali}</b>
                        <span className="kecil redup">{persen(peluangMutasi(h, peluang))}</span>
                      </span>
                    </li>
                  )
                })}
              </ul>
              <p className="kecil redup">
                Harga jual naik 10% untuk tiap batang, jadi pohon tinggi jauh lebih mahal.
                {biji && tinggi > 0 && ` Pohonmu sekarang ${formatKoin(hargaJual(k.biji!, k.batang, k.kali))} koin.`}
              </p>
            </section>
          </aside>
        )}
      </div>
    </div>
  )
}
