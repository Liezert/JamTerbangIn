'use client'
import Link from 'next/link'
import { useRef, useState, useTransition } from 'react'
import { aturUlangSandi, blokirAkun, blokirPerangkat, cabutBlokirPerangkat, hapusPeserta, setujuiAkun } from '@/lib/aksi-admin'
import { relatif, tanggal } from '@/lib/format'
import { Avatar } from '../Avatar'
import { Ikon } from '../Ikon'

export type BarisPeserta = {
  id: string
  username: string
  created_at: string
  percobaan: number
  terakhir: string | null
  foto: string | null
  diblokir: boolean
  /** Belum disetujui admin (whitelist). */
  menunggu: boolean
  nama_asli: string | null
  perangkat: number
}
export type PerangkatBlokir = { perangkat: string; username: string | null; dibuat_at: string }

type Aksi = { jenis: 'sandi' | 'hapus' | 'blokir' | 'perangkat'; akun: BarisPeserta }

const TOMBOL_AKSI: Record<Aksi['jenis'], [string, string]> = {
  sandi: ['Atur ulang', 'btn btn-primer'],
  hapus: ['Hapus akun', 'btn btn-bahaya'],
  blokir: ['Blokir akun', 'btn btn-bahaya'],
  perangkat: ['Blokir perangkat', 'btn btn-bahaya'],
}

