'use client'
import { useRouter } from 'next/navigation'
import { useRef, useState, useTransition } from 'react'
import { jawabKebun, jualPohon, naikkanKebun, siramPohon, tanamBiji, type HasilKebun } from '@/lib/aksi-minigame'
import { BIJI, formatKoin, hargaJual, KALI, MUTASI, UNTUNG, type HurufMutasi } from '@/lib/kebun'
import { sasaranBerikut, terlewati, type BarisPapan } from '@/lib/minigame'
import type { KeadaanKebun, SoalMain } from '@/lib/minigame-server'
import type { Jawaban } from '@/lib/soal'
import { Sprite } from './Piksel'
import { SoalMinigame } from './SoalMinigame'

const PUTUS = 'Koneksi terputus. Periksa internet, lalu coba lagi.'
type Efek = { jenis: 'siram' | 'petir' | 'tumbuh' | 'jual'; teks?: string; n: number }
const persen = (x: number) => `${Math.round(x * 100)}%`

/** Nama mutasi yang muncul di batang baru, misalnya "Emas, Kristal". */
const namaMutasi = (batang: string) => [...new Set([...batang].filter((c) => c in MUTASI))].map((c) => MUTASI[c as HurufMutasi].nama).join(', ')

export function Kebun(p: { userId: string; awal: KeadaanKebun; petirAwal: boolean; papan: { koin: BarisPapan[]; pohon: BarisPapan[][] } }) {
  const router = useRouter()
  const [k, setK] = useState(p.awal)
  const [soal, setSoal] = useState<SoalMain>(p.awal.main)
  const [hasilSoal, setHasilSoal] = useState<{ petir: boolean; baru: string } | null>(null)
  const [efek, setEfek] = useState<Efek | null>(p.petirAwal ? { jenis: 'petir', n: 0 } : null)
  const [kabar, setKabar] = useState(p.petirAwal ? 'Waktu soal habis saat kamu pergi, jadi pohonmu tersambar petir.' : '')
  const [galat, setGalat] = useState('')
  const [proses, mulai] = useTransition()
  const nEfek = useRef(1)

  const tinggi = k.batang.length
  const biji = k.biji === null ? null : BIJI[k.biji]
  const papanPohon = k.biji === null ? [] : (p.papan.pohon[k.biji] ?? [])
  const rekorSaya = k.biji === null ? 0 : (k.rekor[k.biji]?.[0] ?? 0)
  const sasaranPohon = biji && tinggi > 0 ? sasaranBerikut(papanPohon, p.userId, tinggi) : null
  const sasaranKoin = sasaranBerikut(p.papan.koin, p.userId, k.koinTotal)
  const efekBaru = (e: Omit<Efek, 'n'>) => setEfek({ ...e, n: nEfek.current++ })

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
    efekBaru({ jenis: 'siram' })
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
    if (r.petir) efekBaru({ jenis: 'petir' })
    else {
      const mut = namaMutasi(r.baru ?? '')
      efekBaru({ jenis: 'tumbuh', teks: `+${r.baru?.length ?? 0} batang${mut ? ` · ${mut}!` : ''}` })
      const t = (r.keadaan?.batang ?? lama.batang).length
      const lewat = lama.biji === null ? [] : terlewati(p.papan.pohon[lama.biji] ?? [], p.userId, lama.batang.length, t)
      if (lewat.length) setKabar(`Kamu melewati ${lewat.join(', ')} di papan pohon ${BIJI[lama.biji!].nama}!`)
    }
    return { umpan: r.umpan }
  }

  function jual() {
    aksi(jualPohon, (r, lama) => {
      if (r.terjual === undefined || !r.keadaan) return
      efekBaru({ jenis: 'jual', teks: `+${formatKoin(r.terjual)} koin` })
      const lewat = terlewati(p.papan.koin, p.userId, lama.koinTotal, r.keadaan.koinTotal)
      setKabar(
        lewat.length
          ? `Terjual ${formatKoin(r.terjual)} koin. Kamu melewati ${lewat.join(', ')} di papan koin!`
          : `Terjual ${formatKoin(r.terjual)} koin.`,
      )
      router.refresh()
    })
  }

  const kaliBerikut = KALI[k.kali + 1]
  const untungBerikut = UNTUNG[k.untung + 1]

  return (
    <div className="kebun">
      <dl className="kebun-angka kartu">
        <div>
          <dt>Koin</dt>
          <dd className="mono">{formatKoin(k.koin)}</dd>
        </div>
        <div>
          <dt>Total panen</dt>
          <dd className="mono">{formatKoin(k.koinTotal)}</dd>
        </div>
        <div>
          <dt>Pengali koin</dt>
          <dd className="mono">×{KALI[k.kali].kali}</dd>
        </div>
        <div>
          <dt>Peluang mutasi</dt>
          <dd className="mono">{persen(UNTUNG[k.untung].peluang)}</dd>
        </div>
      </dl>

      <div className="kebun-isi">
        <section className="kartu kebun-panggung" aria-labelledby="judul-pot">
          <div className={`kebun-langit${efek?.jenis === 'petir' ? ' tersambar' : ''}`} key={efek?.jenis === 'petir' ? efek.n : 'langit'}>
            {efek?.jenis === 'petir' && (
              <div className="kilat" aria-hidden="true">
                <Sprite n="badai" skala={4} />
                <Sprite n="petir" skala={6} className="baut" />
              </div>
            )}
            <Sprite n="awan" skala={4} className="awan-hias" style={{ top: 28, left: '8%' }} />
            <Sprite n="awan" skala={3} className="awan-hias" style={{ top: 76, right: '10%' }} />
            <div className="pohon-wadah">
              {biji && (
                <div
                  className={`pohon biji-${k.biji}`}
                  style={{ ['--batang' as string]: Math.min(12, Math.max(1, Math.floor(230 / Math.max(tinggi, 1)))) + 'px' }}
                >
                  {[...k.batang].map((c, i) => (
                    <i
                      key={i}
                      className={`btg${c !== '.' ? ` m-${c}` : ''}${efek?.jenis === 'tumbuh' && i >= tinggi - (hasilSoal?.baru.length ?? 0) ? ' baru' : ''}`}
                    />
                  ))}
                  <Sprite n="daun" skala={tinggi ? 6 : 3} className="mahkota-pohon" />
                </div>
              )}
            </div>
            <Sprite n="pot" skala={6} className="pot" />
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
            <div>
              <h2 id="judul-pot">{biji ? `Pohon ${biji.nama}` : 'Pot kosong'}</h2>
              <p className="redup kecil">
                {biji
                  ? `Tinggi ${tinggi} batang · rekormu ${rekorSaya} · dijual ${formatKoin(k.harga)} koin`
                  : 'Beli biji di toko. Biji Kacang gratis untuk memulai.'}
              </p>
            </div>
            {biji && (
              <div className="deret-tombol">
                <button type="button" className="btn btn-primer" onClick={siram} disabled={proses || !!soal}>
                  Siram
                </button>
                <button type="button" className="btn btn-sekunder" onClick={jual} disabled={proses || !!soal}>
                  {tinggi ? `Jual ${formatKoin(k.harga)} koin` : 'Cabut'}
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
            lanjut={() => setSoal(null)}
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
              <ul className="daftar-biji">
                {BIJI.map((b, i) => {
                  const kurang = b.harga - k.koin
                  return (
                    <li key={b.nama} className={k.biji === i ? 'ditanam' : undefined}>
                      <Sprite n="daun" skala={2} className={`ikon-biji biji-${i}`} />
                      <span className="nama-biji">
                        <b>{b.nama}</b>
                        <span className="kecil redup">
                          +{b.tumbuh} batang tiap siram · {b.nilai} koin/batang
                          {k.rekor[i] ? ` · rekormu ${k.rekor[i][0]}` : ''}
                        </span>
                      </span>
                      <button
                        type="button"
                        className="btn btn-sekunder"
                        onClick={() => aksi(() => tanamBiji(i))}
                        disabled={proses || k.biji !== null || kurang > 0}
                        title={k.biji !== null ? 'Jual tanamanmu dulu' : kurang > 0 ? `Kurang ${formatKoin(kurang)} koin` : undefined}
                      >
                        {b.harga ? `${formatKoin(b.harga)} koin` : 'Gratis'}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
            <section className="kartu kartu-isi" aria-labelledby="judul-tingkat">
              <h2 id="judul-tingkat">Peningkatan</h2>
              <ul className="daftar-biji">
                <li>
                  <span className="nama-biji">
                    <b>Keberuntungan · tingkat {k.untung}</b>
                    <span className="kecil redup">
                      {untungBerikut
                        ? `Peluang mutasi tiap batang ${persen(UNTUNG[k.untung].peluang)} → ${persen(untungBerikut.peluang)}`
                        : 'Tingkat tertinggi'}
                    </span>
                  </span>
                  {untungBerikut && (
                    <button
                      type="button"
                      className="btn btn-sekunder"
                      onClick={() => aksi(() => naikkanKebun('untung'))}
                      disabled={proses || k.koin < untungBerikut.harga}
                    >
                      {formatKoin(untungBerikut.harga)} koin
                    </button>
                  )}
                </li>
                <li>
                  <span className="nama-biji">
                    <b>Pengali koin · ×{KALI[k.kali].kali}</b>
                    <span className="kecil redup">{kaliBerikut ? `Semua hasil panen ×${kaliBerikut.kali}` : 'Tingkat tertinggi'}</span>
                  </span>
                  {kaliBerikut && (
                    <button
                      type="button"
                      className="btn btn-sekunder"
                      onClick={() => aksi(() => naikkanKebun('kali'))}
                      disabled={proses || k.koin < kaliBerikut.harga}
                    >
                      {formatKoin(kaliBerikut.harga)} koin
                    </button>
                  )}
                </li>
              </ul>
              <p className="kecil redup">
                Mutasi melipatgandakan nilai batangnya:{' '}
                {Object.values(MUTASI)
                  .map((m) => `${m.nama} ×${m.kali}`)
                  .join(', ')}
                . Harga jual naik 10% untuk tiap batang, jadi pohon tinggi jauh lebih mahal.
                {biji && tinggi > 0 && ` Pohonmu sekarang: ${formatKoin(hargaJual(k.biji!, k.batang, k.kali))} koin.`}
              </p>
            </section>
          </aside>
        )}
      </div>
    </div>
  )
}
