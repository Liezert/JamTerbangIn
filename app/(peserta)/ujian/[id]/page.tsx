import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { MulaiTes } from '@/components/Form'
import { db, pasti, semua } from '@/lib/db'
import { durasi } from '@/lib/format'
import { POLA_UUID, ringkas, selesaikanKedaluwarsa, type Bank, type Percobaan } from '@/lib/percobaan'
import { relawanBank } from '@/lib/relawan-server'
import { halamanUntuk } from '@/lib/sesi'

export const metadata: Metadata = { title: 'Pratinjau ujian' }

export default async function PratinjauUjian({ params }: PageProps<'/ujian/[id]'>) {
  const s = await halamanUntuk('peserta')
  const { id } = await params
  if (!POLA_UUID.test(id)) notFound()
  await selesaikanKedaluwarsa(s.id)
  const bank = pasti(await db().from('banks').select('*').eq('id', id).maybeSingle<Bank>())
  if (!bank || bank.status !== 'siap') notFound()
  const [{ count: berkunci }, percobaan, relawan] = await Promise.all([
    db().from('questions').select('id', { count: 'exact', head: true }).eq('bank_id', id).eq('punya_kunci', true),
    semua<Percobaan>((a, b) =>
      db().from('attempts').select('id,bank_id,nomor_percobaan,mulai_at,batas_at,selesai_at,nilai').eq('user_id', s.id).eq('bank_id', id).order('mulai_at').range(a, b),
    ),
    relawanBank(id),
  ])
  const r = ringkas(percobaan)
  const perTes = Math.min(bank.jumlah_soal_per_tes, berkunci ?? 0)

  return (
    <>
      <nav className="remah" aria-label="Remah roti">
        <Link href="/beranda">Beranda</Link>
        <span aria-hidden="true">/</span>
        <span>{bank.judul}</span>
      </nav>

      <section className="kartu kartu-isi" aria-labelledby="judul-ujian">
        <div>
          <h1 id="judul-ujian" style={{ fontSize: 28, fontWeight: 800 }}>
            {bank.judul}
          </h1>
          {bank.mapel && bank.mapel !== bank.judul && <p className="redup">{bank.mapel}</p>}
        </div>
        <div className="angka4">
          <div>
            <b>{perTes}</b>
            <span>Soal per tes</span>
          </div>
          <div>
            <b>{durasi(bank.durasi_menit)}</b>
            <span>Durasi</span>
          </div>
          <div>
            <b>{r.jumlah}</b>
            <span>Percobaanmu</span>
          </div>
          <div>
            <b>{r.terbaik ?? '-'}</b>
            <span>Nilai terbaikmu</span>
          </div>
        </div>
        <ul className="petunjuk">
          <li>
            Soal diambil acak dari {berkunci ?? 0} soal di bank ini. Soal yang belum pernah kamu temui didahulukan, lalu soal yang terakhir salah
            atau kosong.
          </li>
          <li>Waktu mulai berjalan saat tes dibuka dan terus berjalan walau kamu keluar. Jawaban tersimpan otomatis.</li>
          <li>Kunci dan pembahasan terlihat setelah jawaban dikumpulkan.</li>
          {bank.papan_simbol && <li>Soal isian dilengkapi tombol simbol seperti ² √ π ≤ ≥.</li>}
        </ul>
        <div className="deret-tombol">
          {r.aktif ? (
            <Link href={`/tes/${r.aktif.id}`} className="btn btn-primer">
              Lanjutkan percobaan ke-{r.aktif.nomor_percobaan}
            </Link>
          ) : perTes > 0 ? (
            <MulaiTes bankId={bank.id} label={r.jumlah ? `Mulai percobaan ke-${r.nomorBerikutnya}` : 'Mulai tes'} />
          ) : (
            <p className="redup">Bank soal ini belum punya soal berkunci. Coba lagi nanti.</p>
          )}
          {r.terakhir && (
            <Link href={`/hasil/${r.terakhir.id}`} className="btn btn-sekunder">
              Review percobaan terakhir
            </Link>
          )}
        </div>
      </section>

      {relawan.length > 0 && (
        <section className="kartu kartu-isi" aria-labelledby="judul-relawan">
          <div>
            <h2 id="judul-relawan" style={{ fontSize: 18 }}>
              Relawan penyusun soal
            </h2>
            <p className="redup kecil">Bahan soal di ujian ini disusun dari kiriman mereka. Terima kasih.</p>
          </div>
          <ul className="relawan">
            {relawan.map((v) => (
              <li key={v.username}>
                <Link href={`/profil/${v.username}`}>
                  <span className="avatar" aria-hidden="true">
                    {v.username[0]}
                  </span>
                  {v.username}
                  <span className="kecil redup">{v.jumlah} berkas</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
