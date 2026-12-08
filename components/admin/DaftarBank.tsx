'use client'
import Link from 'next/link'
import { useState } from 'react'
import { relatif } from '@/lib/format'
import { Ikon } from '../Ikon'

export type BarisBank = {
  id: string
  judul: string
  status: 'draf' | 'siap'
  nama_file_sumber: string | null
  updated_at: string
  jumlah_soal: number
  jumlah_berkunci: number
  jumlah_gambar_hilang: number
  pengerja: number
}

export function ChipStatus({ status, tanpaKunci }: { status: 'draf' | 'siap'; tanpaKunci: number }) {
  if (status === 'siap') return <span className="chip chip-titik chip-siap">Siap</span>
  return <span className="chip chip-titik chip-draf">{tanpaKunci ? `Draf, ${tanpaKunci} tanpa kunci` : 'Draf'}</span>
}

export function DaftarBank({ banks, kini }: { banks: BarisBank[]; kini: number }) {
  const [saring, setSaring] = useState<'semua' | 'siap' | 'draf'>('semua')
  const [cari, setCari] = useState('')
  const hitung = { semua: banks.length, siap: banks.filter((b) => b.status === 'siap').length, draf: banks.filter((b) => b.status === 'draf').length }
  const q = cari.trim().toLowerCase()
  const tampil = banks.filter(
    (b) => (saring === 'semua' || b.status === saring) && (!q || `${b.judul} ${b.nama_file_sumber ?? ''}`.toLowerCase().includes(q)),
  )

  if (!banks.length)
    return (
      <div className="kartu kosong">
        <h2>Belum ada bank soal</h2>
        <p>Impor file .json atau .zip di atas untuk membuat bank soal pertama. Lihat panduan format jika file belum siap.</p>
      </div>
    )

  return (
    <>
      <div className="alat">
        <div className="segmen" role="group" aria-label="Saring status">
          {(['semua', 'siap', 'draf'] as const).map((k) => (
            <button key={k} type="button" aria-pressed={saring === k} onClick={() => setSaring(k)}>
              {k === 'semua' ? 'Semua' : k === 'siap' ? 'Siap' : 'Draf'} · {hitung[k]}
            </button>
          ))}
        </div>
        <div className="cari">
          <Ikon n="cari" ukuran={18} />
          <label className="sr-only" htmlFor="cari-bank">
            Cari bank soal
          </label>
          <input id="cari-bank" type="search" className="input" placeholder="Cari bank soal" value={cari} onChange={(e) => setCari(e.target.value)} />
        </div>
      </div>
      <div className="kartu gulir">
        <table className="tabel tabel-tumpuk">
          <thead>
            <tr>
              <th scope="col">Nama</th>
              <th scope="col">Soal</th>
              <th scope="col">Status</th>
              <th scope="col">Dikerjakan</th>
              <th scope="col">Diubah</th>
              <th scope="col">
                <span className="sr-only">Aksi</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {tampil.map((b) => (
              <tr key={b.id}>
                <td>
                  <div className="nama-berkas">
                    <span className="ikon-kotak">
                      <Ikon n="berkas" ukuran={16} />
                    </span>
                    <div>
                      <b>{b.judul}</b>
                      <span>{b.nama_file_sumber ?? 'Tanpa file sumber'}</span>
                    </div>
                  </div>
                </td>
                <td className="mono" data-label="Soal">
                  {b.jumlah_soal}
                </td>
                <td data-label="Status">
                  <ChipStatus status={b.status} tanpaKunci={b.jumlah_soal - b.jumlah_berkunci} />
                  {b.jumlah_gambar_hilang > 0 && <div className="kecil redup">{b.jumlah_gambar_hilang} soal gambarnya belum ada</div>}
                </td>
                <td data-label="Dikerjakan">
                  <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }} className="redup">
                    <Ikon n="orang" ukuran={16} /> {b.pengerja ? `${b.pengerja} peserta` : 'Belum dibuka'}
                  </span>
                </td>
                <td className="redup" data-label="Diubah">
                  {relatif(b.updated_at, kini)}
                </td>
                <td className="aksi">
                  <Link href={`/admin/bank/${b.id}`} className="btn btn-sekunder" aria-label={`Ubah ${b.judul}`}>
                    Ubah
                  </Link>
                </td>
              </tr>
            ))}
            {tampil.length === 0 && (
              <tr>
                <td colSpan={6} className="redup" style={{ textAlign: 'center', padding: 32 }}>
                  Tidak ada bank soal yang cocok. Ubah kata pencarian atau pilih saringan lain.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
