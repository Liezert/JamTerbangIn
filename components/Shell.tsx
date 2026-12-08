'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { keluar } from '@/lib/aksi-akun'
import type { Peran } from '@/lib/peran'
import { Avatar } from './Avatar'
import { Ikon, type NamaIkon } from './Ikon'
import { Kucing } from './Langit'
import { TombolSuara } from './Suara'
import { TombolTema } from './TombolTema'

type Nav = { href: string; label: string; ikon: NamaIkon; aktif: (p: string) => boolean }

const NAV: Record<Peran, Nav[]> = {
  peserta: [
    { href: '/beranda', label: 'Beranda', ikon: 'beranda', aktif: (p) => p === '/beranda' },
    { href: '/duel', label: 'Duel', ikon: 'duel', aktif: (p) => p.startsWith('/duel') },
    { href: '/minigame', label: 'Minigame', ikon: 'main', aktif: (p) => p.startsWith('/minigame') },
    { href: '/riwayat', label: 'Riwayat', ikon: 'riwayat', aktif: (p) => p.startsWith('/riwayat') || p.startsWith('/hasil') },
    { href: '/peringkat', label: 'Peringkat', ikon: 'piala', aktif: (p) => p.startsWith('/peringkat') || p.startsWith('/profil') },
  ],
  admin: [
    { href: '/admin', label: 'Bank soal', ikon: 'buku', aktif: (p) => p === '/admin' || p.startsWith('/admin/bank') || p === '/panduan-format' },
    { href: '/admin/peserta', label: 'Peserta', ikon: 'orang', aktif: (p) => p.startsWith('/admin/peserta') },
    { href: '/admin/laporan', label: 'Laporan', ikon: 'bendera', aktif: (p) => p.startsWith('/admin/laporan') },
    { href: '/admin/segera', label: 'Segera hadir', ikon: 'unggah', aktif: (p) => p.startsWith('/admin/segera') },
    { href: '/admin/suara', label: 'Soundboard', ikon: 'suara', aktif: (p) => p.startsWith('/admin/suara') },
  ],
}

export const Wordmark = () => (
  <span className="wordmark">
    JamTerbang<span>In</span>
  </span>
)

function TombolKeluar({ penuh }: { penuh?: boolean }) {
  return (
    <form action={keluar}>
      {penuh ? (
        <button type="submit" className="btn btn-sekunder btn-penuh">
          <Ikon n="keluar" /> Keluar
        </button>
      ) : (
        <button type="submit" className="btn btn-ikon" aria-label="Keluar" title="Keluar">
          <Ikon n="keluar" />
        </button>
      )}
    </form>
  )
}

export function Shell({
  peran,
  username,
  foto,
  lencana = {},
  children,
}: {
  peran: Peran
  username: string
  foto?: string | null
  /** Angka kecil di samping menu, misalnya jumlah laporan baru. */
  lencana?: Record<string, number>
  children: ReactNode
}) {
  const path = usePathname()
  const nav = NAV[peran]
  const sebutan = peran === 'admin' ? 'Pengelola soal' : 'Peserta'
  const profil = peran === 'peserta' ? `/profil/${username}` : null
  const avatar = <Avatar nama={username} foto={foto} />
  return (
    <div className="shell">
      <aside className="sidebar">
        <Link href={nav[0].href} aria-label="JamTerbangIn, ke halaman awal" style={{ textDecoration: 'none' }}>
          <Wordmark />
        </Link>
        <nav aria-label="Navigasi utama" style={{ display: 'contents' }}>
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="nav-item" aria-current={n.aktif(path) ? 'page' : undefined}>
              <Ikon n={n.ikon} /> {n.label}
              {!!lencana[n.href] && (
                <span className="lencana" aria-label={`${lencana[n.href]} baru`}>
                  {lencana[n.href]}
                </span>
              )}
            </Link>
          ))}
        </nav>
        <Link href="/perubahan" className="nav-item bawah-sidebar">
          <Ikon n="info" /> Yang baru
        </Link>
        <TombolTema penuh className="nav-item tema-sidebar" />
        <div className="suara-sidebar">
          <TombolSuara />
        </div>
        <div className="akun">
          <Kucing />
          {avatar}
          <div className="akun-nama">
            <b>{profil ? <Link href={profil}>{username}</Link> : username}</b>
            <span>{sebutan}</span>
          </div>
          <TombolKeluar />
        </div>
      </aside>

      <header className="mobile-atas">
        <Wordmark />
        <details className="menu-akun">
          <summary aria-label="Menu akun">{avatar}</summary>
          <div className="popover">
            <div className="akun-nama">
              <b>{username}</b>
              <span>{sebutan}</span>
            </div>
            {profil && (
              <Link href={profil} className="btn btn-sekunder btn-penuh">
                <Ikon n="orang" /> Profil saya
              </Link>
            )}
            <Link href="/perubahan" className="btn btn-sekunder btn-penuh">
              <Ikon n="info" /> Yang baru
            </Link>
            <TombolTema penuh />
            <TombolSuara penuh />
            <TombolKeluar penuh />
          </div>
        </details>
      </header>

      <main className="konten">{children}</main>

      <MenuApung nav={nav} path={path} lencana={lencana} />
    </div>
  )
}

/**
 * Navigasi ponsel: satu tombol melayang di bawah. Ditekan, tombol-tombol menu muncul melingkar di atasnya.
 * Tertutup lagi saat pindah halaman, menekan latar, atau Escape.
 */
function MenuApung({ nav, path, lencana }: { nav: Nav[]; path: string; lencana: Record<string, number> }) {
  const [buka, setBuka] = useState(false)
  const tombol = useRef<HTMLButtonElement>(null)
  const aktif = nav.find((n) => n.aktif(path))
  const adaLencana = nav.some((n) => lencana[n.href])
  const [pathLama, setPathLama] = useState(path)
  if (path !== pathLama) {
    setPathLama(path)
    setBuka(false)
  }
  useEffect(() => {
    if (!buka) return
    const tekan = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setBuka(false)
      tombol.current?.focus()
    }
    window.addEventListener('keydown', tekan)
    return () => window.removeEventListener('keydown', tekan)
  }, [buka])
  return (
    <nav className="menu-apung" data-buka={buka || undefined} aria-label="Navigasi utama">
      <div className="menu-apung-tirai" onClick={() => setBuka(false)} aria-hidden="true" />
      <ul id="menu-apung-daftar" style={{ ['--n' as string]: nav.length }}>
        {nav.map((n, i) => (
          <li key={n.href} style={{ ['--i' as string]: i }}>
            <Link href={n.href} className="menu-apung-item" aria-current={n.aktif(path) ? 'page' : undefined} tabIndex={buka ? undefined : -1}>
              <span className="menu-apung-ikon">
                <Ikon n={n.ikon} ukuran={24} />
              </span>
              <span className="menu-apung-label">{n.label}</span>
              {!!lencana[n.href] && (
                <span className="lencana" aria-label={`${lencana[n.href]} baru`}>
                  {lencana[n.href]}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
      <button
        ref={tombol}
        type="button"
        className="menu-apung-tombol"
        aria-expanded={buka}
        aria-controls="menu-apung-daftar"
        onClick={() => setBuka(!buka)}
      >
        <Ikon n={buka ? 'tutup' : (aktif?.ikon ?? 'menu')} ukuran={26} />
        <span className="sr-only">{buka ? 'Tutup menu' : `Menu${aktif ? `, sekarang di ${aktif.label}` : ''}`}</span>
        {!buka && adaLencana && <span className="titik-lencana" aria-hidden="true" />}
      </button>
    </nav>
  )
}
