'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import { keluar } from '@/lib/aksi-akun'
import type { Peran } from '@/lib/peran'
import { Avatar } from './Avatar'
import { Ikon, type NamaIkon } from './Ikon'
import { Kucing } from './Langit'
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
            <TombolKeluar penuh />
          </div>
        </details>
      </header>

      <main className="konten">{children}</main>

      <nav className="tabbar" aria-label="Navigasi utama">
        {nav.map((n) => (
          <Link key={n.href} href={n.href} className="tab" aria-current={n.aktif(path) ? 'page' : undefined}>
            <Ikon n={n.ikon} /> {n.label}
            {!!lencana[n.href] && (
              <span className="lencana" aria-label={`${lencana[n.href]} baru`}>
                {lencana[n.href]}
              </span>
            )}
          </Link>
        ))}
      </nav>
    </div>
  )
}
