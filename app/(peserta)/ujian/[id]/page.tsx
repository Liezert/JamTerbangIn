import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Avatar } from '@/components/Avatar'
import { GrafikNilai } from '@/components/GrafikNilai'
import { PilihMode } from '@/components/PilihMode'
import { db, pasti, semua } from '@/lib/db'
import { DETIK_BAWAAN, MODE, type Mode } from '@/lib/endless'
import { muatPeringkatEndless, permainanAktif, skorTerbaik } from '@/lib/endless-server'
import { durasi, lamaMenit, tanggalJam } from '@/lib/format'
import { petaFoto } from '@/lib/foto'
import { POLA_UUID, ringkas, selesaikanKedaluwarsa, type Bank, type Percobaan } from '@/lib/percobaan'
import { muatPeringkat } from '@/lib/peringkat-server'
import { relawanBank } from '@/lib/relawan-server'
import { halamanUntuk } from '@/lib/sesi'

export const metadata: Metadata = { title: 'Pratinjau ujian' }

type BarisMini = { user_id: string; username: string; peringkat: number; angka: number }

/** Lima teratas, ditambah baris peserta ini jika posisinya di bawah lima besar. */
function PapanMini(p: { judul: string; satuan: string; baris: BarisMini[]; saya: string; foto: Map<string, string>; href: string; kosong: string }) {
  const atas = p.baris.slice(0, 5)
  const saya = p.baris.find((r) => r.user_id === p.saya)
  const tampil = saya && !atas.includes(saya) ? [...atas, saya] : atas
  return (
    <div className="papan-mini">
      <div className="papan-mini-kepala">
        <h3>{p.judul}</h3>
        <Link href={p.href} className="kecil">
          Lihat semua
        </Link>
      </div>
      {tampil.length === 0 ? (
        <p className="kecil redup">{p.kosong}</p>
      ) : (
        <ol>
          {tampil.map((r, i) => (
            <li key={r.user_id} className={`${r.user_id === p.saya ? 'saya' : ''} ${i === 5 ? 'pisah' : ''}`}>
              <span className="mono no-mini" aria-label={`Peringkat ${r.peringkat}`}>
                {r.peringkat}
              </span>
              <Avatar nama={r.username} foto={p.foto.get(r.user_id)} />
              <Link href={`/profil/${r.username}`} className="nama-mini">
                {r.username}
                {r.user_id === p.saya && <span className="redup"> · kamu</span>}
              </Link>
              <span className="angka-mini">
                <b className="mono">{r.angka}</b> {p.satuan}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

export default async function PratinjauUjian({ params, searchParams }: PageProps<'/ujian/[id]'>) {
  const s = await halamanUntuk('peserta')
  const { id } = await params
  const { mode } = await searchParams
  if (!POLA_UUID.test(id)) notFound()
  await selesaikanKedaluwarsa(s.id)
  const bank = pasti(await db().from('banks').select('*').eq('id', id).maybeSingle<Bank>())
  if (!bank || bank.status !== 'siap') notFound()
  const [{ count: berkunci }, percobaan, relawan, main, terbaikEndless, { daftar: peringkatTes }, peringkatEndless, foto] = await Promise.all([
    db().from('questions').select('id', { count: 'exact', head: true }).eq('bank_id', id).eq('punya_kunci', true),
    semua<Percobaan>((a, b) =>
      db()
        .from('attempts')
        .select('id,bank_id,nomor_percobaan,mulai_at,batas_at,selesai_at,nilai,benar,salah,kosong')
        .eq('user_id', s.id)
        .eq('bank_id', id)
        .order('mulai_at')
        .range(a, b),
    ),
    relawanBank(id),
    permainanAktif(s.id, id),
    skorTerbaik(s.id, id),
    muatPeringkat(id),
    muatPeringkatEndless(id),
    petaFoto(),
  ])
  const r = ringkas(percobaan)
  const perTes = Math.min(bank.jumlah_soal_per_tes, berkunci ?? 0)
  const awal: Mode = MODE.includes(mode as Mode) ? (mode as Mode) : 'normal'
  const nilai = r.selesai.map((a) => a.nilai ?? 0)
  const rata = nilai.length ? Math.round(nilai.reduce((t, n) => t + n, 0) / nilai.length) : null
  const terbaru = [...r.selesai].reverse().slice(0, 10)

  return (
    <>
      <nav className="remah" aria-label="Remah roti">
        <Link href="/beranda">Beranda</Link>
        <span aria-hidden="true">/</span>
        <span>{bank.judul}</span>
      </nav>

      <div className="pratinjau-ujian">
        <section className="kartu kartu-isi" aria-labelledby="judul-ujian">
          <div>
            <h1 id="judul-ujian" style={{ fontSize: 28, fontWeight: 800 }}>
              {bank.judul}
            </h1>
            {bank.mapel && bank.mapel !== bank.judul && <p className="redup">{bank.mapel}</p>}
          </div>
          <PilihMode
            bankId={bank.id}
            awal={awal}
            berkunci={berkunci ?? 0}
            papanSimbol={bank.papan_simbol}
            normal={{
              perTes,
              durasi: durasi(bank.durasi_menit),
              jumlah: r.jumlah,
              terbaik: r.terbaik,
              aktif: r.aktif ? { id: r.aktif.id, nomor: r.aktif.nomor_percobaan } : null,
              nomorBerikutnya: r.nomorBerikutnya,
              terakhirId: r.terakhir?.id ?? null,
            }}
            endless={{
              tersedia: main !== undefined,
              detik: bank.detik_per_soal ?? DETIK_BAWAAN,
              aktif: main ? { id: main.id, skor: main.skor, dijawab: main.dijawab } : null,
              terbaik: terbaikEndless ?? null,
            }}
          />
        </section>

        <aside className="samping-ujian">
          <section className="kartu kartu-isi" aria-labelledby="judul-peringkat-mini">
            <h2 id="judul-peringkat-mini" style={{ fontSize: 18 }}>
              Peringkat ujian ini
            </h2>
            <PapanMini
              judul="Try out"
              satuan="try out"
              baris={peringkatTes.map((x) => ({ ...x, angka: x.jumlah }))}
              saya={s.id}
              foto={foto}
              href={`/peringkat?bank=${bank.id}`}
              kosong="Belum ada peserta yang mengumpulkan try out di ujian ini."
            />
            <PapanMini
              judul="Endless"
              satuan="benar"
              baris={(peringkatEndless ?? []).map((x) => ({ ...x, angka: x.skor }))}
              saya={s.id}
              foto={foto}
              href={`/peringkat?mode=endless&bank=${bank.id}`}
              kosong="Belum ada peserta yang menjawab benar di mode Endless."
            />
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
                  <li key={v.user_id}>
                    <Link href={`/profil/${v.username}`}>
                      <Avatar nama={v.username} foto={foto.get(v.user_id)} />
                      {v.username}
                      <span className="kecil redup">{v.jumlah} berkas</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>

        <section className="kartu kartu-isi rekap-ujian-ini" aria-labelledby="judul-rekap">
          <h2 id="judul-rekap" style={{ fontSize: 18 }}>
            Rekapmu di ujian ini
          </h2>
          <div className="angka4">
            <div>
              <b>{r.jumlah}</b>
              <span>Percobaan selesai</span>
            </div>
            <div>
              <b>{r.terbaik ?? '-'}</b>
              <span>Nilai terbaik</span>
            </div>
            <div>
              <b>{rata ?? '-'}</b>
              <span>Rata-rata</span>
            </div>
            <div>
              <b>{terbaikEndless ?? '-'}</b>
              <span>Rekor Endless (benar)</span>
            </div>
          </div>
          {r.jumlah === 0 && !r.aktif ? (
            <p className="redup">
              Belum ada percobaan di ujian ini. Nilai dan riwayat tiap percobaan muncul di sini setelah kamu mengumpulkan try out.
            </p>
          ) : (
            <>
              {r.selesai.length > 1 && <GrafikNilai data={r.selesai.slice(-10)} />}
              <div className="gulir">
                <table className="tabel">
                  <thead>
                    <tr>
                      <th scope="col">Percobaan</th>
                      <th scope="col">Selesai</th>
                      <th scope="col">Nilai</th>
                      <th scope="col">Benar / salah / kosong</th>
                      <th scope="col">Lama</th>
                      <th scope="col">
                        <span className="sr-only">Aksi</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.aktif && (
                      <tr>
                        <td className="mono">ke-{r.aktif.nomor_percobaan}</td>
                        <td colSpan={4} className="redup">
                          Sedang berjalan
                        </td>
                        <td className="aksi">
                          <Link href={`/tes/${r.aktif.id}`} className="btn btn-hantu">
                            Lanjutkan
                          </Link>
                        </td>
                      </tr>
                    )}
                    {terbaru.map((a) => (
                      <tr key={a.id}>
                        <td className="mono">ke-{a.nomor_percobaan}</td>
                        <td className="mono">{tanggalJam(a.selesai_at!)}</td>
                        <td className="mono" style={{ fontWeight: 600 }}>
                          {a.nilai}
                          {a.nilai === r.terbaik && <span className="chip chip-titik chip-draf terbaik-chip">Terbaik</span>}
                        </td>
                        <td className="mono">
                          {a.benar} / {a.salah} / {a.kosong}
                        </td>
                        <td className="mono">{durasi(lamaMenit(a))}</td>
                        <td className="aksi">
                          <Link href={`/hasil/${a.id}`} className="btn btn-hantu">
                            Review
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {r.selesai.length > terbaru.length && (
                <Link href="/riwayat" className="kecil">
                  Lihat {r.selesai.length - terbaru.length} percobaan lebih lama di Riwayat
                </Link>
              )}
            </>
          )}
        </section>
      </div>
    </>
  )
}
