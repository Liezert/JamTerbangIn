import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Metadata } from 'next'
import Link from 'next/link'
import { Wordmark } from '@/components/Shell'

export const metadata: Metadata = { title: 'Panduan format bank soal' }

// format-bank-soal.md ikut dibundel (terdeteksi output file tracing); dibaca per permintaan karena root layout membaca cookie tema.
export default function Panduan() {
  const isi = readFileSync(join(process.cwd(), 'format-bank-soal.md'), 'utf8')
  return (
    <main style={{ maxWidth: 880, margin: '0 auto', padding: '32px 16px 64px', display: 'grid', gap: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <Wordmark />
        <Link href="/admin" className="btn btn-sekunder">
          Kembali ke Bank soal
        </Link>
      </div>
      <pre className="kartu mono" style={{ padding: 24, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: 14, lineHeight: 1.6, margin: 0 }}>
        {isi}
      </pre>
    </main>
  )
}
