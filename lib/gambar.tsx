import 'server-only'
import type { CSSProperties, ReactNode } from 'react'
import { PETA_PANGKAT } from '@/components/Pangkat'
import { durasi, tanggal } from './format'
import type { NamaPangkat } from './peringkat'
import type { Sertifikat } from './sertifikat'
import { SPRITE, svgSprite, WARNA } from './sprite'
import { julukan, type DataWrapped } from './wrapped'

// Gambar PNG (ImageResponse) untuk e-sertifikat dan kartu Wrapped. Gaya piksel yang sama dengan aplikasi: huruf Pixelify
// Sans dan Jersey 10, sprite dari lib/sprite, warna pangkat dari globals.css.

export const WARNA_PANGKAT: Record<NamaPangkat, [string, string, string]> = {
  Bronze: ['#f2b582', '#c7763a', '#86441b'],
  Silver: ['#f4f6fa', '#b6bfcd', '#6f7a8c'],
  Gold: ['#ffeb8f', '#f4bb22', '#ac7100'],
  Platinum: ['#d2fbf4', '#52cfbf', '#1f8377'],
  Diamond: ['#d6ebff', '#5aa4ff', '#2752c6'],
  Mythical: ['#ffd3f7', '#d05af0', '#7420b3'],
}

export const PALET = { langit: '#14152e', panel: '#1f2147', garis: '#3a3d78', teks: '#f3f4ff', redup: '#a9addb', aksen: '#7c80ff', oranye: '#ff8c42' }

const HURUF = [
  { name: 'Piksel', family: 'Pixelify+Sans:wght@700', weight: 700 },
  { name: 'Angka', family: 'Jersey+10', weight: 400 },
  { name: 'Teks', family: 'Plus+Jakarta+Sans:wght@600', weight: 600 },
] as const
let hurufTersimpan: Promise<{ name: string; data: ArrayBuffer; weight: 400 | 600 | 700; style: 'normal' }[]> | null = null

/**
 * Huruf TTF dari Google Fonts (subset latin), disimpan di memori server setelah unduhan pertama. Jika gagal, gambar tetap
 * dibuat dengan huruf bawaan ImageResponse, dan percobaan berikutnya mengunduh ulang.
 */
