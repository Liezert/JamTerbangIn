import type { Metadata } from 'next'
import Link from 'next/link'
import { Avatar } from '@/components/Avatar'
import { LambangPangkat } from '@/components/Pangkat'
import { db, pasti } from '@/lib/db'
import { muatPeringkatEndless } from '@/lib/endless-server'
import { petaFoto } from '@/lib/foto'
import { durasi } from '@/lib/format'
import { POLA_UUID, selesaikanKedaluwarsa } from '@/lib/percobaan'
import { pangkat, targetNaik } from '@/lib/peringkat'
import { muatPeringkat } from '@/lib/peringkat-server'
import type { Sesi } from '@/lib/peran'
import { halamanUntuk } from '@/lib/sesi'

export const metadata: Metadata = { title: 'Peringkat' }

export default async function Peringkat({ searchParams }: PageProps<'/peringkat'>) {
  const s = await halamanUntuk('peserta')
  await selesaikanKedaluwarsa(s.id)
  const { bank, mode } = await searchParams
  const banks = pasti<{ id: string; judul: string }[]>(await db().from('banks').select('id,judul').eq('status', 'siap').order('judul'))
  const pilihan = typeof bank === 'string' && POLA_UUID.test(bank) ? banks.find((b) => b.id === bank) : undefined
  if (mode === 'endless') return <PeringkatEndless s={s} banks={banks} pilihan={pilihan ?? banks[0]} />
  const [{ daftar }, foto] = await Promise.all([muatPeringkat(pilihan?.id), petaFoto()])

  const saya = daftar.find((r) => r.user_id === s.id)
  const target = targetNaik(daftar, s.id)
  const seri = saya ? daftar.filter((r) => r.peringkat === saya.peringkat).length - 1 : 0
  const pkt = pangkat(saya?.jumlah ?? 0)
  const lingkup = pilihan ? `di ${pilihan.judul}` : 'dari semua ujian'

  return (
    <>
      <div className="kepala">
        <div>
          <h1>Peringkat</h1>
          <p>Diurutkan menurut jumlah try out yang dikerjakan. Makin sering terbang, makin tinggi posisimu.</p>
        </div>
      </div>
      <PilihPapan endless={false} />

      {banks.length > 1 && (
        <nav className="segmen" aria-label="Pilih ujian">
          <Link href="/peringkat" aria-current={!pilihan ? 'page' : undefined}>
            Semua ujian
          </Link>
          {banks.map((b) => (
            <Link key={b.id} href={`/peringkat?bank=${b.id}`} aria-current={pilihan?.id === b.id ? 'page' : undefined}>
              {b.judul}
            </Link>
          ))}
        </nav>
      )}

      <section className="kartu kartu-isi posisi-saya" aria-label="Posisimu">
        {saya ? (
          <>
            <div className="posisi-atas">
              <p className="skor-besar">
                #{saya.peringkat}
                <small>dari {daftar.length} peserta</small>
              </p>
              <span className="chip chip-netral chip-pangkat">
                <LambangPangkat nama={pkt.nama} />
                {pkt.nama}
              </span>
            </div>
            <p>
              {target
                ? `Kerjakan ${target.kurang} try out lagi ${lingkup} untuk naik ke peringkat ${target.peringkat}.`
                : seri > 0
                  ? `Kamu di peringkat 1 bersama ${seri} peserta lain. Satu try out lagi untuk memimpin sendiri.`
                  : 'Kamu di peringkat 1. Pertahankan dengan terus latihan.'}
            </p>
            <p className="redup kecil">
              {saya.jumlah} try out · jam terbang {durasi(saya.menit)}
              {pkt.berikut ? ` · ${pkt.berikut.kurang} try out lagi menuju ${pkt.berikut.nama}` : ''}
            </p>
          </>
        ) : (
          <>
            <h2 style={{ fontSize: 18 }}>Kamu belum masuk peringkat {lingkup}</h2>
            <p className="redup">Kumpulkan satu try out dengan minimal separuh soal dijawab, lalu namamu muncul di sini.</p>
            <Link href="/beranda" className="btn btn-primer" style={{ alignSelf: 'flex-start' }}>
              Pilih ujian
            </Link>
          </>
        )}
      </section>

      {daftar.length === 0 ? (
        <div className="kartu kosong">
          <h2>Belum ada peringkat</h2>
          <p>Peringkat muncul setelah ada peserta yang mengumpulkan try out {lingkup}.</p>
        </div>
      ) : (
        <section className="kartu" aria-labelledby="judul-peringkat">
          <h2 id="judul-peringkat" className="daftar-judul">
            {daftar.length} peserta {lingkup}
          </h2>
          <ol className="daftar-peringkat">
            {daftar.map((r) => (
              <li key={r.user_id} className={r.user_id === s.id ? 'saya' : undefined}>
                <span className={`no-peringkat mono ${r.peringkat <= 3 ? `atas juara-${r.peringkat}` : ''}`} aria-label={`Peringkat ${r.peringkat}`}>
                  {r.peringkat}
                </span>
                <Avatar nama={r.username} foto={foto.get(r.user_id)} />
                <span className="nama-peringkat">
                  <Link href={`/profil/${r.username}`}>{r.username}</Link>
                  <span className="kecil redup pangkat-kecil">
                    <LambangPangkat nama={pangkat(r.jumlah).nama} />
                    {pangkat(r.jumlah).nama}
                    {r.user_id === s.id ? ' · kamu' : ''}
                  </span>
                </span>
                <span className="angka-peringkat">
                  <b className="mono">{r.jumlah}</b>
                  <span className="kecil redup">try out</span>
                </span>
                <span className="angka-peringkat hanya-desktop">
                  <b className="mono">{durasi(r.menit)}</b>
                  <span className="kecil redup">jam terbang</span>
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}
      <p className="catatan">
        Try out dihitung jika sudah dikumpulkan dan minimal separuh soalnya dijawab. Nilai tidak memengaruhi peringkat. Jumlah yang sama berbagi
        peringkat; yang lebih dulu mencapainya tampil di atas.
      </p>
    </>
  )
}

/** Papan peringkat: try out (mode Normal) atau Endless. */
function PilihPapan({ endless }: { endless: boolean }) {
  return (
    <nav className="segmen" aria-label="Pilih papan peringkat">
      <Link href="/peringkat" aria-current={!endless ? 'page' : undefined}>
        Try out
      </Link>
      <Link href="/peringkat?mode=endless" aria-current={endless ? 'page' : undefined}>
        Endless
      </Link>
    </nav>
  )
}

/** Peringkat Endless per bank soal, karena batas waktu per soal bisa berbeda di tiap bank. */
async function PeringkatEndless({ s, banks, pilihan }: { s: Sesi; banks: { id: string; judul: string }[]; pilihan?: { id: string; judul: string } }) {
  const [daftar, foto] = await Promise.all([pilihan ? muatPeringkatEndless(pilihan.id) : [], petaFoto()])
  const saya = daftar?.find((r) => r.user_id === s.id)
  const atas = saya && daftar?.filter((r) => r.skor > saya.skor).at(-1)
  return (
    <>
      <div className="kepala">
        <div>
          <h1>Peringkat</h1>
          <p>Mode Endless: jumlah soal terbanyak yang terjawab benar dalam satu sesi, termasuk soal yang muncul berulang.</p>
        </div>
      </div>
      <PilihPapan endless />

      {banks.length > 1 && (
        <nav className="segmen" aria-label="Pilih ujian">
          {banks.map((b) => (
            <Link key={b.id} href={`/peringkat?mode=endless&bank=${b.id}`} aria-current={pilihan?.id === b.id ? 'page' : undefined}>
              {b.judul}
            </Link>
          ))}
        </nav>
      )}

      {!pilihan || daftar === null ? (
        <div className="kartu kosong">
          <h2>Peringkat Endless belum tersedia</h2>
          <p>{pilihan ? 'Mode Endless sedang disiapkan. Coba lagi nanti.' : 'Belum ada ujian yang siap dikerjakan.'}</p>
        </div>
      ) : (
        <>
          <section className="kartu kartu-isi posisi-saya" aria-label="Posisimu">
            {saya ? (
              <>
                <div className="posisi-atas">
                  <p className="skor-besar">
                    #{saya.peringkat}
                    <small>dari {daftar.length} peserta</small>
                  </p>
                </div>
                <p>
                  {atas
                    ? `Jawab ${atas.skor - saya.skor} soal lagi dengan benar dalam satu sesi untuk naik ke peringkat ${atas.peringkat}.`
                    : 'Kamu memimpin Endless di ujian ini. Pertahankan.'}
                </p>
                <p className="redup kecil">
                  Terbaikmu {saya.skor} soal terjawab benar dalam satu sesi di {pilihan.judul}
                </p>
              </>
            ) : (
              <>
                <h2 style={{ fontSize: 18 }}>Kamu belum masuk peringkat Endless {pilihan.judul}</h2>
                <p className="redup">Jawab minimal satu soal dengan benar di mode Endless, lalu namamu muncul di sini.</p>
                <Link href={`/ujian/${pilihan.id}?mode=endless`} className="btn btn-primer" style={{ alignSelf: 'flex-start' }}>
                  Main Endless
                </Link>
              </>
            )}
          </section>

          {daftar.length === 0 ? (
            <div className="kartu kosong">
              <h2>Belum ada peringkat</h2>
              <p>Peringkat muncul setelah ada peserta yang menjawab benar di mode Endless {pilihan.judul}.</p>
            </div>
          ) : (
            <section className="kartu" aria-labelledby="judul-peringkat">
              <h2 id="judul-peringkat" className="daftar-judul">
                {daftar.length} peserta di Endless {pilihan.judul}
              </h2>
              <ol className="daftar-peringkat">
                {daftar.map((r) => (
                  <li key={r.user_id} className={r.user_id === s.id ? 'saya' : undefined}>
                    <span
                      className={`no-peringkat mono ${r.peringkat <= 3 ? `atas juara-${r.peringkat}` : ''}`}
                      aria-label={`Peringkat ${r.peringkat}`}
                    >
                      {r.peringkat}
                    </span>
                    <Avatar nama={r.username} foto={foto.get(r.user_id)} />
                    <span className="nama-peringkat">
                      <Link href={`/profil/${r.username}`}>{r.username}</Link>
                      {r.user_id === s.id && <span className="kecil redup">kamu</span>}
                    </span>
                    <span className="angka-peringkat">
                      <b className="mono">{r.skor}</b>
                      <span className="kecil redup">benar</span>
                    </span>
                    <span className="angka-peringkat hanya-desktop">
                      <b className="mono">{r.dijawab}</b>
                      <span className="kecil redup">soal dijawab</span>
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </>
      )}
      <p className="catatan">
        Jumlah yang sama berbagi peringkat; yang lebih dulu mencapainya tampil di atas. Sesi yang masih berjalan ikut dihitung karena jumlahnya hanya
        bisa naik.
      </p>
    </>
  )
}
