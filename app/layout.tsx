import 'katex/dist/katex.min.css'
import type { Metadata, Viewport } from 'next'
import { IBM_Plex_Mono, Plus_Jakarta_Sans } from 'next/font/google'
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

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="id" className={`${teks.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  )
}
