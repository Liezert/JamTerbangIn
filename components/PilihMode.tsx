'use client'
import Link from 'next/link'
import { useState, type ReactNode } from 'react'
import { MODE, type Mode } from '@/lib/endless'
import { MulaiTes } from './Form'
import { Ikon, type NamaIkon } from './Ikon'

type Props = {
  bankId: string
  awal: Mode
  berkunci: number
  papanSimbol: boolean
  normal: {
    perTes: number
    durasi: string
    jumlah: number
    terbaik: number | null
    aktif: { id: string; nomor: number } | null
    nomorBerikutnya: number
    terakhirId: string | null
  }
  endless: { tersedia: boolean; detik: number; aktif: { id: string; skor: number; dijawab: number } | null; terbaik: number | null }
}

const INFO: Record<Mode, { nama: string; ikon: NamaIkon; ringkas: string }> = {
  normal: { nama: 'Normal', ikon: 'jam', ringkas: 'Try out berwaktu, dinilai di akhir' },
  praktis: { nama: 'Praktis', ikon: 'buku', ringkas: 'Tanpa waktu, kunci langsung terlihat' },
  endless: { nama: 'Endless', ikon: 'tanpaBatas', ringkas: 'Soal terus berputar tanpa akhir' },
}

/** Pilihan mode di pratinjau ujian. Mode terpilih ikut tercatat di alamat halaman supaya tetap sama setelah dimuat ulang. */
export function PilihMode(p: Props) {
  const [mode, setMode] = useState<Mode>(p.awal)
  const { normal: n, endless: e } = p

  function pilih(m: Mode) {
    setMode(m)
    window.history.replaceState(null, '', `?mode=${m}`)
  }

  const statistik: Record<Mode, [string, string]> = {
    normal: [`${n.perTes} soal · ${n.durasi}`, n.terbaik === null ? 'Belum pernah dikerjakan' : `Nilai terbaik ${n.terbaik}`],
    praktis: [`${p.berkunci} soal · tanpa batas waktu`, 'Tidak dinilai'],
    endless: [`${e.detik} detik per soal`, e.terbaik === null ? 'Belum pernah dimainkan' : `Terbaik ${e.terbaik} benar dalam satu sesi`],
  }

  const simbol = p.papanSimbol && <li>Soal isian dilengkapi tombol simbol seperti ² √ π ≤ ≥.</li>
  const terkunci = n.aktif && (
    <p className="pesan pesan-info">
      <Ikon n="info" /> Mode ini terkunci selama try out Normal percobaan ke-{n.aktif.nomor} masih berjalan, supaya kunci jawaban tidak terbuka saat
      try out. Selesaikan dulu try out itu.
    </p>
  )
  const lanjutNormal = n.aktif && (
    <Link href={`/tes/${n.aktif.id}`} className="btn btn-primer">
      Lanjutkan percobaan ke-{n.aktif.nomor}
    </Link>
  )

  const rincian: Record<Mode, { aturan: ReactNode; aksi: ReactNode }> = {
    normal: {
      aturan: (
        <>
          <li>
            {n.perTes} soal diambil acak dari {p.berkunci} soal di bank ini. Soal yang belum pernah kamu temui didahulukan, lalu soal yang terakhir
            salah atau kosong.
          </li>
          <li>Waktu {n.durasi} mulai berjalan saat tes dibuka dan terus berjalan walau kamu keluar. Jawaban tersimpan otomatis.</li>
          <li>Kunci dan pembahasan terlihat setelah jawaban dikumpulkan. Try out yang minimal separuh soalnya dijawab masuk peringkat.</li>
          {simbol}
        </>
      ),
      aksi: (
        <>
          {lanjutNormal ?? <MulaiTes bankId={p.bankId} label={n.jumlah ? `Mulai percobaan ke-${n.nomorBerikutnya}` : 'Mulai tes'} />}
          {n.terakhirId && (
            <Link href={`/hasil/${n.terakhirId}`} className="btn btn-sekunder">
              Review percobaan terakhir
            </Link>
          )}
        </>
      ),
    },
    praktis: {
      aturan: (
        <>
          <li>Semua {p.berkunci} soal ditampilkan satu per satu dengan urutan acak, tanpa batas waktu.</li>
          <li>
            Tekan Periksa jawaban untuk langsung melihat benar atau salah, kunci, dan pembahasannya. Belum tahu jawabannya? Tekan Lihat jawaban.
          </li>
          <li>Tidak dinilai dan tidak masuk peringkat. Progres tidak disimpan setelah halaman ditutup.</li>
          {simbol}
        </>
      ),
      aksi: n.aktif ? (
        <>
          {terkunci}
          {lanjutNormal}
        </>
      ) : (
        <Link href={`/latihan/${p.bankId}`} className="btn btn-primer">
          Mulai Praktis
        </Link>
      ),
    },
    endless: {
      aturan: (
        <>
          <li>Semua soal berkunci diputar acak tanpa ujung. Setelah semuanya muncul, soal diacak lagi untuk putaran berikutnya.</li>
          <li>Tiap soal diberi waktu {e.detik} detik. Kunci dan pembahasan terlihat setelah setiap soal.</li>
          <li>
            Sesi berjalan terus sampai kamu menekan Akhiri sesi. Jumlah soal yang terjawab benar dalam satu sesi, termasuk soal yang muncul berulang,
            masuk peringkat Endless bank soal ini.
          </li>
          <li>Keluar di tengah soal tidak menghentikan waktunya; soal yang waktunya habis tidak dihitung.</li>
          {simbol}
        </>
      ),
      aksi: !e.tersedia ? (
        <p className="redup">Mode Endless sedang disiapkan. Coba lagi nanti.</p>
      ) : e.aktif ? (
        <Link href={`/endless/${e.aktif.id}`} className="btn btn-primer">
          Lanjutkan sesi · {e.aktif.skor} benar dari {e.aktif.dijawab}
        </Link>
      ) : n.aktif ? (
        <>
          {terkunci}
          {lanjutNormal}
        </>
      ) : (
        <>
          <MulaiTes bankId={p.bankId} endless label="Mulai Endless" />
          <Link href={`/peringkat?mode=endless&bank=${p.bankId}`} className="btn btn-sekunder">
            Peringkat Endless
          </Link>
        </>
      ),
    },
  }

  return (
    <>
      <fieldset className="pilih-mode">
        <legend className="label">Pilih mode</legend>
        {MODE.map((m) => (
          <label key={m} className="kartu-mode">
            <input type="radio" name="mode" value={m} checked={mode === m} onChange={() => pilih(m)} className="sr-only" />
            <span className="ikon-mode">
              <Ikon n={INFO[m].ikon} />
            </span>
            <b>{INFO[m].nama}</b>
            <span className="kecil redup">{INFO[m].ringkas}</span>
            <span className="statistik-mode kecil">
              {statistik[m][0]}
              <br />
              {statistik[m][1]}
            </span>
          </label>
        ))}
      </fieldset>
      <div className="rincian-mode">
        <h2 className="sr-only">Aturan mode {INFO[mode].nama}</h2>
        <ul className="petunjuk">{rincian[mode].aturan}</ul>
        <div className="deret-tombol">
          {p.berkunci > 0 ? rincian[mode].aksi : <p className="redup">Bank soal ini belum punya soal berkunci. Coba lagi nanti.</p>}
        </div>
      </div>
    </>
  )
}
