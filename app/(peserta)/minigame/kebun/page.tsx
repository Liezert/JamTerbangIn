import type { Metadata } from 'next'
import Link from 'next/link'
import { Kebun } from '@/components/Kebun'
import { PapanMinigame } from '@/components/PapanMinigame'
import { petaFoto } from '@/lib/foto'
import { BIJI } from '@/lib/kebun'
import { kebunMilik, keadaanKebun, papanKebun, segarkanKebun } from '@/lib/minigame-server'
import { halamanUntuk } from '@/lib/sesi'

export const metadata: Metadata = { title: 'Kebun' }

export default async function HalamanKebun({ searchParams }: PageProps<'/minigame/kebun'>) {
  const s = await halamanUntuk('peserta')
  const { papan: pilih } = await searchParams
  const [awal, papan, foto] = await Promise.all([kebunMilik(s.id), papanKebun(BIJI.length), petaFoto()])
  if (!awal || !papan)
    return (
      <div className="kartu kosong">
        <h2>Kebun sedang disiapkan</h2>
        <p>Coba lagi nanti.</p>
      </div>
    )
  const m = await segarkanKebun(awal)
  const nomor = typeof pilih === 'string' && /^\d$/.test(pilih) && Number(pilih) < BIJI.length ? Number(pilih) : null
  const daftar = nomor === null ? papan.koin : papan.pohon[nomor]

  return (
    <>
      <div className="kepala">
        <div>
          <p className="kecil">
            <Link href="/minigame">Minigame</Link> /
          </p>
          <h1>Kebun</h1>
          <p>Siram pohonmu untuk membuka soal. Benar: pohon tumbuh. Salah atau waktu habis: tersambar petir dan tingginya kembali 0.</p>
        </div>
      </div>
      <Kebun userId={s.id} awal={keadaanKebun(m.k, m.t)} petirAwal={!!m.habis} papan={{ koin: papan.koin, pohon: papan.pohon }} />

      <h2 className="judul-bagian" id="peringkat">
        Peringkat Kebun
      </h2>
      <nav className="segmen" aria-label="Pilih papan peringkat Kebun">
        <Link href="/minigame/kebun#peringkat" aria-current={nomor === null ? 'page' : undefined}>
          Koin terbanyak
        </Link>
        {BIJI.map((b, i) => (
          <Link key={b.nama} href={`/minigame/kebun?papan=${i}#peringkat`} aria-current={nomor === i ? 'page' : undefined}>
            Pohon {b.nama}
          </Link>
        ))}
      </nav>
      <PapanMinigame
        daftar={daftar}
        satuan={nomor === null ? 'koin panen' : 'batang'}
        userId={s.id}
        foto={foto}
        label={nomor === null ? 'Peringkat koin terbanyak' : `Peringkat pohon ${BIJI[nomor].nama} tertinggi`}
        kosong={
          nomor === null ? 'Jual pohon pertamamu untuk masuk papan koin.' : `Tanam ${BIJI[nomor].nama} dan siram sampai tumbuh untuk masuk papan ini.`
        }
      />
      <p className="catatan">
        Papan koin menghitung semua koin dari panen, bukan sisa koin setelah belanja. Papan pohon mencatat pohon tertinggi yang pernah kamu tumbuhkan
        dari tiap biji, walau kemudian tersambar petir. Nilai sama diurutkan menurut siapa yang lebih dulu mencapainya.
      </p>
    </>
  )
}
