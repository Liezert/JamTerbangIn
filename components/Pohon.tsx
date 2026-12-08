import { MUTASI, type HurufMutasi } from '@/lib/kebun'
import { gambarPohon, UKURAN, WARNA_POHON } from '@/lib/pohon'
import { jalur } from '@/lib/sprite'

/**
 * Pohon Kebun. Batang bermutasi tampil sebagai buah. `baru`: indeks batang pertama yang baru tumbuh, buahnya muncul
 * beranimasi. `ikon`: dipotong pas isi, untuk toko dan kartu.
 */
export function PohonPiksel(p: { biji: number; batang: string; tinggi?: number; baru?: number; ikon?: boolean; className?: string }) {
  const g = gambarPohon(p.biji, p.batang, p.tinggi)
  const w = WARNA_POHON[p.biji]
  const [x0, y0, x1, y1] = g.kotak
  const kotak = p.ikon ? `${x0 - 1} ${y0 - 1} ${x1 - x0 + 3} ${y1 - y0 + 3}` : `0 0 ${UKURAN} ${UKURAN}`
  return (
    <svg viewBox={kotak} className={`pohon-piksel${p.className ? ` ${p.className}` : ''}`} shapeRendering="crispEdges" aria-hidden="true">
      {jalur(g.peta).map((j) => (
        <path key={j.huruf} d={j.d} fill={w[j.huruf]} className={j.huruf === 'p' || j.huruf === 'x' ? `hias-${j.huruf}` : undefined} />
      ))}
      {g.buah.map((b) => (
        <g key={b.i} className={`buah m-${b.h}${p.baru !== undefined && b.i >= p.baru ? ' baru' : ''}`}>
          <Buah x={b.x} y={b.y} h={b.h} />
        </g>
      ))}
    </svg>
  )
}

/** Buah bulat 2x2 piksel bertepi gelap (tanpa sudut), dengan kilap di kiri atas. */
function Buah({ x, y, h }: { x: number; y: number; h: HurufMutasi }) {
  return (
    <>
      <path d={`M${x} ${y - 1}h2v1h1v2h-1v1h-2v-1h-1v-2h1z`} fill="#191a3a" />
      <rect x={x} y={y} width={2} height={2} fill={MUTASI[h].warna} className="isi" />
      <rect x={x} y={y} width={1} height={1} fill="#ffffff" opacity={0.8} />
    </>
  )
}

/** Contoh satu mutasi, bentuknya sama dengan buah di pohon. */
export function ButirMutasi({ h }: { h: HurufMutasi }) {
  return (
    <svg viewBox="0 0 6 6" className={`butir buah m-${h}`} shapeRendering="crispEdges" aria-hidden="true">
      <path d="M1 0h4v1h1v4h-1v1h-4v-1h-1v-4h1z" fill="#191a3a" />
      <path d="M1 1h4v4h-4z" fill={MUTASI[h].warna} className="isi" />
      <path d="M1 1h2v1h-1v1h-1z" fill="#ffffff" opacity={0.8} />
    </svg>
  )
}
