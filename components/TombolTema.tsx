'use client'
import type { MouseEvent } from 'react'
import { Ikon } from './Ikon'

/**
 * Simpan pilihan di cookie agar server langsung merender tema yang benar (tanpa kedip) pada kunjungan berikutnya.
 * Tema baru menyebar sebagai lingkaran dari tombol yang ditekan (View Transitions). Browser tanpa dukungan
 * memudarkan warnanya; dengan pengaturan gerak dikurangi, tema langsung berganti.
 */
function gantiTema(e: MouseEvent<HTMLButtonElement>) {
  const html = document.documentElement
  const tema = html.getAttribute('data-tema')
  const gelap = tema ? tema === 'gelap' : matchMedia('(prefers-color-scheme: dark)').matches
  const baru = gelap ? 'terang' : 'gelap'
  const terapkan = () => {
    html.setAttribute('data-tema', baru)
    document.cookie = `jt_tema=${baru}; path=/; max-age=31536000; samesite=lax`
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return terapkan()
  if (!document.startViewTransition) {
    html.classList.add('tema-pudar')
    terapkan()
    setTimeout(() => html.classList.remove('tema-pudar'), 600)
    return
  }
  // Titik asal lingkaran: tengah tombol (juga saat ditekan lewat papan ketik).
  const r = e.currentTarget.getBoundingClientRect()
  const x = r.left + r.width / 2
  const y = r.top + r.height / 2
  html.style.setProperty('--tema-x', `${x}px`)
  html.style.setProperty('--tema-y', `${y}px`)
  html.style.setProperty('--tema-r', `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))}px`)
  document.startViewTransition(terapkan)
}

/** Label yang tampil dipilih CSS (.saat-terang/.saat-gelap), jadi server dan browser selalu merender hal yang sama. */
export function TombolTema({ penuh, className }: { penuh?: boolean; className?: string }) {
  const label = (teks: string) => (penuh ? teks : <span className="sr-only">{teks}</span>)
  return (
    <button type="button" className={`${className ?? (penuh ? 'btn btn-sekunder btn-penuh' : 'btn btn-ikon')} tombol-tema`} onClick={gantiTema}>
      <span className="saat-terang label-tema">
        <Ikon n="bulan" /> {label('Mode gelap')}
      </span>
      <span className="saat-gelap label-tema">
        <Ikon n="matahari" /> {label('Mode terang')}
      </span>
    </button>
  )
}