export function muatHuruf() {
  hurufTersimpan ??= Promise.all(
    HURUF.map(async (h) => {
      const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${h.family}`)).text()
      const latin = css.split('/* latin */')[1] ?? css
      const url = latin.match(/src: url\((.+?)\) format\('truetype'\)/)?.[1]
      if (!url) throw new Error(`Huruf ${h.name} tidak ditemukan`)
      return { name: h.name, data: await (await fetch(url)).arrayBuffer(), weight: h.weight, style: 'normal' as const }
    }),
  ).catch(() => {
    hurufTersimpan = null
    return []
  })
  return hurufTersimpan
}

const dataUri = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`

/** Sprite piksel sebagai <img>, ukuran per piksel `skala`. */
export function Piksel({
  peta,
  warna = WARNA,
  skala,
  style,
}: {
  peta: string[]
  warna?: Record<string, string>
  skala: number
  style?: CSSProperties
}) {
  // eslint-disable-next-line @next/next/no-img-element -- ImageResponse merender <img>, bukan next/image
  return <img src={dataUri(svgSprite(peta, warna))} width={peta[0].length * skala} height={peta.length * skala} style={style} alt="" />
}

export function LambangGambar({ nama, skala }: { nama: NamaPangkat; skala: number }) {
  const [t1, t2, t3] = WARNA_PANGKAT[nama]
  return <Piksel peta={PETA_PANGKAT[nama]} warna={{ '#': '#0d0e24', w: '#ffffff', h: t1, m: t2, d: t3 }} skala={skala} />
}

const BINTANG = SPRITE.bintang[0]

/** Bingkai piksel: garis tebal dengan sudut bertangga dan bintang di langit. */
export function Bingkai({ warna, children, lebar, tinggi }: { warna: string; children: ReactNode; lebar: number; tinggi: number }) {
  const sudut: CSSProperties = { position: 'absolute', width: 24, height: 24, background: PALET.langit }
  const bintang = [
    [0.08, 0.2],
    [0.93, 0.15],
    [0.86, 0.82],
    [0.05, 0.78],
    [0.5, 0.06],
  ]
  return (
    <div style={{ width: lebar, height: tinggi, display: 'flex', background: PALET.langit, padding: 24, position: 'relative', fontFamily: 'Teks' }}>
      <div style={{ flex: 1, display: 'flex', border: `12px solid ${warna}`, position: 'relative', background: PALET.panel }}>
        {/* Bintang di dalam panel, di belakang isi: di luar panel tertutup bingkai. */}
        {bintang.map(([x, y], i) => (
          <Piksel key={i} peta={BINTANG} skala={6} style={{ position: 'absolute', left: x * (lebar - 72), top: y * (tinggi - 72), opacity: 0.45 }} />
        ))}
        <div style={{ ...sudut, left: -12, top: -12 }} />
        <div style={{ ...sudut, right: -12, top: -12 }} />
        <div style={{ ...sudut, left: -12, bottom: -12 }} />
        <div style={{ ...sudut, right: -12, bottom: -12 }} />
        {children}
      </div>
    </div>
  )
}

// ImageResponse menaruh dua potong teks bersebelahan dengan celah selebar spasi (teks sebaris tidak didukung), jadi
// potongan "In" digeser kembali supaya menyatu seperti wordmark di aplikasi.
export const Wordmark = ({ ukuran }: { ukuran: number }) => (
  <div style={{ display: 'flex', fontFamily: 'Piksel', fontSize: ukuran, color: PALET.teks }}>
    <span>JamTerbang</span>
    <span style={{ color: PALET.aksen, marginLeft: -Math.round(ukuran * 0.3) }}>In</span>
  </div>
)

/** Ukuran huruf yang membuat teks muat di `lebar` piksel (lebar huruf piksel sekitar 0,62 em), dibatasi `maks`. */
export const ukuranMuat = (teks: string, lebar: number, maks: number) => Math.min(maks, Math.floor(lebar / (teks.length * 0.62)))

/** E-sertifikat 1200 x 630: lambang pangkat atau nilai di kiri, penerima dan pencapaian di kanan. */
export function GambarSertifikat({ s, kode }: { s: Sertifikat; kode: string }) {
  const warna = s.j === 'pangkat' ? WARNA_PANGKAT[s.p][1] : PALET.oranye
  return (
    <Bingkai warna={warna} lebar={1200} tinggi={630}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: '36px 48px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Wordmark ukuran={34} />
          <div
            style={{
              display: 'flex',
              fontFamily: 'Piksel',
              fontSize: 22,
              color: PALET.langit,
              background: warna,
              padding: '6px 16px',
              letterSpacing: 2,
            }}
          >
            E-SERTIFIKAT
          </div>
        </div>
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 48 }}>
          <div
            style={{
              width: 300,
              height: 300,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              background: PALET.langit,
              border: `6px solid ${PALET.garis}`,
              boxShadow: `10px 10px 0 #0d0e24`,
            }}
          >
            {/* Tanpa fragmen: ImageResponse tidak menerapkan susunan kolom pada anak fragmen. */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              {s.j === 'pangkat' ? <LambangGambar nama={s.p} skala={16} /> : null}
              {s.j === 'pangkat' ? (
                <div style={{ display: 'flex', fontFamily: 'Piksel', fontSize: 30, color: warna, marginTop: 14 }}>{s.p.toUpperCase()}</div>
              ) : null}
              {s.j === 'nilai' ? (
                <div style={{ display: 'flex', fontFamily: 'Angka', fontSize: 200, lineHeight: 0.9, color: warna }}>{s.v}</div>
              ) : null}
              {s.j === 'nilai' ? (
                <div style={{ display: 'flex', fontFamily: 'Piksel', fontSize: 26, color: PALET.redup, marginTop: 10 }}>DARI 100</div>
              ) : null}
            </div>
          </div>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', fontSize: 24, color: PALET.redup }}>Diberikan kepada</div>
            <div style={{ display: 'flex', fontFamily: 'Piksel', fontSize: ukuranMuat(s.u, 660, 68), color: PALET.teks, lineHeight: 1.05 }}>
              {s.u}
            </div>
            <div style={{ display: 'flex', fontSize: 28, color: PALET.teks, marginTop: 8 }}>
              {s.j === 'pangkat' ? `telah meraih pangkat ${s.p}` : 'telah meraih nilai terbaik di try out'}
            </div>
            {(() => {
              const sorot = s.j === 'pangkat' ? `${s.n} try out${s.r ? ` · peringkat #${s.r} dari ${s.dari}` : ''}` : s.b
              return (
                <div
                  style={{
                    display: 'flex',
                    fontFamily: 'Piksel',
                    fontSize: Math.max(26, ukuranMuat(sorot, 1320, 34)),
                    color: warna,
                    lineHeight: 1.15,
                  }}
                >
                  {sorot}
                </div>
              )
            })()}
            <div style={{ display: 'flex', fontSize: 22, color: PALET.redup }}>
              {s.j === 'pangkat' ? `Diterbitkan ${tanggal(s.t)}` : `${s.m && s.m !== s.b ? `${s.m} · ` : ''}percobaan ke-${s.k} · ${tanggal(s.t)}`}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, borderTop: `4px dashed ${PALET.garis}`, paddingTop: 18 }}>
          <Piksel peta={SPRITE.pipit[0]} skala={4} />
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
            <div style={{ display: 'flex', fontFamily: 'Piksel', fontSize: 22, color: PALET.teks }}>Terverifikasi JamTerbangIn</div>
            <div style={{ display: 'flex', fontSize: 18, color: PALET.redup }}>Periksa keaslian lewat tautan sertifikat ini</div>
          </div>
          <div style={{ display: 'flex', fontFamily: 'Angka', fontSize: 30, color: PALET.redup, letterSpacing: 2 }}>#{kode}</div>
        </div>
      </div>
    </Bingkai>
  )
}

/** Kartu ringkasan Wrapped 1080 x 1920 (story Instagram/WhatsApp). */
export function GambarWrapped({ d }: { d: DataWrapped }) {
  const [t1] = WARNA_PANGKAT[d.pangkat]
  const kotak = (isi: ReactNode, label: string, lebar = false, warna = PALET.teks) => (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
        width: lebar ? 856 : 412,
        padding: '26px 30px',
        background: PALET.langit,
        border: `6px solid ${PALET.garis}`,
        boxShadow: '8px 8px 0 #0d0e24',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 18,
          fontFamily: lebar ? 'Piksel' : 'Angka',
          fontSize: lebar ? ukuranMuat(String(isi), 1100, 52) : 96,
          lineHeight: 1,
          color: warna,
        }}
      >
        {isi}
      </div>
      <div style={{ display: 'flex', fontSize: 28, color: PALET.redup }}>{label}</div>
    </div>
  )
  return (
    <Bingkai warna={PALET.aksen} lebar={1080} tinggi={1920}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '64px 48px 48px', gap: 30 }}>
        <Wordmark ukuran={44} />
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{ display: 'flex', fontFamily: 'Piksel', fontSize: 118, color: PALET.teks, lineHeight: 1 }}>Wrapped</div>
          <div style={{ display: 'flex', fontFamily: 'Angka', fontSize: 190, color: PALET.aksen, lineHeight: 0.95 }}>{d.tahun}</div>
        </div>
        <Piksel peta={SPRITE.pipit[0]} skala={14} />
        <div style={{ display: 'flex', fontFamily: 'Piksel', fontSize: ukuranMuat(d.username, 900, 64), color: PALET.teks }}>{d.username}</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 32, width: 856, justifyContent: 'space-between' }}>
          {kotak(d.jumlah, 'try out')}
          {kotak(durasi(d.menit), 'jam terbang')}
          {kotak(d.terbaik?.nilai ?? '-', 'nilai terbaik', false, PALET.oranye)}
          {kotak(d.rekor, 'hari beruntun')}
          {kotak(d.ujian[0].judul, 'rute favorit', true)}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 28,
              width: 856,
              padding: '26px 30px',
              background: PALET.langit,
              border: `6px solid ${PALET.garis}`,
              boxShadow: '8px 8px 0 #0d0e24',
            }}
          >
            <LambangGambar nama={d.pangkat} skala={9} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', fontFamily: 'Piksel', fontSize: 52, color: t1 }}>{d.pangkat}</div>
              <div style={{ display: 'flex', fontSize: 28, color: PALET.redup }}>
                {julukan(d.jamFavorit).nama}
                {d.peringkat ? ` · peringkat #${d.peringkat.r} dari ${d.peringkat.dari}` : ''}
              </div>
            </div>
          </div>
        </div>
        {/* Pengisi ruang, bukan marginTop: 'auto': margin auto membuat ImageResponse menghasilkan gambar kosong tanpa galat. */}
        <div style={{ display: 'flex', flex: 1 }} />
        <div style={{ display: 'flex', fontSize: 28, color: PALET.redup }}>Latihan soal, tambah jam terbang · JamTerbangIn</div>
      </div>
    </Bingkai>
  )
}
