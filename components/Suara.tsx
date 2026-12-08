'use client'
import { usePathname } from 'next/navigation'
import { useEffect, useSyncExternalStore } from 'react'
import { aturAwal, aturSuara, bunyi, langgananSuara, laguHalaman, mulaiMusik, pasangAudio, ubahSuara } from '@/lib/audio'
import { Ikon } from './Ikon'

/** Dipasang sekali di layout akar: musik mengikuti halaman, dan bunyi klik untuk tombol dan tautan. */
export function PemutarSuara() {
  const path = usePathname()
  useEffect(() => {
    const lepas = pasangAudio()
    const klik = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest('button, a[href], summary, input[type="radio"], input[type="checkbox"]')
      if (el && !el.matches(':disabled')) bunyi('klik')
    }
    document.addEventListener('click', klik, true)
    return () => {
      lepas()
      document.removeEventListener('click', klik, true)
    }
  }, [])
  useEffect(() => mulaiMusik(laguHalaman(path)), [path])
  return null
}

export function useAturSuara() {
  return useSyncExternalStore(langgananSuara, aturSuara, aturAwal)
}

/** Sakelar musik dan efek suara. penuh: dua tombol berlabel (menu), selain itu dua tombol ikon. */
export function TombolSuara({ penuh, className }: { penuh?: boolean; className?: string }) {
  const a = useAturSuara()
  const kelas = className ?? (penuh ? 'btn btn-sekunder btn-penuh' : 'btn btn-ikon')
  const label = (teks: string) => (penuh ? teks : <span className="sr-only">{teks}</span>)
  return (
    <>
      <button type="button" className={`${kelas} tombol-suara`} aria-pressed={a.musik} onClick={() => ubahSuara({ musik: !a.musik })} title="Musik">
        <Ikon n="musik" /> {label(a.musik ? 'Musik nyala' : 'Musik mati')}
      </button>
      <button type="button" className={`${kelas} tombol-suara`} aria-pressed={a.efek} onClick={() => ubahSuara({ efek: !a.efek })} title="Efek suara">
        <Ikon n={a.efek ? 'suara' : 'senyap'} /> {label(a.efek ? 'Efek suara nyala' : 'Efek suara mati')}
      </button>
    </>
  )
}
