'use client'
import Link from 'next/link'
import { useRef, useState, useTransition } from 'react'
import { aturUlangSandi, hapusPeserta } from '@/lib/aksi-admin'
import { relatif, tanggal } from '@/lib/format'
import { Avatar } from '../Avatar'
import { Ikon } from '../Ikon'

export type BarisPeserta = { id: string; username: string; created_at: string; percobaan: number; terakhir: string | null; foto: string | null }

type Aksi = { jenis: 'sandi' | 'hapus'; akun: BarisPeserta }

export function DaftarPeserta({ baris, kini }: { baris: BarisPeserta[]; kini: number }) {
  const [cari, setCari] = useState('')
  const [aksi, setAksi] = useState<Aksi | null>(null)
  const [sandi, setSandi] = useState('')
  const [galat, setGalat] = useState('')
  const [tersalin, setTersalin] = useState(false)
  const [sibuk, mulai] = useTransition()
  const dialog = useRef<HTMLDialogElement>(null)
  const q = cari.trim().toLowerCase()
  const tampil = baris.filter((b) => !q || b.username.includes(q))

  function buka(a: Aksi) {
    setAksi(a)
    setSandi('')
    setGalat('')
    setTersalin(false)
    dialog.current?.showModal()
  }

  function jalankan() {
    if (!aksi) return
    mulai(async () => {
      if (aksi.jenis === 'sandi') {
        const h = await aturUlangSandi(aksi.akun.id)
        if (h.sandi) setSandi(h.sandi)
        else setGalat(h.galat ?? 'Gagal.')
      } else {
        const h = await hapusPeserta(aksi.akun.id)
        if (h.galat) setGalat(h.galat)
        else dialog.current?.close()
      }
    })
  }

  return (
    <>
      <div className="alat">
        <div className="cari">
          <Ikon n="cari" ukuran={18} />
          <label className="sr-only" htmlFor="cari-peserta">
            Cari peserta
          </label>
          <input
            id="cari-peserta"
            type="search"
            className="input"
            placeholder="Cari nama pengguna"
            value={cari}
            onChange={(e) => setCari(e.target.value)}
          />
        </div>
        <span className="kecil redup">{baris.length} peserta terdaftar</span>
      </div>

      {baris.length === 0 ? (
        <div className="kartu kosong">
          <h2>Belum ada peserta</h2>
          <p>Peserta muncul di sini setelah mendaftar sendiri lewat halaman Daftar. Bagikan alamat aplikasi ini kepada mereka.</p>
        </div>
      ) : (
        <div className="kartu gulir">
          <table className="tabel">
            <thead>
              <tr>
                <th scope="col">Nama pengguna</th>
                <th scope="col">Terdaftar</th>
                <th scope="col">Percobaan</th>
                <th scope="col">Terakhir aktif</th>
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
                      <Avatar nama={b.username} foto={b.foto} />
                      <Link href={`/admin/peserta/${b.id}`}>{b.username}</Link>
                    </div>
                  </td>
                  <td className="mono">{tanggal(b.created_at)}</td>
                  <td className="mono">{b.percobaan}</td>
                  <td className="redup">{b.terakhir ? relatif(b.terakhir, kini) : 'Belum pernah'}</td>
                  <td className="aksi">
                    <Link href={`/admin/peserta/${b.id}`} className="btn btn-hantu">
                      Lihat progres
                    </Link>
                    <button type="button" className="btn btn-hantu" onClick={() => buka({ jenis: 'sandi', akun: b })}>
                      Atur ulang kata sandi
                    </button>
                    <button type="button" className="btn btn-teks-bahaya" onClick={() => buka({ jenis: 'hapus', akun: b })}>
                      Hapus
                    </button>
                  </td>
                </tr>
              ))}
              {tampil.length === 0 && (
                <tr>
                  <td colSpan={5} className="redup" style={{ textAlign: 'center', padding: 32 }}>
                    Tidak ada peserta dengan nama itu. Periksa ejaan nama pengguna.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <dialog ref={dialog} className="dialog" aria-labelledby="judul-aksi-peserta" onClose={() => setAksi(null)}>
        {aksi?.jenis === 'sandi' && (
          <>
            <h2 id="judul-aksi-peserta">{sandi ? 'Kata sandi sementara' : `Atur ulang kata sandi ${aksi.akun.username}?`}</h2>
            {sandi ? (
              <>
                <p>Berikan kata sandi ini kepada {aksi.akun.username}. Kata sandi hanya ditampilkan sekali, jadi catat sebelum menutup.</p>
                <p
                  className="mono"
                  style={{
                    fontSize: 22,
                    color: 'var(--ink)',
                    background: 'var(--surface-2)',
                    borderRadius: 10,
                    padding: '10px 14px',
                    userSelect: 'all',
                  }}
                >
                  {sandi}
                </p>
              </>
            ) : (
              <p>Kata sandi lama langsung tidak berlaku. Aplikasi membuat kata sandi sementara yang ditampilkan sekali.</p>
            )}
          </>
        )}
        {aksi?.jenis === 'hapus' && (
          <>
            <h2 id="judul-aksi-peserta">Hapus akun {aksi.akun.username}?</h2>
            <p>Akun beserta semua percobaan dan nilainya terhapus. Tindakan ini tidak bisa dibatalkan.</p>
          </>
        )}
        {galat && (
          <p className="galat-teks" role="alert">
            {galat}
          </p>
        )}
        <div className="dialog-aksi">
          {sandi ? (
            <>
              <button
                type="button"
                className="btn btn-sekunder"
                onClick={async () => {
                  await navigator.clipboard?.writeText(sandi)
                  setTersalin(true)
                }}
              >
                {tersalin ? 'Tersalin' : 'Salin'}
              </button>
              <button type="button" className="btn btn-primer" autoFocus onClick={() => dialog.current?.close()}>
                Selesai
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn-sekunder" autoFocus onClick={() => dialog.current?.close()} disabled={sibuk}>
                Batal
              </button>
              <button type="button" className={aksi?.jenis === 'hapus' ? 'btn btn-bahaya' : 'btn btn-primer'} onClick={jalankan} disabled={sibuk}>
                {sibuk ? 'Memproses…' : aksi?.jenis === 'hapus' ? 'Hapus akun' : 'Atur ulang'}
              </button>
            </>
          )}
        </div>
      </dialog>
    </>
  )
}
