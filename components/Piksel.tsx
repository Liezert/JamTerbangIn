import type { CSSProperties } from 'react'
import { jalur, SPRITE, WARNA, type NamaSprite } from '@/lib/sprite'

const JALUR = Object.fromEntries(Object.entries(SPRITE).map(([n, bs]) => [n, bs.map(jalur)])) as Record<NamaSprite, ReturnType<typeof jalur>[]>

/**
 * Sprite piksel dekoratif. Sprite dua bingkai bergantian otomatis lewat CSS (.beranimasi);
 * `bingkai` memilih satu bingkai saja untuk sprite yang dikendalikan (misalnya kucing yang bangun).
 */
export function Sprite({
  n,
  skala = 3,
  bingkai,
  className,
  style,
}: {
  n: NamaSprite
  skala?: number
  bingkai?: number
  className?: string
  style?: CSSProperties
}) {
  const semua = JALUR[n]
  const tampil = bingkai === undefined ? semua : [semua[bingkai]]
  const [lebar, tinggi] = [SPRITE[n][0][0].length, SPRITE[n][0].length]
  return (
    <svg
      viewBox={`0 0 ${lebar} ${tinggi}`}
      width={lebar * skala}
      height={tinggi * skala}
      className={`sprite${tampil.length > 1 ? ' beranimasi' : ''}${className ? ` ${className}` : ''}`}
      style={style}
      aria-hidden="true"
      shapeRendering="crispEdges"
    >
      {tampil.map((b, i) => (
        <g key={i} className={tampil.length > 1 ? `bingkai-${i}` : undefined}>
          {b.map((j) => (
            <path key={j.huruf} d={j.d} style={{ fill: WARNA[j.huruf] }} />
          ))}
        </g>
      ))}
    </svg>
  )
}
