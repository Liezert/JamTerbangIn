'use client'
import { useEffect } from 'react'
import { kartuBerikut, type Arah } from '@/lib/arah'
import { bunyi } from '@/lib/audio'
import { TOMBOL } from '@/lib/stik'
import { useStik } from './useStik'

const TOMBOL_ARAH: Record<string, Arah> = { w: 'atas', a: 'kiri', s: 'bawah', d: 'kanan' }
const STIK_ARAH: Record<number, Arah> = {
  [TOMBOL.dpadAtas]: 'atas',
  [TOMBOL.dpadBawah]: 'bawah',
  [TOMBOL.dpadKiri]: 'kiri',
  [TOMBOL.dpadKanan]: 'kanan',
}

/** Kartu terluar di area konten yang sedang tampil. */
const semuaKartu = () =>
  [...document.querySelectorAll<HTMLElement>('.konten .kartu')].filter((el) => !el.parentElement?.closest('.kartu') && el.getClientRects().length)
const kotak = (el: HTMLElement) => {
  const r = el.getBoundingClientRect()
  return { x: r.left, y: r.top, w: r.width, h: r.height }
}
/** Tombol utama kartu, yang dibuka dengan Enter: dicari menurut urutan prioritas, bukan urutan di halaman. */
const UTAMA = ['.btn-primer', 'a.btn', 'button.btn:not(:disabled)', 'a[href]']
const aksiKartu = (el: HTMLElement) => (el.matches('a[href]') ? el : UTAMA.map((q) => el.querySelector<HTMLElement>(q)).find(Boolean))

// Satu Beranda terbuka pada satu waktu, jadi kartu terpilih cukup disimpan di modul.
let terpilih: HTMLElement | null = null

function lepas() {
  terpilih?.classList.remove('kartu-pilih')
  terpilih = null
}
function tandai(el: HTMLElement) {
  lepas()
  terpilih = el
  el.classList.add('kartu-pilih')
  el.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  ;(aksiKartu(el) ?? el).focus({ preventScroll: true })
  bunyi('klik')
}
function gerak(arah: Arah) {
  const daftar = semuaKartu()
  const kini = terpilih ? daftar.indexOf(terpilih) : -1
  if (kini < 0) {
    const tampak = daftar.find((el) => el.getBoundingClientRect().bottom > 80)
    if (tampak) tandai(tampak)
    return
  }
  const i = kartuBerikut(daftar.map(kotak), kini, arah)
  if (i >= 0) tandai(daftar[i])
}

/**
 * Di desktop, W A S D (atau D-pad stik) memilih kartu Beranda; Enter (atau tombol bawah stik) membukanya.
 * Fokus ikut pindah ke tombol utama kartu, jadi pembaca layar dan Enter bekerja seperti biasa.
 */
export function NavigasiKartu() {
  useEffect(() => {
    const mq = matchMedia('(hover: hover) and (pointer: fine) and (min-width: 861px)')
    function tekan(e: KeyboardEvent) {
      if (!mq.matches || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return
      if ((e.target as HTMLElement).closest('input, textarea, select, [contenteditable]') || document.querySelector('dialog[open]')) return
      const arah = TOMBOL_ARAH[e.key.toLowerCase()]
      if (arah) {
        e.preventDefault()
        gerak(arah)
      } else if (e.key === 'Escape') lepas()
    }
    function tunjuk(e: PointerEvent) {
      if (terpilih && !terpilih.contains(e.target as Node)) lepas()
    }
    window.addEventListener('keydown', tekan)
    window.addEventListener('pointerdown', tunjuk)
    return () => {
      window.removeEventListener('keydown', tekan)
      window.removeEventListener('pointerdown', tunjuk)
      lepas()
    }
  }, [])

  useStik((t) => {
    if (STIK_ARAH[t]) gerak(STIK_ARAH[t])
    else if (t === TOMBOL.bawah && terpilih) aksiKartu(terpilih)?.click()
  })

  return (
    <p className="petunjuk-wasd kecil redup">
      <kbd>W</kbd>
      <kbd>A</kbd>
      <kbd>S</kbd>
      <kbd>D</kbd> pilih kartu · <kbd>Enter</kbd> buka · <kbd>Esc</kbd> batal
    </p>
  )
}
