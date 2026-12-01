'use client'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { SPRITE, svgSprite } from '@/lib/sprite'
import { Sprite } from './Piksel'

// Posisi tetap (bukan acak) supaya hasil render server dan browser sama.
const AWAN = [
  { atas: '10%', durasi: '70s', tunda: '-20s', x: '15%', skala: 4 },
  { atas: '34%', durasi: '95s', tunda: '-70s', x: '55%', skala: 3 },
  { atas: '4%', durasi: '120s', tunda: '-95s', x: '80%', skala: 2 },
]
const BINTANG = [
  ['6%', '18%'],
  ['18%', '42%'],
  ['31%', '12%'],
  ['44%', '30%'],
  ['58%', '8%'],
  ['66%', '40%'],
  ['79%', '22%'],
  ['92%', '46%'],
]
const TANAH = `url("data:image/svg+xml,${encodeURIComponent(svgSprite(SPRITE.bukit[0]))}")`
const KALAH = ['Awan badai kalah! Soal sulit juga bisa dikalahkan.', 'Satu badai lagi lewat. Mantap!', 'Badai bubar. Langit cerah lagi.']

/**
 * Adegan langit piksel: Pipit (maskot) yang bisa disapa, awan yang melintas, burung di siang hari, bulan, bintang,
 * dan kelelawar di malam hari (mengikuti tema), serta awan badai yang bisa diklik sampai kalah.
 */
export function Langit({ ucapan, besar }: { ucapan: string[]; besar?: boolean }) {
  const [ke, setKe] = useState(0)
  const [sela, setSela] = useState<string | null>(null)
  const [lompat, setLompat] = useState(0)
  const [kabur, setKabur] = useState(false)
  const [badai, setBadai] = useState({ ada: true, kalah: 0 })
  const waktu = useRef<number[]>([])
  useEffect(() => () => waktu.current.forEach(clearTimeout), [])
  const nanti = (f: () => void, ms: number) => waktu.current.push(window.setTimeout(f, ms))

  function sapa() {
    setSela(null)
    setKe((x) => (x + 1) % ucapan.length)
    setLompat((x) => x + 1)
  }

  function usir() {
    if (kabur) return
    setKabur(true)
    nanti(() => setKabur(false), 3500)
  }

  function kalahkan() {
    if (!badai.ada) return
    const kalah = badai.kalah + 1
    setBadai({ ada: false, kalah })
    setSela(`${KALAH[(kalah - 1) % KALAH.length]} (${kalah})`)
    setLompat((x) => x + 1)
    nanti(() => setBadai((b) => ({ ...b, ada: true })), 6000)
  }

  return (
    <div className={`langit${besar ? ' langit-besar' : ''}`}>
      <div className="langit-latar" aria-hidden="true">
        <Sprite n="matahari" skala={4} className="saat-terang benda-langit" />
        <Sprite n="bulan" skala={4} className="saat-gelap benda-langit" />
        {BINTANG.map(([kiri, atas], i) => (
          <Sprite key={i} n="bintang" skala={2} className="saat-gelap bintang" style={{ left: kiri, top: atas, animationDelay: `${i * -0.3}s` }} />
        ))}
        {AWAN.map((a, i) => (
          <span
            key={i}
            className="lintasan"
            style={{ top: a.atas, animationDuration: a.durasi, animationDelay: a.tunda, '--x': a.x } as CSSProperties}
          >
            <Sprite n="awan" skala={a.skala} className="awan" />
          </span>
        ))}
        <span className="lintasan lintasan-pesawat" style={{ '--x': '40%' } as CSSProperties}>
          <Sprite n="pesawat" skala={3} />
        </span>
        <span className={`lintasan lintasan-kawanan${kabur ? ' kabur' : ''}`} style={{ '--x': '62%' } as CSSProperties} onClick={usir}>
          <span className="kawanan saat-terang">
            <Sprite n="burung" skala={3} />
            <Sprite n="burung" skala={2} />
            <Sprite n="burung" skala={3} />
          </span>
          <span className="kawanan saat-gelap">
            <Sprite n="kelelawar" skala={3} />
            <Sprite n="kelelawar" skala={2} />
          </span>
        </span>
        {badai.ada ? (
          <span key={`badai-${badai.kalah}`} className="badai" onClick={kalahkan}>
            <Sprite n="badai" skala={4} />
          </span>
        ) : (
          <span key={`poof-${badai.kalah}`} className="poof">
            {[0, 1, 2, 3].map((i) => (
              <Sprite key={i} n="bintang" skala={3} className={`serpih serpih-${i}`} />
            ))}
            <b>+1</b>
          </span>
        )}
        <span className="tanah" style={{ backgroundImage: TANAH }} />
      </div>
      <button type="button" className="pipit" onClick={sapa} aria-label="Pipit, maskot JamTerbangIn. Tekan untuk mendengar sapaannya.">
        <span key={lompat} className={lompat ? 'pipit-isi lompat' : 'pipit-isi'}>
          <Sprite n="pipit" skala={besar ? 5 : 4} />
        </span>
      </button>
      <p className="gelembung" aria-live="polite">
        {sela ?? ucapan[ke]}
      </p>
    </div>
  )
}

/** Kucing yang tidur di atas kartu akun; bangun dan mengeong sebentar saat ditekan. */
export function Kucing() {
  const [bangun, setBangun] = useState(false)
  const waktu = useRef(0)
  useEffect(() => () => clearTimeout(waktu.current), [])
  return (
    <span className="kucing">
      <button
        type="button"
        aria-label="Kucing yang sedang tidur. Tekan untuk membangunkannya."
        onClick={() => {
          setBangun(true)
          clearTimeout(waktu.current)
          waktu.current = window.setTimeout(() => setBangun(false), 2500)
        }}
      >
        <Sprite n="kucing" skala={4} bingkai={bangun ? 1 : 0} />
      </button>
      <span className="gelembung-kucing" aria-live="polite">
        {bangun ? 'Meong!' : ''}
      </span>
    </span>
  )
}
