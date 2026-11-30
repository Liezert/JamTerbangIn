'use client'
import { useState } from 'react'
import { duaDigit } from '@/lib/format'
import type { GambarPublik, Hasil, Tipe } from '@/lib/soal'
import { GambarSoal } from './GambarSoal'
import { Teks } from './Teks'

export type ItemPembahasan = {
  id: string
  nomor: number
  tipe: Tipe
  konteks: string | null
  pertanyaan: string
  gambar: GambarPublik[]
  opsi: { id: string; huruf: string; teks: string; gambar: GambarPublik | null; dipilih: boolean; kunci: boolean }[]
  isian: { jawaban: string; diterima: string[]; cocok: boolean }[]
  hasil: Hasil
  ragu: boolean
  pembahasan: string | null
}

const SARING = [
  ['semua', 'Semua'],
  ['salah', 'Salah'],
  ['kosong', 'Kosong'],
  ['ragu', 'Ragu-ragu'],
] as const
type Saring = (typeof SARING)[number][0]

const CHIP: Record<Hasil, [string, string]> = {
  benar: ['chip chip-titik chip-siap', 'Benar'],
  salah: ['chip chip-salah', 'Salah'],
  kosong: ['chip chip-netral', 'Kosong'],
}

export function Pembahasan({ item, labelJawaban = 'Jawabanmu' }: { item: ItemPembahasan[]; labelJawaban?: string }) {
  const [saring, setSaring] = useState<Saring>('semua')
  const cocok = (i: ItemPembahasan, s: Saring) => s === 'semua' || (s === 'ragu' ? i.ragu : i.hasil === s)
  const tampil = item.filter((i) => cocok(i, saring))
  return (
    <section aria-labelledby="judul-pembahasan" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="pembahasan-kepala">
        <h2 id="judul-pembahasan">Pembahasan</h2>
        <div className="segmen" role="group" aria-label="Saring pembahasan">
          {SARING.map(([k, label]) => (
            <button key={k} type="button" aria-pressed={saring === k} onClick={() => setSaring(k)}>
              {label} {item.filter((i) => cocok(i, k)).length}
            </button>
          ))}
        </div>
      </div>
      {tampil.length === 0 && (
        <div className="kartu kosong">
          <p>Tidak ada soal dengan status ini di percobaan ini. Pilih saringan lain untuk melihat soal lainnya.</p>
        </div>
      )}
      {tampil.map((i) => (
        <article key={i.id} className="kartu kartu-isi" aria-label={`Soal ${i.nomor}`}>
          <div className="soal-atas">
            <span className="nomor">
              Soal <span className="mono">{duaDigit(i.nomor)}</span>
              {i.ragu && <span className="chip chip-titik chip-draf" style={{ marginLeft: 10 }}>Ragu-ragu</span>}
            </span>
            <span className={CHIP[i.hasil][0]}>{CHIP[i.hasil][1]}</span>
          </div>
          {i.konteks && <Teks isi={i.konteks} className="konteks" />}
          <Teks isi={i.pertanyaan} className="pertanyaan" nomorKosong={i.tipe === 'isian'} />
          <GambarSoal gambar={i.gambar} />
          {i.tipe === 'isian' ? (
            <div className="isian-hasil">
              {i.isian.map((b, k) => (
                <div key={k} className={`opsi ${b.cocok ? 'benar' : b.jawaban ? 'salah' : ''}`}>
                  <span className="huruf mono">{k + 1}</span>
                  <span className="isi">
                    <b>{b.jawaban || 'Tidak diisi'}</b>
                    <br />
                    <span className="kecil">Jawaban benar: {b.diterima.join('; ')}</span>
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="opsi-daftar">
              {i.opsi.map((o) => (
                <div key={o.id} className={`opsi ${o.kunci ? 'benar' : o.dipilih ? 'salah' : ''}`}>
                  <span className="huruf">{o.huruf}</span>
                  <span className="isi">
                    <Teks isi={o.teks} as="span" />
                    {o.gambar && <GambarSoal gambar={[o.gambar]} kecil />}
                  </span>
                  {(o.dipilih || o.kunci) && (
                    <span className="kecil" style={{ fontWeight: 600 }}>
                      {[o.dipilih && labelJawaban, o.kunci && 'Jawaban benar'].filter(Boolean).join(', ')}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
          {i.pembahasan && (
            <div className="kotak-pembahasan">
              <b>Pembahasan</b>
              <Teks isi={i.pembahasan} />
            </div>
          )}
        </article>
      ))}
    </section>
  )
}
