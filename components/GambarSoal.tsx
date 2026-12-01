/* eslint-disable @next/next/no-img-element -- gambar soal dari Supabase Storage dengan ukuran beragam */
import type { GambarPublik } from '@/lib/soal'

export function GambarSoal({ gambar, kecil, label }: { gambar: GambarPublik[]; kecil?: boolean; label?: string }) {
  if (!gambar.length) return null
  return (
    <div className="gambar-soal">
      {gambar.map((g, i) =>
        g.url ? (
          <img
            key={i}
            src={g.url}
            alt={label ?? `Gambar ${kecil ? 'opsi' : 'soal'} ${i + 1}`}
            loading="lazy"
            style={kecil ? { maxHeight: 160 } : undefined}
          />
        ) : (
          <p key={i} className="gambar-belum">
            Gambar belum tersedia. Kerjakan berdasarkan teks soal.
          </p>
        ),
      )}
    </div>
  )
}
