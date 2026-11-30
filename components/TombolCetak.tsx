'use client'
import { Ikon } from './Ikon'

/** Membuka dialog cetak browser; pilih "Simpan sebagai PDF" untuk mendapatkan berkas PDF. */
export function TombolCetak() {
  return (
    <button type="button" className="btn btn-primer" onClick={() => window.print()}>
      <Ikon n="unduh" /> Simpan sebagai PDF
    </button>
  )
}
