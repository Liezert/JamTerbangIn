import { jalur } from '@/lib/sprite'
import { PETA_STIK, petaTombol } from '@/lib/sprite-stik'

function Piksel({ peta, skala, className }: { peta: string[]; skala: number; className?: string }) {
  const [lebar, tinggi] = [peta[0].length, peta.length]
  return (
    <svg
      viewBox={`0 0 ${lebar} ${tinggi}`}
      width={lebar * skala}
      height={tinggi * skala}
      className={className}
      aria-hidden="true"
      shapeRendering="crispEdges"
    >
      {jalur(peta).map((j) => (
        <path key={j.huruf} d={j.d} fill="currentColor" />
      ))}
    </svg>
  )
}

/** Ikon piksel tombol stik (✕ ○ □ △ L1, atau A B X Y LB). */
export const LencanaStik = ({ label, skala = 2 }: { label: string; skala?: number }) => (
  <Piksel peta={petaTombol(label)} skala={skala} className="sprite" />
)

/** Deret ikon kecil untuk baris petunjuk, dengan nama tombol untuk pembaca layar. */
export const DeretStik = ({ label, nama }: { label: string[]; nama: string[] }) => (
  <span className="deret-stik">
    {label.map((l) => (
      <LencanaStik key={l} label={l} skala={1} />
    ))}
    <span className="sr-only">{nama.join(', ')}</span>
  </span>
)

/** Ikon piksel stik untuk petunjuk. */
export const IkonStik = () => <Piksel peta={PETA_STIK} skala={2} className="sprite" />
