import type { Metadata } from 'next'
import Link from 'next/link'
import { Avatar } from '@/components/Avatar'
import { DaftarDuelLangsung } from '@/components/DuelLangsung'
import { JejakSoal } from '@/components/JejakSoal'
import { Langit } from '@/components/Langit'
import { NavigasiKartu } from '@/components/NavigasiKartu'
import { BilahPangkat, LambangPangkat } from '@/components/Pangkat'
import { Sprite } from '@/components/Piksel'
import { db, pasti, semua } from '@/lib/db'
import { duelLangsung } from '@/lib/duel-server'
import { petaFoto } from '@/lib/foto'
import { durasi } from '@/lib/format'
import { ringkas, riwayatTerakhir, selesaikanKedaluwarsa, type Percobaan } from '@/lib/percobaan'
import { dihitung, pangkat } from '@/lib/peringkat'
import { STATUS_RENCANA } from '@/lib/relawan'
import { rencanaBerjalan } from '@/lib/relawan-server'
import { halamanUntuk } from '@/lib/sesi'
import type { Hasil } from '@/lib/soal'
import { dalamTahun, tahunWrapped } from '@/lib/wrapped'

export const metadata: Metadata = { title: 'Beranda' }

type BankSiap = { id: string; judul: string; mapel: string; jumlah_soal_per_tes: number; jumlah_berkunci: number }
type Ringkasan = ReturnType<typeof ringkas<Percobaan>>

