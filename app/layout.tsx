import 'katex/dist/katex.min.css'
import type { Metadata, Viewport } from 'next'
import { IBM_Plex_Mono, Plus_Jakarta_Sans } from 'next/font/google'
import { cookies } from 'next/headers'
import './globals.css'

const teks = Plus_Jakarta_Sans({ variable: '--font-teks', subsets: ['latin'] })
const mono = IBM_Plex_Mono({ variable: '--font-mono', subsets: ['latin'], weight: ['400', '500', '600'] })

export const metadata: Metadata = {
  title: { default: 'JamTerbangIn', template: '%s · JamTerbangIn' },
  description: 'Latihan ujian dari bank soal sekolahmu. Ulangi sampai nilai terbaikmu tercapai.',
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f5f6f8' },
    { media: '(prefers-color-scheme: dark)', color: '#0d1117' },
  ],
}

export default async function RootLayout({ children }: LayoutProps<'/'>) {
  // Tema pilihan pengguna (tombol tema). Tanpa cookie, tema mengikuti perangkat lewat CSS.
  const tema = (await cookies()).get('jt_tema')?.value
  return (
    <html lang="id" className={`${teks.variable} ${mono.variable}`} data-tema={tema === 'terang' || tema === 'gelap' ? tema : undefined}>
      <body>{children}</body>
    </html>
  )
}
