'use client'
import { Ikon } from './Ikon'

/** Simpan pilihan di cookie agar server langsung merender tema yang benar (tanpa kedip) pada kunjungan berikutnya. */
function gantiTema() {
  const html = document.documentElement
  const tema = html.getAttribute('data-tema')
  const gelap = tema ? tema === 'gelap' : matchMedia('(prefers-color-scheme: dark)').matches
  const baru = gelap ? 'terang' : 'gelap'
  html.setAttribute('data-tema', baru)
  document.cookie = `jt_tema=${baru}; path=/; max-age=31536000; samesite=lax`
}

/** Label yang tampil dipilih CSS (.saat-terang/.saat-gelap), jadi server dan browser selalu merender hal yang sama. */
export function TombolTema({ penuh, className }: { penuh?: boolean; className?: string }) {
  const label = (teks: string) => (penuh ? teks : <span className="sr-only">{teks}</span>)
  return (
    <button type="button" className={className ?? (penuh ? 'btn btn-sekunder btn-penuh' : 'btn btn-ikon')} onClick={gantiTema}>
      <span className="saat-terang label-tema">
        <Ikon n="bulan" /> {label('Mode gelap')}
      </span>
      <span className="saat-gelap label-tema">
        <Ikon n="matahari" /> {label('Mode terang')}
      </span>
    </button>
  )
}
