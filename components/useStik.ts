'use client'
import { useEffect, useRef, useState } from 'react'
import { baruDitekan, jenisStik, type JenisStik } from '@/lib/stik'

/**
 * Membaca stik PlayStation, Xbox, atau stik lain lewat Gamepad API dan memanggil onTombol untuk setiap tombol yang baru
 * ditekan. Browser baru mengenali stik setelah salah satu tombolnya ditekan; tekanan pertama itu hanya menghubungkan,
 * tidak dihitung sebagai jawaban. Pembacaan berjalan per bingkai hanya selama ada stik terhubung.
 * Mengembalikan jenis stik yang terakhir dipakai, atau null jika tidak ada.
 */
export function useStik(onTombol: (tombol: number, stik: Gamepad) => void): JenisStik | null {
  const [jenis, setJenis] = useState<JenisStik | null>(null)
  const cb = useRef(onTombol)
  useEffect(() => {
    cb.current = onTombol
  })
  useEffect(() => {
    if (typeof navigator.getGamepads !== 'function') return
    const lalu = new Map<number, boolean[]>()
    let jenisKini: JenisStik | null = null
    let rangka = 0
    const tetapkan = (j: JenisStik | null) => {
      if (j !== jenisKini) setJenis((jenisKini = j))
    }
    function baca() {
      rangka = 0
      const stik = navigator.getGamepads().filter((g): g is Gamepad => !!g?.connected)
      if (!stik.length) return tetapkan(null)
      if (!jenisKini) tetapkan(jenisStik(stik[0].id))
      for (const g of stik) {
        const kini = g.buttons.map((b) => b.pressed)
        const sebelum = lalu.get(g.index)
        lalu.set(g.index, kini)
        if (!sebelum) continue
        for (const t of baruDitekan(sebelum, kini)) {
          tetapkan(jenisStik(g.id))
          cb.current(t, g)
        }
      }
      rangka = requestAnimationFrame(baca)
    }
    const mulai = () => {
      if (!rangka) rangka = requestAnimationFrame(baca)
    }
    mulai()
    window.addEventListener('gamepadconnected', mulai)
    window.addEventListener('gamepaddisconnected', mulai)
    return () => {
      cancelAnimationFrame(rangka)
      window.removeEventListener('gamepadconnected', mulai)
      window.removeEventListener('gamepaddisconnected', mulai)
    }
  }, [])
  return jenis
}

/** Getaran singkat sebagai tanda jawaban diterima, jika stik dan browser mendukungnya (Chrome dan Edge). */
export function getar(stik: Gamepad) {
  stik.vibrationActuator?.playEffect?.('dual-rumble', { duration: 60, strongMagnitude: 0.2, weakMagnitude: 0.5 }).catch(() => {})
}
