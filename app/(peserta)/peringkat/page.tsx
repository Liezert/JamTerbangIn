import type { Metadata } from 'next'
import Link from 'next/link'
import { db, pasti } from '@/lib/db'
import { durasi } from '@/lib/format'
import { POLA_UUID, selesaikanKedaluwarsa } from '@/lib/percobaan'
import { pangkat, targetNaik } from '@/lib/peringkat'
import { muatPeringkat } from '@/lib/peringkat-server'
import { halamanUntuk } from '@/lib/sesi'

export const metadata: Metadata = { title: 'Peringkat' }

export default async function Peringkat({ searchParams }: PageProps<'/peringkat'>) {
  const s = await halamanUntuk('peserta')
  await selesaikanKedaluwarsa(s.id)
  const { bank } = await searchParams
  const banks = pasti<{ id: string; judul: string }[]>(await db().from('banks').select('id,judul').eq('status', 'siap').order('judul'))
  const pilihan = typeof bank === 'string' && POLA_UUID.test(bank) ? banks.find((b) => b.id === bank) : undefined
  const { daftar } = await muatPeringkat(pilihan?.id)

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
              <span className="chip chip-aktif">{pkt.nama}</span>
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
                <span className={`no-peringkat mono ${r.peringkat <= 3 ? 'atas' : ''}`} aria-label={`Peringkat ${r.peringkat}`}>
                  {r.peringkat}
                </span>
                <span className="avatar" aria-hidden="true">
                  {r.username[0]}
                </span>
                <span className="nama-peringkat">
                  <Link href={`/profil/${r.username}`}>{r.username}</Link>
                  <span className="kecil redup">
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
