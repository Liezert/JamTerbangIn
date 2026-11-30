import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { db, pasti } from '@/lib/db'
import { durasi, kini, lamaMenit, relatif, tanggal, tanggalJam } from '@/lib/format'
import { POLA_USERNAME } from '@/lib/peran'
import { selesaikanKedaluwarsa } from '@/lib/percobaan'
import { dihitung, pangkat, PANGKAT } from '@/lib/peringkat'
import { muatPeringkat } from '@/lib/peringkat-server'
import { kirimanDipakai } from '@/lib/relawan-server'
import { halamanUntuk } from '@/lib/sesi'

export async function generateMetadata({ params }: PageProps<'/profil/[username]'>): Promise<Metadata> {
  return { title: `Profil ${(await params).username}` }
}

type BankSingkat = { id: string; judul: string; mapel: string }

export default async function Profil({ params }: PageProps<'/profil/[username]'>) {
  const s = await halamanUntuk('peserta')
  const { username } = await params
  if (!POLA_USERNAME.test(username)) notFound()
  const akun = pasti<{ id: string; username: string; created_at: string } | null>(
    await db().from('users').select('id,username,created_at').eq('username', username).eq('role', 'peserta').maybeSingle(),
  )
  if (!akun) notFound()
  const milikSendiri = akun.id === s.id
  if (milikSendiri) await selesaikanKedaluwarsa(s.id)

  const [{ daftar, percobaan }, dipakai] = await Promise.all([muatPeringkat(), kirimanDipakai(akun.id)])
  const tes = percobaan
    .filter((a) => a.user_id === akun.id && dihitung(a))
    .sort((a, b) => a.selesai_at!.localeCompare(b.selesai_at!))
  const posisi = daftar.find((r) => r.user_id === akun.id)
  const idBank = [...new Set(tes.map((a) => a.bank_id))]
  const banks = idBank.length ? pasti<BankSingkat[]>(await db().from('banks').select('id,judul,mapel').in('id', idBank)) : []
  const petaBank = new Map(banks.map((b) => [b.id, b]))

  const jumlah = tes.length
  const pkt = pangkat(jumlah)
  const mulaiPangkat = PANGKAT.find((p) => p.nama === pkt.nama)!.mulai
  const kemajuan = pkt.berikut ? Math.round(((jumlah - mulaiPangkat) / (jumlah - mulaiPangkat + pkt.berikut.kurang)) * 100) : 100
  const terakhir = tes.at(-1)

  const perBank = idBank
    .map((id) => {
      const d = tes.filter((a) => a.bank_id === id)
      const nilai = d.map((a) => a.nilai ?? 0)
      return {
        bank: petaBank.get(id),
        id,
        d,
        terbaik: Math.max(...nilai),
        rata: Math.round(nilai.reduce((t, n) => t + n, 0) / nilai.length),
        terakhir: nilai.at(-1)!,
        selesaiTerakhir: d.at(-1)!.selesai_at!,
      }
    })
    .sort((a, b) => b.d.length - a.d.length || b.selesaiTerakhir.localeCompare(a.selesaiTerakhir))

  return (
    <>
      <nav className="remah" aria-label="Remah roti">
        <Link href="/peringkat">Peringkat</Link>
        <span aria-hidden="true">/</span>
        <span>{akun.username}</span>
      </nav>

      <section className="kartu kartu-isi profil-kepala" aria-labelledby="nama-profil">
        <div className="profil-identitas">
          <span className="avatar avatar-besar" aria-hidden="true">
            {akun.username[0]}
          </span>
          <div style={{ minWidth: 0 }}>
            <h1 id="nama-profil">{akun.username}</h1>
            {dipakai > 0 && (
              <span className="chip chip-aktif" style={{ marginBottom: 4 }}>
                Relawan soal · {dipakai} berkas dipakai
              </span>
            )}
            <p className="redup kecil">
              Bergabung {tanggal(akun.created_at)}
              {terakhir ? ` · latihan terakhir ${relatif(terakhir.selesai_at!, kini())}` : ''}
              {milikSendiri ? ' · ini profilmu' : ''}
            </p>
          </div>
        </div>
        <div className="pangkat">
          <div className="pangkat-baris">
            <b>{pkt.nama}</b>
            <span className="kecil redup">{pkt.berikut ? `${pkt.berikut.kurang} try out lagi menuju ${pkt.berikut.nama}` : 'Pangkat tertinggi'}</span>
          </div>
          <div
            className="bilah-pangkat"
            role="progressbar"
            aria-label={pkt.berikut ? `Kemajuan menuju ${pkt.berikut.nama}` : 'Pangkat tertinggi tercapai'}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={kemajuan}
          >
            <i style={{ width: `${kemajuan}%` }} />
          </div>
          <ol className="tangga-pangkat" aria-label="Urutan pangkat">
            {PANGKAT.map((p) => (
              <li key={p.nama} aria-current={p.nama === pkt.nama ? 'step' : undefined}>
                {p.nama}
                <span className="mono">{p.mulai}+</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="kartu kartu-isi" aria-label="Ringkasan">
        <div className="angka4">
          <div>
            <b>{posisi ? `#${posisi.peringkat}` : '-'}</b>
            <span>Peringkat dari {daftar.length}</span>
          </div>
          <div>
            <b>{jumlah}</b>
            <span>Try out</span>
          </div>
          <div>
            <b>{durasi(tes.reduce((t, a) => t + lamaMenit(a), 0))}</b>
            <span>Jam terbang</span>
          </div>
          <div>
            <b>{perBank.length}</b>
            <span>Ujian diikuti</span>
          </div>
        </div>
      </section>

      {jumlah === 0 ? (
        <div className="kartu kosong">
          <h2>Belum ada try out</h2>
          <p>
            {milikSendiri
              ? 'Rekap muncul setelah kamu mengumpulkan try out dengan minimal separuh soal dijawab.'
              : `${akun.username} belum mengumpulkan try out yang dihitung.`}
          </p>
          {milikSendiri && (
            <Link href="/beranda" className="btn btn-primer">
              Pilih ujian
            </Link>
          )}
        </div>
      ) : (
        <>
          <h2 className="judul-bagian">Rekap per ujian</h2>
          <div className="rekap-ujian">
            {perBank.map((p) => {
              const grafik = p.d.slice(-10)
              return (
                <section key={p.id} className="kartu kartu-isi" aria-labelledby={`ujian-${p.id}`}>
                  <div>
                    <h3 id={`ujian-${p.id}`} style={{ fontSize: 17 }}>
                      {p.bank?.judul ?? 'Bank soal yang sudah dihapus'}
                    </h3>
                    {p.bank?.mapel && p.bank.mapel !== p.bank.judul && <p className="kecil redup">{p.bank.mapel}</p>}
                  </div>
                  <div className="angka4">
                    <div>
                      <b>{p.d.length}</b>
                      <span>Try out</span>
                    </div>
                    <div>
                      <b>{p.terbaik}</b>
                      <span>Nilai terbaik</span>
                    </div>
                    <div>
                      <b>{p.rata}</b>
                      <span>Rata-rata</span>
                    </div>
                    <div>
                      <b>{p.terakhir}</b>
                      <span>Nilai terakhir</span>
                    </div>
                  </div>
                  <div
                    className="grafik grafik-kecil"
                    role="img"
                    aria-label={`Nilai ${grafik.length} try out terakhir: ${grafik.map((g) => `ke-${g.nomor_percobaan} ${g.nilai}`).join(', ')}`}
                  >
                    {grafik.map((g) => (
                      <div key={g.id} className={`batang ${g === p.d.at(-1) ? 'ini' : ''}`}>
                        <span className="mono">{g.nilai}</span>
                        <i style={{ height: `${Math.max(2, g.nilai ?? 0) * 0.75}%` }} />
                      </div>
                    ))}
                  </div>
                  <div className="label-batang mono" aria-hidden="true">
                    {grafik.map((g) => (
                      <span key={g.id}>{g.nomor_percobaan}</span>
                    ))}
                  </div>
                  <p className="kecil redup" aria-hidden="true" style={{ marginTop: -8 }}>
                    Nomor try out. Batang biru adalah try out terakhir.
                  </p>
                </section>
              )
            })}
          </div>

          <section className="kartu" aria-labelledby="judul-terakhir">
            <h2 id="judul-terakhir" className="daftar-judul">
              Try out terakhir
            </h2>
            <div className="gulir">
              <table className="tabel">
                <thead>
                  <tr>
                    <th scope="col">Selesai</th>
                    <th scope="col">Ujian</th>
                    <th scope="col">Nilai</th>
                    <th scope="col">Benar / salah / kosong</th>
                    <th scope="col">Lama</th>
                    {milikSendiri && (
                      <th scope="col">
                        <span className="sr-only">Aksi</span>
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {[...tes]
                    .reverse()
                    .slice(0, 10)
                    .map((a) => (
                      <tr key={a.id}>
                        <td className="mono">{tanggalJam(a.selesai_at!)}</td>
                        <td className="sebaris">
                          {petaBank.get(a.bank_id)?.judul ?? 'Bank soal'} · ke-{a.nomor_percobaan}
                        </td>
                        <td className="mono" style={{ fontWeight: 600 }}>
                          {a.nilai}
                        </td>
                        <td className="mono">
                          {a.benar} / {a.salah} / {a.kosong}
                        </td>
                        <td className="mono">{durasi(lamaMenit(a))}</td>
                        {milikSendiri && (
                          <td className="aksi">
                            <Link href={`/hasil/${a.id}`} className="btn btn-hantu">
                              Review
                            </Link>
                          </td>
                        )}
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
      <p className="catatan">Hanya try out yang dikumpulkan dengan minimal separuh soal dijawab yang dihitung di profil dan peringkat.</p>
    </>
  )
}
