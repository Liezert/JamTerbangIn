import type { Metadata } from 'next'
import Link from 'next/link'
import { db, pasti, semua } from '@/lib/db'
import { durasi, tanggalJam } from '@/lib/format'
import { lamaMenit, ringkas, selesaikanKedaluwarsa, type Percobaan } from '@/lib/percobaan'
import { halamanUntuk } from '@/lib/sesi'

export const metadata: Metadata = { title: 'Riwayat' }

export default async function Riwayat() {
  const s = await halamanUntuk('peserta')
  await selesaikanKedaluwarsa(s.id)
  const percobaan = await semua<Percobaan>((a, b) =>
    db().from('attempts').select('*').eq('user_id', s.id).order('mulai_at', { ascending: false }).range(a, b),
  )
  const idBank = [...new Set(percobaan.map((a) => a.bank_id))]
  const banks = idBank.length
    ? pasti<{ id: string; judul: string }[]>(await db().from('banks').select('id,judul').in('id', idBank))
    : []
  const judul = new Map(banks.map((b) => [b.id, b.judul]))

  return (
    <>
      <div className="kepala">
        <div>
          <h1>Riwayat</h1>
          <p>Semua percobaanmu, dikelompokkan per bank soal.</p>
        </div>
      </div>
      {idBank.length === 0 && (
        <div className="kartu kosong">
          <h2>Belum ada percobaan</h2>
          <p>Riwayat muncul setelah kamu mengerjakan tes pertama. Pilih ujian di Beranda untuk mulai.</p>
          <Link href="/beranda" className="btn btn-primer">
            Ke Beranda
          </Link>
        </div>
      )}
      {idBank.map((id) => {
        const daftar = percobaan.filter((a) => a.bank_id === id)
        const r = ringkas(daftar)
        return (
          <section className="kartu" key={id} aria-labelledby={`bank-${id}`}>
            <div className="daftar-judul" style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 24px', alignItems: 'baseline' }}>
              <h2 id={`bank-${id}`} style={{ fontSize: 18, flex: 1 }}>
                {judul.get(id) ?? 'Bank soal'}
              </h2>
              <span className="kecil redup">
                Terbaik {r.terbaik ?? '-'} · {r.jumlah} percobaan · jam terbang {durasi(r.menit)}
              </span>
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
                        {a.selesai_at ? (
                          <Link href={`/hasil/${a.id}`} className="btn btn-hantu">
                            Lihat hasil
                          </Link>
                        ) : (
                          <Link href={`/tes/${a.id}`} className="btn btn-hantu">
                            Lanjutkan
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
  )
}
