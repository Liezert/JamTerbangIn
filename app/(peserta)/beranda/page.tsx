import type { Metadata } from 'next'
import Link from 'next/link'
import { JejakSoal } from '@/components/JejakSoal'
import { db, pasti, semua } from '@/lib/db'
import { durasi } from '@/lib/format'
import { ringkas, riwayatTerakhir, selesaikanKedaluwarsa, type Percobaan } from '@/lib/percobaan'
import { STATUS_RENCANA } from '@/lib/relawan'
import { rencanaBerjalan } from '@/lib/relawan-server'
import { halamanUntuk } from '@/lib/sesi'
import type { Hasil } from '@/lib/soal'

export const metadata: Metadata = { title: 'Beranda' }

type BankSiap = { id: string; judul: string; mapel: string; jumlah_soal_per_tes: number; jumlah_berkunci: number }
type Ringkasan = ReturnType<typeof ringkas<Percobaan>>

function TombolBank({ bank, r, kelas, pendek }: { bank: BankSiap; r: Ringkasan; kelas: string; pendek?: boolean }) {
  if (r.aktif)
    return (
      <Link href={`/tes/${r.aktif.id}`} className={kelas}>
        {pendek ? 'Lanjutkan' : `Lanjutkan percobaan ke-${r.aktif.nomor_percobaan}`}
      </Link>
    )
  // Sebelum mulai, peserta melihat pratinjau ujian (jumlah soal, durasi, relawan penyusun).
  return (
    <Link href={`/ujian/${bank.id}`} className={kelas}>
      {pendek || !r.jumlah ? 'Mulai tes' : `Mulai percobaan ke-${r.nomorBerikutnya}`}
    </Link>
  )
}

