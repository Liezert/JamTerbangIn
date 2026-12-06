import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { MulaiTes } from '@/components/Form'
import { Endless } from '@/components/Latihan'
import { Wordmark } from '@/components/Shell'
import { db, pasti } from '@/lib/db'
import { keadaanDari, muatPeringkatEndless, muatPermainan, normalBerjalan, permainanMilik, publikAcak, umpanDari } from '@/lib/endless-server'
import { halamanUntuk } from '@/lib/sesi'

export const metadata: Metadata = { title: 'Mode Endless' }

export default async function HalamanEndless({ params }: PageProps<'/endless/[id]'>) {
  const s = await halamanUntuk('peserta')
  const { id } = await params
  const awal = await permainanMilik(id, s.id)
  if (!awal) notFound()
  const [m, bank] = await Promise.all([
    muatPermainan(awal),
    db()
      .from('banks')
      .select('id,judul,papan_simbol')
      .eq('id', awal.bank_id)
      .single()
      .then((r) => pasti<{ id: string; judul: string; papan_simbol: boolean }>(r)),
  ])
  const { p } = m

  if (!p.selesai_at || m.habis) {
    // Soal yang waktunya habis saat ditinggal ditampilkan dulu beserta kuncinya, seperti saat waktu habis di layar.
    // Tidak ditampilkan selama try out Normal di bank ini berjalan, supaya kuncinya tidak bisa dicontek.
    const lalu =
      m.habis && !(await normalBerjalan(s.id, bank.id)) ? { soal: publikAcak(m.habis), jawaban: null, umpan: umpanDari(m.habis, 'habis') } : null
    return (
      <Endless
        id={p.id}
        judul={bank.judul}
        bankId={bank.id}
        papanSimbol={bank.papan_simbol}
        detik={p.detik_per_soal}
        awal={keadaanDari(p, m.soal)}
        lalu={lalu}
      />
    )
  }

  const daftar = (await muatPeringkatEndless(bank.id)) ?? []
  const saya = daftar.find((r) => r.user_id === s.id)
  const rekorBaru = p.skor > 0 && saya?.tercapai === p.skor_at
  return (
    <div className="tes">
      <header className="tes-atas">
        <Wordmark />
        <div className="tes-judul">
          <b>{bank.judul}</b>
          <span>Endless</span>
        </div>
        <Link href="/beranda" className="btn btn-sekunder" style={{ marginLeft: 'auto' }}>
          Beranda
        </Link>
      </header>
      <main className="latihan-isi">
        <section className="kartu kartu-isi" aria-labelledby="judul-akhir">
          <h1 id="judul-akhir" style={{ fontSize: 24, fontWeight: 800 }}>
            Sesi selesai
          </h1>
          <p className="skor-besar">
            {p.skor}
            <small>benar dari {p.dijawab} soal</small>
          </p>
          <p>
            {rekorBaru ? 'Rekor barumu di bank ini. ' : saya ? `Rekormu di bank ini ${saya.skor} benar dalam satu sesi. ` : ''}
            {saya
              ? `Peringkat ${saya.peringkat} dari ${daftar.length} peserta di Endless ${bank.judul}.`
              : 'Jawab minimal satu soal dengan benar untuk masuk peringkat Endless.'}
          </p>
          <p className="redup kecil">
            Putaran ke-{p.putaran} · {p.detik_per_soal} detik per soal
          </p>
          <div className="deret-tombol">
            <MulaiTes bankId={bank.id} endless label="Main lagi" />
            <Link href={`/peringkat?mode=endless&bank=${bank.id}`} className="btn btn-sekunder">
              Peringkat Endless
            </Link>
            <Link href={`/ujian/${bank.id}`} className="btn btn-hantu">
              Pilih mode lain
            </Link>
          </div>
        </section>
      </main>
    </div>
  )
}
