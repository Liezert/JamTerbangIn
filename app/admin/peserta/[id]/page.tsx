import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ChipStatus } from '@/components/admin/DaftarBank'
import { Avatar } from '@/components/Avatar'
import { Kirim } from '@/components/Form'
import { Ikon } from '@/components/Ikon'
import { JejakSoal } from '@/components/JejakSoal'
import { hapusFotoPeserta } from '@/lib/aksi-admin'
import { db, pasti, semua } from '@/lib/db'
import { petaFoto } from '@/lib/foto'
import { durasi, kini, relatif, tanggal, tanggalJam } from '@/lib/format'
import { lamaMenit, POLA_UUID, ringkas, riwayatTerakhir, selesaikanKedaluwarsa, type Percobaan } from '@/lib/percobaan'
import { halamanUntuk } from '@/lib/sesi'

export const metadata: Metadata = { title: 'Progres peserta' }

type Akun = { id: string; username: string; created_at: string }
type BankSingkat = { id: string; judul: string; status: 'draf' | 'siap' }

export default async function ProgresPeserta({ params }: PageProps<'/admin/peserta/[id]'>) {
  await halamanUntuk('admin')
  const { id } = await params
  if (!POLA_UUID.test(id)) notFound()
  const akun = pasti<Akun | null>(await db().from('users').select('id,username,created_at').eq('id', id).eq('role', 'peserta').maybeSingle())
  if (!akun) notFound()

  // Percobaan yang waktunya habis dikumpulkan dulu, sama seperti saat peserta membuka Beranda.
  await selesaikanKedaluwarsa(akun.id)
  const percobaan = await semua<Percobaan>((a, b) =>
    db().from('attempts').select('*').eq('user_id', akun.id).order('mulai_at', { ascending: false }).range(a, b),
  )
  const idBank = [...new Set(percobaan.map((a) => a.bank_id))]
  const banks = idBank.length ? pasti<BankSingkat[]>(await db().from('banks').select('id,judul,status').in('id', idBank)) : []
  const petaBank = new Map(banks.map((b) => [b.id, b]))

  const perBank = await Promise.all(
    idBank.map(async (bankId) => {
      const daftar = percobaan.filter((a) => a.bank_id === bankId)
      const [soal, riwayat] = await Promise.all([
        semua<{ id: string }>((a, b) =>
          db().from('questions').select('id').eq('bank_id', bankId).eq('punya_kunci', true).order('urutan').order('id').range(a, b),
        ),
        riwayatTerakhir(akun.id, bankId),
      ])
      return { bank: petaBank.get(bankId), daftar, r: ringkas(daftar), jejak: soal.map((q) => ({ id: q.id, hasil: riwayat.get(q.id) })) }
    }),
  )

  const terbaik = perBank.flatMap((p) => (p.r.terbaik === null ? [] : [p.r.terbaik]))
  const rataTerbaik = terbaik.length ? Math.round(terbaik.reduce((t, n) => t + n, 0) / terbaik.length) : null
  const selesai = perBank.reduce((t, p) => t + p.r.jumlah, 0)
  const menit = perBank.reduce((t, p) => t + p.r.menit, 0)
  const terakhirAktif = percobaan[0]?.mulai_at
  const foto = (await petaFoto()).get(akun.id)

  return (
    <>
      <nav className="remah" aria-label="Remah roti">
        <Link href="/admin/peserta">Peserta</Link>
        <span aria-hidden="true">/</span>
        <span>{akun.username}</span>
      </nav>
      <div className="kepala">
        <div className="profil-identitas">
          <Avatar nama={akun.username} foto={foto} besar />
          <div>
            <h1>{akun.username}</h1>
            <p>
              Terdaftar {tanggal(akun.created_at)} ·{' '}
              {terakhirAktif ? `terakhir aktif ${relatif(terakhirAktif, kini())}` : 'belum pernah mengerjakan tes'}
            </p>
          </div>
        </div>
        {foto && (
          <form action={hapusFotoPeserta.bind(null, akun.id)}>
            <Kirim className="btn btn-sekunder" menunggu="Menghapus…">
              Hapus foto profil
            </Kirim>
          </form>
        )}
      </div>

      {perBank.length === 0 ? (
        <div className="kartu kosong">
          <h2>Belum ada percobaan</h2>
          <p>Progres muncul setelah {akun.username} mengerjakan tes pertama dari bank soal yang sudah Siap.</p>
        </div>
      ) : (
        <>
          <section className="kartu kartu-isi" aria-label="Ringkasan progres">
            <div className="angka4">
              <div>
                <b>{perBank.length}</b>
                <span>Bank dikerjakan</span>
              </div>
              <div>
                <b>{selesai}</b>
                <span>Percobaan selesai</span>
              </div>
              <div>
                <b>{rataTerbaik ?? '-'}</b>
                <span>Rata-rata nilai terbaik</span>
              </div>
              <div>
                <b>{durasi(menit)}</b>
                <span>Jam terbang</span>
              </div>
            </div>
          </section>

          {perBank.map(({ bank, daftar, r, jejak }) => {
            const bankId = daftar[0].bank_id
            return (
              <section className="kartu" key={bankId} aria-labelledby={`bank-${bankId}`}>
                <div className="kartu-isi">
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
                    <h2 id={`bank-${bankId}`} style={{ fontSize: 18, flex: 1 }}>
                      {bank?.judul ?? 'Bank soal'}
                    </h2>
                    {bank && <ChipStatus status={bank.status} tanpaKunci={0} />}
                  </div>
                  <div className="angka4">
                    <div>
                      <b>{r.terbaik ?? '-'}</b>
                      <span>Nilai terbaik</span>
                    </div>
                    <div>
                      <b>{r.terakhir?.nilai ?? '-'}</b>
                      <span>Nilai terakhir</span>
                    </div>
                    <div>
                      <b>{r.jumlah}</b>
                      <span>Percobaan selesai</span>
                    </div>
                    <div>
                      <b>{durasi(r.menit)}</b>
                      <span>Jam terbang</span>
                    </div>
                  </div>
                  {r.aktif && (
                    <div className="pesan">
                      <Ikon n="jam" /> Sedang mengerjakan percobaan ke-{r.aktif.nomor_percobaan}. Waktunya habis {tanggalJam(r.aktif.batas_at)}.
                    </div>
                  )}
                  <JejakSoal jejak={jejak} />
                </div>
                <div className="gulir">
                  <table className="tabel">
                    <thead>
                      <tr>
                        <th scope="col">Percobaan</th>
                        <th scope="col">Mulai</th>
                        <th scope="col">Nilai</th>
                        <th scope="col">Benar / salah / kosong</th>
                        <th scope="col">Lama</th>
                        <th scope="col">
                          <span className="sr-only">Aksi</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {daftar.map((a) => (
                        <tr key={a.id}>
                          <td>Ke-{a.nomor_percobaan}</td>
                          <td className="mono">{tanggalJam(a.mulai_at)}</td>
                          <td className="mono" style={{ fontWeight: 600 }}>
                            {a.selesai_at ? a.nilai : <span className="chip chip-aktif">Berjalan</span>}
                          </td>
                          <td className="mono">{a.selesai_at ? `${a.benar} / ${a.salah} / ${a.kosong}` : '-'}</td>
                          <td className="mono">{a.selesai_at ? durasi(lamaMenit(a)) : '-'}</td>
                          <td className="aksi">
                            {a.selesai_at && (
                              <Link href={`/admin/peserta/${akun.id}/hasil/${a.id}`} className="btn btn-hantu">
                                Lihat jawaban
                              </Link>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )
          })}
        </>
      )}
    </>
  )
}
