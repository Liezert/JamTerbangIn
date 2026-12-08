import 'katex/dist/katex.min.css'
import type { Metadata, Viewport } from 'next'
import { IBM_Plex_Mono, Jersey_10, Noto_Sans_Javanese, Pixelify_Sans, Plus_Jakarta_Sans } from 'next/font/google'
import { cookies } from 'next/headers'
import { PemutarSuara } from '@/components/Suara'
import './globals.css'

const teks = Plus_Jakarta_Sans({ variable: '--font-teks', subsets: ['latin'] })
// Tampilan arcade: huruf piksel untuk judul, tombol, dan navigasi; angka papan skor untuk skor, timer, dan nomor soal
// (angka 5 di Pixelify Sans mirip huruf S). Teks soal tetap Plus Jakarta Sans.
const piksel = Pixelify_Sans({ variable: '--font-piksel', subsets: ['latin'] })
const angka = Jersey_10({ variable: '--font-angka', subsets: ['latin'], weight: '400' })
const mono = IBM_Plex_Mono({ variable: '--font-mono', subsets: ['latin'], weight: ['400', '500', '600'] })
// Aksara Jawa (Unicode). Hanya diunduh browser saat halaman memuat huruf Jawa, karena font ini dibatasi unicode-range.
const jawa = Noto_Sans_Javanese({ variable: '--font-jawa', subsets: ['javanese'], preload: false, adjustFontFallback: false })

export const metadata: Metadata = {
  title: { default: 'JamTerbangIn', template: '%s · JamTerbangIn' },
  description: 'Latihan soal dengan batas waktu dan pembahasan. Ulangi sampai lancar.',
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#dfe6f3' },
    { media: '(prefers-color-scheme: dark)', color: '#14152e' },
  ],
}

export default async function RootLayout({ children }: LayoutProps<'/'>) {
  // Tema pilihan pengguna (tombol tema). Tanpa cookie, tema mengikuti perangkat lewat CSS.
  const tema = (await cookies()).get('jt_tema')?.value
  return (
    <html
      lang="id"
      className={`${teks.variable} ${piksel.variable} ${angka.variable} ${mono.variable} ${jawa.variable}`}
      data-tema={tema === 'terang' || tema === 'gelap' ? tema : undefined}
    >
      <body>
        {children}
        <PemutarSuara />
      </body>
    </html>
  )
}