/** Warna slime penjaga yang tetap untuk tiap ujian (6 pilihan). */
const warnaSlime = (id: string) => [...id].reduce((t, c) => t + c.charCodeAt(0), 0) % 6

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
  const [banks, percobaan, segera, foto, duel] = await Promise.all([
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
        .select('id,bank_id,nomor_percobaan,mulai_at,batas_at,selesai_at,nilai,benar,salah,kosong')
        .eq('user_id', s.id)
        .order('mulai_at')
        .range(a, b),
    ),
    rencanaBerjalan(),
    petaFoto(),
    duelLangsung(3),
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
  const tahunWr = tahunWrapped(new Date())
  const adaWrapped = tahunWr !== null && percobaan.some((a) => dihitung(a) && dalamTahun(a.selesai_at!, tahunWr))
  const tryout = percobaan.filter(dihitung).length
  const pkt = pangkat(tryout)
  const ucapan = [
    `Halo, ${s.username}! Siap terbang hari ini?`,
    pkt.berikut ? `${pkt.berikut.kurang} try out lagi, kamu naik ke ${pkt.berikut.nama}.` : 'Kamu sudah Mythical. Pertahankan!',
    sorot ? `Lanjut ${sorot.judul}? Soal yang belum pernah kamu temui didahulukan.` : 'Pilih satu ujian di bawah untuk penerbangan pertamamu.',
    'Lihat awan badai di kanan? Klik untuk mengalahkannya.',
    'Jam terbang bertambah setiap kali kamu mengumpulkan try out.',
  ]

  return (
    <>
      <section className="kartu hud" aria-labelledby="judul-hud">
        <Langit ucapan={ucapan} />
        <Avatar nama={s.username} foto={foto.get(s.id)} besar />
        <div className="hud-sapa">
          <h1 id="judul-hud">Halo, {s.username}</h1>
          <p className="redup">
            {sorot ? 'Lanjutkan latihan terakhirmu, atau pilih ujian lain di bawah.' : 'Pilih ujian di bawah untuk mulai latihan pertamamu.'}
          </p>
        </div>
        <Link href={`/profil/${s.username}`} className="hud-pangkat" aria-label={`Pangkat ${pkt.nama}, ${tryout} try out. Buka profil`}>
          <span className="pangkat-baris">
            <LambangPangkat nama={pkt.nama} besar />
            <span>
              <b>{pkt.nama}</b>
              <span className="kecil redup">
                {tryout} try out{pkt.berikut ? `, ${pkt.berikut.kurang} lagi menuju ${pkt.berikut.nama}` : ''}
              </span>
            </span>
          </span>
          <BilahPangkat jumlah={tryout} />
        </Link>
      </section>
      <NavigasiKartu />

      {adaWrapped && (
        <Link href="/wrapped" className="kartu kartu-wrapped" aria-label={`Buka JamTerbangIn Wrapped ${tahunWr}`}>
          <Sprite n="pipit" skala={4} />
          <span style={{ minWidth: 0 }}>
            <b>Wrapped {tahunWr} sudah siap</b>
            <span>Lihat setahun terbangmu: rute favorit, nilai terbaik, jam favorit, dan pangkatmu.</span>
          </span>
          <span className="btn btn-primer" aria-hidden="true">
            Buka
          </span>
        </Link>
      )}

      {sorot &&
        (() => {
          const r = perBank.get(sorot.id)!
          const perTes = Math.min(sorot.jumlah_soal_per_tes, sorot.jumlah_berkunci)
          return (
            <section className="kartu lanjut" aria-labelledby="judul-lanjut">
              <div className="lanjut-info">
                {r.aktif ? (
                  <span className="chip chip-aktif">Sedang dikerjakan</span>
                ) : (
                  <span className="chip chip-titik chip-siap">Siap dikerjakan</span>
                )}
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

      <section className="kartu" aria-labelledby="judul-duel-beranda">
        <div className="judul-baris">
          <div>
            <h2 className="judul-bagian" id="judul-duel-beranda">
              Duel berlangsung
            </h2>
            <p className="redup kecil">Tonton secara langsung dan kirim sorakan untuk pemain yang kamu dukung.</p>
          </div>
          <Link href="/duel" className="btn btn-primer">
            Main duel
          </Link>
        </div>
        <DaftarDuelLangsung duel={duel} />
      </section>

      <section className="tumpuk" aria-labelledby="judul-tersedia">
        <h2 className="judul-bagian" id="judul-tersedia">
          Ujian tersedia
        </h2>
        {banks.length === 0 ? (
          <div className="kartu kosong">
            <h3>Belum ada ujian yang siap</h3>
            <p>Admin belum menandai bank soal mana pun sebagai Siap. Coba buka lagi halaman ini nanti.</p>
          </div>
        ) : (
          <ul className="kisi-ujian">
            {banks.map((b) => {
              const r = perBank.get(b.id)!
              return (
                <li className="kartu ubin-ujian" key={b.id}>
                  {/* Slime penjaga tiap ujian; memakai mahkota jika nilai terbaikmu 100. */}
                  <span className={`penjaga slime-${warnaSlime(b.id)}`} aria-hidden="true">
                    {r.terbaik === 100 && <Sprite n="mahkota" skala={3} />}
                    <Sprite n="slime" skala={3} />
                  </span>
                  <div>
                    <h3>{b.judul}</h3>
                    <p className="kecil redup">
                      {b.jumlah_berkunci} soal di bank{b.mapel && b.mapel !== b.judul ? ` · ${b.mapel}` : ''}
                    </p>
                  </div>
                  <div className="ubin-skor">
                    {r.terbaik !== null && <b>{r.terbaik}</b>}
                    <span className="kecil redup">
                      {r.terbaik !== null ? `Skor terbaik · ${r.jumlah} percobaan` : r.aktif ? 'Sedang dikerjakan' : 'Belum dikerjakan'}
                    </span>
                    {r.terbaik !== null && (
                      <div className="bilah" aria-hidden="true">
                        <i style={{ width: `${r.terbaik}%` }} />
                      </div>
                    )}
                  </div>
                  <TombolBank bank={b} r={r} kelas={r.aktif ? 'btn btn-primer btn-penuh' : 'btn btn-sekunder btn-penuh'} pendek />
                </li>
              )
            })}
          </ul>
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
