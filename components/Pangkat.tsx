import { pangkat, type NamaPangkat } from '@/lib/peringkat'
import { jalur } from '@/lib/sprite'

// Lambang pangkat 12x12 piksel, makin tinggi makin rumit: koin, perisai, perisai bermahkota, kristal, berlian, permata bersayap.
// # garis, w kilau, h terang, m warna utama, d bayangan. Warna per pangkat diatur di CSS (.p-bronze dan seterusnya).
export const PETA_PANGKAT: Record<NamaPangkat, string[]> = {
  Bronze: [
    '....####....',
    '..##hhmm##..',
    '.#hwhmmmmd#.',
    '.#hhmmmmmd#.',
    '#hhmmmmmmmd#',
    '#hmmmmmmmdd#',
    '#hmmmmmmmdd#',
    '#mmmmmmmddd#',
    '.#mmmmmmdd#.',
    '.#mmmmmddd#.',
    '..##mddd##..',
    '....####....',
  ],
  Silver: [
    '.##########.',
    '#hhhhmmmmmd#',
    '#hwhmmmmmmd#',
    '#hhmmmmmmdd#',
    '#hmmmmmmmdd#',
    '#hmmmmmmmdd#',
    '#mmmmmmmddd#',
    '.#mmmmmmdd#.',
    '.#mmmmmddd#.',
    '..#mmmddd#..',
    '...#mmdd#...',
    '....####....',
  ],
  Gold: [
    '#....##....#',
    '##..#hh#..##',
    '#h#.#hm#.#d#',
    '#hh#hwmm#dd#',
    '#hhhhmmmmmd#',
    '#hhmmmmmmdd#',
    '#hmmmmmmmdd#',
    '#mmmmmmmddd#',
    '.#mmmmmmdd#.',
    '..#mmmmdd#..',
    '...#mmdd#...',
    '....####....',
  ],
  Platinum: [
    '.....##.....',
    '...##hm##...',
    '.##hwhmmd##.',
    '#hhhhmmmmdd#',
    '#hhhmmmmmdd#',
    '#hhmmmmmmdd#',
    '#hmmmmmmmdd#',
    '#mmmmmmmddd#',
    '#mmmmmmdddd#',
    '.##mmmmdd##.',
    '...##md##...',
    '.....##.....',
  ],
  Diamond: [
    '............',
    '..########..',
    '.#hhwhmmmd#.',
    '#hhhhmmmmdd#',
    '#hhhmmmmmdd#',
    '############',
    '.#hmmmmmdd#.',
    '..#hmmmdd#..',
    '...#mmmd#...',
    '....#md#....',
    '.....##.....',
    '............',
  ],
  Mythical: [
    '.....##.....',
    '....#hm#....',
    '#..#hwmm#..#',
    '##.#hhmd#.##',
    '#h##hmmd##d#',
    '#hh#hmmd#dd#',
    '.#hh#md#dd#.',
    '..#h#md#d#..',
    '...##md##...',
    '....#md#....',
    '.....##.....',
    '............',
  ],
}
const NADA: Record<string, string> = { '#': 'garis', w: 'kilau', h: 't1', m: 't2', d: 't3' }
const JALUR = Object.fromEntries(Object.entries(PETA_PANGKAT).map(([nama, peta]) => [nama, jalur(peta)])) as Record<NamaPangkat, ReturnType<typeof jalur>>

/** Lambang piksel pangkat. Dekoratif: nama pangkat selalu tertulis di sebelahnya. */
export function LambangPangkat({ nama, besar }: { nama: NamaPangkat; besar?: boolean }) {
  return (
    <svg
      viewBox="0 0 12 12"
      className={`lambang p-${nama.toLowerCase()}${besar ? ' lambang-besar' : ''}`}
      aria-hidden="true"
      shapeRendering="crispEdges"
    >
      {JALUR[nama].map((j) => (
        <path key={j.huruf} className={NADA[j.huruf]} d={j.d} />
      ))}
    </svg>
  )
}

/** Bilah kemajuan bersegmen menuju pangkat berikutnya, berwarna pangkat sekarang. */
export function BilahPangkat({ jumlah }: { jumlah: number }) {
  const p = pangkat(jumlah)
  return (
    <div
      className={`bilah-xp p-${p.nama.toLowerCase()}`}
      role="progressbar"
      aria-label={p.berikut ? `Kemajuan menuju ${p.berikut.nama}` : 'Pangkat tertinggi tercapai'}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={p.kemajuan}
    >
      <i style={{ width: `${p.kemajuan}%` }} />
    </div>
  )
}
