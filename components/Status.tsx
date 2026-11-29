'use client'
// Keadaan memuat dan gagal yang dipakai bersama oleh loading.tsx dan error.tsx.
import { Ikon } from './Ikon'

export function Memuat({ teks = 'Memuat data…' }: { teks?: string }) {
  return (
    <div className="kartu kosong" role="status" aria-live="polite">
      <p>{teks}</p>
    </div>
  )
}

export function Gagal({ retry, judul = 'Halaman gagal dimuat' }: { retry: () => void; judul?: string }) {
  return (
    <div className="kartu kosong" role="alert">
      <Ikon n="awas" ukuran={28} />
      <h2>{judul}</h2>
      <p>Server atau koneksi sedang bermasalah, jadi datanya belum bisa diambil. Periksa koneksi internet, lalu coba lagi.</p>
      <button type="button" className="btn btn-primer" onClick={retry}>
        Coba lagi
      </button>
    </div>
  )
}