export default async function Beranda() {
  const s = await halamanUntuk('peserta')
  await selesaikanKedaluwarsa(s.id)
  const [banks, percobaan, segera] = await Promise.all([
    db()
      .from('bank_ringkas')
      .select('id,judul,mapel,jumlah_soal_per_tes,jumlah_berkunci')
      .eq('status', 'siap')
      .gt('jumlah_berkunci', 0)
      .order('judul')
      .then((r) => pasti<BankSiap[]>(r)),
    semua<Percobaan>((a, b) =>
      db()
        .from('attempts')
        .select('id,bank_id,nomor_percobaan,mulai_at,batas_at,selesai_at,nilai')
        .eq('user_id', s.id)
        .order('mulai_at')
        .range(a, b),
    ),
    rencanaBerjalan(),
  ])
  const perBank = new Map(banks.map((b) => [b.id, ringkas(percobaan.filter((a) => a.bank_id === b.id))]))
  const terakhir = [...percobaan].reverse().find((a) => perBank.has(a.bank_id))
  const sorot = terakhir ? banks.find((b) => b.id === terakhir.bank_id)! : null

  let jejak: { id: string; hasil?: Hasil }[] = []
  if (sorot) {
    const [soal, riwayat] = await Promise.all([
      semua<{ id: string }>((a, b) =>
        db().from('questions').select('id').eq('bank_id', sorot.id).eq('punya_kunci', true).order('urutan').order('id').range(a, b),
      ),
      riwayatTerakhir(s.id, sorot.id),
    ])
    jejak = soal.map((q) => ({ id: q.id, hasil: riwayat.get(q.id) }))
  }
  const belum = jejak.filter((j) => !j.hasil).length

  return (
    <>
      <div className="kepala">
        <div>
          <h1>Halo, {s.username}</h1>
          <p>{sorot ? 'Lanjutkan latihan terakhirmu, atau pilih ujian lain di bawah.' : 'Pilih ujian di bawah untuk mulai latihan pertamamu.'}</p>
        </div>
      </div>

      {sorot &&
        (() => {
          const r = perBank.get(sorot.id)!
          const perTes = Math.min(sorot.jumlah_soal_per_tes, sorot.jumlah_berkunci)
          return (
            <section className="kartu lanjut" aria-labelledby="judul-lanjut">
              <div className="lanjut-info">
                {r.aktif ? <span className="chip chip-aktif">Sedang dikerjakan</span> : <span className="chip chip-titik chip-siap">Siap dikerjakan</span>}
                <p className="redup" style={{ fontWeight: 600, fontSize: 14 }}>
                  Lanjutkan latihan
                </p>
                <h2 id="judul-lanjut">{sorot.judul}</h2>
                <p className="redup">
                  {sorot.jumlah_berkunci} soal di bank, {perTes} soal diacak tiap tes.{' '}
                  {belum > 0
                    ? `Percobaan berikutnya mendahulukan ${Math.min(belum, perTes)} soal yang belum pernah kamu temui.`
                    : 'Semua soal sudah pernah muncul. Percobaan berikutnya mendahulukan soal yang terakhir salah atau kosong.'}
                </p>
                <div className="statistik">
                  <div>
                    <b>{r.terbaik ?? '-'}</b>
                    <span>Nilai terbaik</span>
                  </div>
                  <div>
                    <b>{r.jumlah}</b>
                    <span>Percobaan</span>
                  </div>
                  <div>
                    <b>{durasi(r.menit)}</b>
                    <span>Jam terbang</span>
                  </div>
                </div>
                <div className="deret-tombol">
                  <TombolBank bank={sorot} r={r} kelas="btn btn-primer" />
                  {r.terakhir && (
                    <Link href={`/hasil/${r.terakhir.id}`} className="btn btn-hantu">
                      Lihat hasil terakhir
                    </Link>
                  )}
                </div>
              </div>
              <JejakSoal jejak={jejak} />
            </section>
          )
        })()}

      <section className="kartu" aria-labelledby="judul-tersedia">
        <h2 className="daftar-judul" id="judul-tersedia">
          Ujian tersedia
        </h2>
        {banks.length === 0 ? (
          <div className="kosong" style={{ borderTop: '1px solid var(--line)' }}>
            <h3>Belum ada ujian yang siap</h3>
            <p>Admin belum menandai bank soal mana pun sebagai Siap. Coba buka lagi halaman ini nanti.</p>
          </div>
        ) : (
          banks.map((b) => {
            const r = perBank.get(b.id)!
            return (
              <div className="baris" key={b.id}>
                <div className="baris-judul">
                  <b>{b.judul}</b>
                  <span>
                    {b.jumlah_berkunci} soal di bank{b.mapel ? ` · ${b.mapel}` : ''}
                  </span>
                </div>
                <div className="kolom-chip">
                  <span className="chip chip-titik chip-siap">Siap</span>
                </div>
                <div className="skor">
                  {r.terbaik === null ? (
                    <span className="redup">{r.aktif ? 'Sedang dikerjakan' : 'Belum dikerjakan'}</span>
                  ) : (
                    <>
                      <b>Terbaik {r.terbaik}</b>
                      <div className="bilah" aria-hidden="true">
                        <i style={{ width: `${r.terbaik}%` }} />
                      </div>
                    </>
                  )}
                </div>
                <TombolBank bank={b} r={r} kelas="btn btn-sekunder" pendek />
              </div>
            )
          })
        )}
      </section>

      {segera.length > 0 && (
        <section className="kartu" aria-labelledby="judul-segera">
          <h2 className="daftar-judul" id="judul-segera">
            Segera hadir
          </h2>
          <p className="redup" style={{ padding: '0 24px 16px', marginTop: -8 }}>
            Mata pelajaran yang sedang disiapkan. Punya soal latihan atau soal ujian lama? Kirimkan, dan namamu tampil sebagai relawan saat ujiannya
            terbit.
          </p>
          <ul className="daftar-segera">
            {segera.map((x) => (
              <li key={x.id}>
                <div>
                  <b>{x.judul}</b>
                  <span className="kecil redup" style={{ display: 'block' }}>
                    {STATUS_RENCANA[x.status]}
                  </span>
                </div>
                <Link href={`/segera/${x.id}`} className={x.status === 'dibuka' ? 'btn btn-sekunder' : 'btn btn-hantu'}>
                  {x.status === 'dibuka' ? 'Bantu kirim soal' : 'Lihat'}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
