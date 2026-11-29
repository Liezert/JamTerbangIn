'use client'
import Link from 'next/link'
import { Gagal } from '@/components/Status'

export default function Error({ retry }: { error: Error; retry: () => void }) {
  return (
    <main style={{ maxWidth: 684, margin: '64px auto', padding: 16, display: 'grid', gap: 12 }}>
      <Gagal retry={retry} judul="Soal gagal dimuat" />
      <p className="catatan" style={{ textAlign: 'center' }}>
        Jawaban yang sudah tersimpan tetap aman. <Link href="/beranda">Kembali ke Beranda</Link>
      </p>
    </main>
  )
}