export function DaftarPeserta({ baris, kini }: { baris: BarisPeserta[]; kini: number }) {
  const [cari, setCari] = useState('')
  const [aksi, setAksi] = useState<Aksi | null>(null)
  const [sandi, setSandi] = useState('')
  const [galat, setGalat] = useState('')
  const [tersalin, setTersalin] = useState(false)
  const [sibuk, mulai] = useTransition()
  const dialog = useRef<HTMLDialogElement>(null)
  const q = cari.trim().toLowerCase()
  const tampil = baris.filter((b) => !q || b.username.includes(q) || b.nama_asli?.toLowerCase().includes(q))
  // Hanya yang sudah mengirim nama asli yang bisa diputuskan; sisanya akun lama yang diminta mengisi nama saat masuk.
  const siapDiputus = baris.filter((b) => b.menunggu && b.nama_asli && !b.diblokir).sort((a, b) => b.created_at.localeCompare(a.created_at))
  const tanpaNama = baris.filter((b) => b.menunggu && !b.nama_asli && !b.diblokir).length
  const [galatSetuju, setGalatSetuju] = useState('')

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
        const h =
          aksi.jenis === 'hapus'
            ? await hapusPeserta(aksi.akun.id)
            : aksi.jenis === 'blokir'
              ? await blokirAkun(aksi.akun.id, true)
              : await blokirPerangkat(aksi.akun.id)
        if (h.galat) setGalat(h.galat)
        else dialog.current?.close()
      }
    })
  }

  return (
    <>
      {(siapDiputus.length > 0 || tanpaNama > 0) && (
        <section className="kartu" aria-labelledby="judul-menunggu">
          <h2 className="daftar-judul" id="judul-menunggu">
            Menunggu persetujuan ({siapDiputus.length})
          </h2>
          {siapDiputus.length > 0 && (
            <ul className="daftar-segera">
              {siapDiputus.map((b) => (
                <li key={b.id}>
                  <div>
                    <b>{b.nama_asli}</b>
                    <span className="kecil redup" style={{ display: 'block' }}>
                      <span className="mono">{b.username}</span> · daftar {relatif(b.created_at, kini).toLowerCase()} · {b.percobaan} percobaan ·{' '}
                      {b.perangkat} perangkat
                    </span>
                  </div>
                  <div className="deret-tombol">
                    <button
                      type="button"
                      className="btn btn-primer"
                      disabled={sibuk}
                      onClick={() =>
                        mulai(async () => {
                          const h = await setujuiAkun(b.id)
                          setGalatSetuju(h.galat ? `${b.username}: ${h.galat}` : '')
                        })
                      }
                    >
                      Setujui
                    </button>
                    <button
                      type="button"
                      className="btn btn-teks-bahaya"
                      onClick={() => buka({ jenis: 'perangkat', akun: b })}
                      disabled={!b.perangkat}
                    >
                      Blokir perangkat
                    </button>
                    <button type="button" className="btn btn-teks-bahaya" onClick={() => buka({ jenis: 'hapus', akun: b })}>
                      Hapus
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {galatSetuju && (
            <p className="galat-teks" role="alert" style={{ padding: '0 24px' }}>
              {galatSetuju}
            </p>
          )}
          <p className="redup kecil" style={{ padding: '0 24px 24px' }}>
            {tanpaNama > 0
              ? `${tanpaNama} akun lain belum mengirim nama asli. Mereka diminta mengisinya saat masuk, lalu muncul di sini.`
              : 'Akun yang disetujui bisa langsung masuk. Untuk akun bot, blokir perangkatnya supaya tidak bisa mendaftar lagi.'}
          </p>
        </section>
      )}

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
            placeholder="Cari nama pengguna atau nama asli"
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
          <table className="tabel tabel-tumpuk">
            <thead>
              <tr>
                <th scope="col">Nama pengguna</th>
                <th scope="col">Terdaftar</th>
                <th scope="col">Percobaan</th>
                <th scope="col">Terakhir aktif</th>
                <th scope="col">Status</th>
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
                      <span>
                        <Link href={`/admin/peserta/${b.id}`}>{b.username}</Link>
                        <span className="kecil redup" style={{ display: 'block' }}>
                          {b.nama_asli ?? 'Nama asli belum dikirim'}
                        </span>
                      </span>
                    </div>
                  </td>
                  <td className="mono" data-label="Terdaftar">
                    {tanggal(b.created_at)}
                  </td>
                  <td className="mono" data-label="Percobaan">
                    {b.percobaan}
                  </td>
                  <td className="redup" data-label="Terakhir aktif">
                    {b.terakhir ? relatif(b.terakhir, kini) : 'Belum pernah'}
                  </td>
                  <td data-label="Status">
                    {b.diblokir ? (
                      <span className="chip chip-salah">
                        <Ikon n="gembok" ukuran={14} /> Diblokir
                      </span>
                    ) : b.menunggu ? (
                      <span className="chip chip-draf">Menunggu</span>
                    ) : (
                      <span className="chip chip-netral">Aktif</span>
                    )}
                    <span className="kecil redup" style={{ display: 'block' }}>
                      {b.perangkat} perangkat
                    </span>
                  </td>
                  <td className="aksi">
                    <Link href={`/admin/peserta/${b.id}`} className="btn btn-hantu">
                      Lihat progres
                    </Link>
                    <button type="button" className="btn btn-hantu" onClick={() => buka({ jenis: 'sandi', akun: b })}>
                      Atur ulang kata sandi
                    </button>
                    {b.diblokir ? (
                      <button
                        type="button"
                        className="btn btn-hantu"
                        disabled={sibuk}
                        onClick={() => mulai(async () => void (await blokirAkun(b.id, false)))}
                      >
                        Buka blokir
                      </button>
                    ) : (
                      <button type="button" className="btn btn-teks-bahaya" onClick={() => buka({ jenis: 'blokir', akun: b })}>
                        Blokir
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-teks-bahaya"
                      onClick={() => buka({ jenis: 'perangkat', akun: b })}
                      disabled={!b.perangkat}
                    >
                      Blokir perangkat
                    </button>
                    <button type="button" className="btn btn-teks-bahaya" onClick={() => buka({ jenis: 'hapus', akun: b })}>
                      Hapus
                    </button>
                  </td>
                </tr>
              ))}
              {tampil.length === 0 && (
                <tr>
                  <td colSpan={6} className="redup" style={{ textAlign: 'center', padding: 32 }}>
                    Tidak ada peserta dengan nama itu. Periksa ejaannya.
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
            <p>
              Akun beserta semua percobaan dan nilainya terhapus. Tindakan ini tidak bisa dibatalkan. Untuk akun bot, blokir perangkatnya dulu supaya
              tidak bisa mendaftar lagi dari perangkat yang sama.
            </p>
          </>
        )}
        {aksi?.jenis === 'blokir' && (
          <>
            <h2 id="judul-aksi-peserta">Blokir akun {aksi.akun.username}?</h2>
            <p>Akun langsung keluar dan tidak bisa masuk lagi sampai kamu membuka blokirnya. Nilai dan riwayatnya tetap tersimpan.</p>
          </>
        )}
        {aksi?.jenis === 'perangkat' && (
          <>
            <h2 id="judul-aksi-peserta">Blokir perangkat {aksi.akun.username}?</h2>
            <p>
              {aksi.akun.perangkat} perangkat yang pernah dipakai akun ini diblokir, dan akunnya ikut diblokir. Perangkat yang diblokir tidak bisa
              masuk atau membuat akun baru. Pengenal perangkat tersimpan di browser, jadi pemilik yang menghapus data browser atau memakai mode
              penyamaran bisa lolos; hapus juga akun barunya jika muncul lagi.
            </p>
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
              <button type="button" className={TOMBOL_AKSI[aksi?.jenis ?? 'sandi'][1]} onClick={jalankan} disabled={sibuk}>
                {sibuk ? 'Memproses…' : TOMBOL_AKSI[aksi?.jenis ?? 'sandi'][0]}
              </button>
            </>
          )}
        </div>
      </dialog>
    </>
  )
}

/** Perangkat yang diblokir, dengan tombol untuk membuka blokir jika keliru. */
export function DaftarPerangkatBlokir({ daftar, kini }: { daftar: PerangkatBlokir[]; kini: number }) {
  const [sibuk, mulai] = useTransition()
  return (
    <section className="kartu" aria-labelledby="judul-perangkat-blokir">
      <h2 className="daftar-judul" id="judul-perangkat-blokir">
        Perangkat diblokir ({daftar.length})
      </h2>
      {daftar.length === 0 ? (
        <p className="redup" style={{ padding: '0 24px 24px' }}>
          Belum ada perangkat yang diblokir. Pakai Blokir perangkat di baris peserta untuk akun bot atau akun yang mengganggu.
        </p>
      ) : (
        <ul className="daftar-segera">
          {daftar.map((p) => (
            <li key={p.perangkat}>
              <div>
                <b>Dari akun {p.username ?? 'tidak diketahui'}</b>
                <span className="kecil redup" style={{ display: 'block' }}>
                  <span className="mono">{p.perangkat.slice(0, 8)}</span> · diblokir {relatif(p.dibuat_at, kini).toLowerCase()}
                </span>
              </div>
              <button type="button" className="btn btn-hantu" disabled={sibuk} onClick={() => mulai(() => cabutBlokirPerangkat(p.perangkat))}>
                Buka blokir
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
