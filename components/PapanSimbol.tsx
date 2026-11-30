'use client'
import { useRef, type ReactNode } from 'react'

// [yang disisipkan, nama untuk pembaca layar, label tombol jika berbeda]
const SIMBOL: [string, string, string?][] = [
  ['²', 'pangkat dua', 'x²'],
  ['³', 'pangkat tiga', 'x³'],
  ['√', 'akar'],
  ['π', 'pi'],
  ['°', 'derajat'],
  ['±', 'plus minus'],
  ['×', 'kali'],
  ['÷', 'bagi'],
  ['≤', 'kurang dari atau sama dengan'],
  ['≥', 'lebih dari atau sama dengan'],
  ['≠', 'tidak sama dengan'],
  ['∞', 'tak hingga'],
]

/** Membungkus isian; tombol simbol menyisipkan ke isian yang terakhir difokus di dalamnya, di posisi kursor. */
export function PapanSimbol({ children, aktif = true }: { children: ReactNode; aktif?: boolean }) {
  const wadah = useRef<HTMLDivElement>(null)
  const terakhir = useRef<HTMLInputElement | null>(null)

  function sisip(simbol: string) {
    const el = terakhir.current?.isConnected ? terakhir.current : wadah.current?.querySelector('input')
    const setelNilai = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    if (!el || !setelNilai) return
    const a = el.selectionStart ?? el.value.length
    const b = el.selectionEnd ?? a
    // Lewat setter bawaan dan event input, supaya onChange React berjalan persis seperti saat mengetik.
    setelNilai.call(el, el.value.slice(0, a) + simbol + el.value.slice(b))
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.focus()
    el.setSelectionRange(a + simbol.length, a + simbol.length)
  }

  // Papan bisa dimatikan per bank soal (pengaturan "Papan simbol di soal isian").
  if (!aktif) return <div className="tumpuk">{children}</div>
  return (
    <div
      ref={wadah}
      className="tumpuk"
      onFocus={(e) => {
        if (e.target instanceof HTMLInputElement) terakhir.current = e.target
      }}
    >
      {children}
      <div className="papan-simbol" role="group" aria-label="Sisipkan simbol matematika">
        {SIMBOL.map(([s, nama, label]) => (
          <button
            key={s}
            type="button"
            className="btn btn-sekunder"
            aria-label={`Sisipkan ${nama}`}
            title={nama}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => sisip(s)}
          >
            {label ?? s}
          </button>
        ))}
      </div>
    </div>
  )
}
