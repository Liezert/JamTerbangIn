import type { Metadata } from 'next'
import Link from 'next/link'
import { Avatar } from '@/components/Avatar'
import { DaftarDuelLangsung } from '@/components/DuelLangsung'
import { CariLawan, MulaiDuel } from '@/components/LobiDuel'
import { Sprite } from '@/components/Piksel'
import { db, pasti } from '@/lib/db'
import { ELO_AWAL } from '@/lib/duel'
import { duelAktif, duelLangsung } from '@/lib/duel-server'
import { petaFoto } from '@/lib/foto'
import { kini, relatif } from '@/lib/format'
import { halamanUntuk } from '@/lib/sesi'

export const metadata: Metadata = { title: 'Duel' }

type Riwayat = {
  duel_id: string
  urut: number
  poin: number
  elo_ubah: number | null
  duel: { status: string; pemenang_urut: number | null; jenis: string; selesai_at: string; bot: { nama: string } | null }
}

export default async function LobiDuel() {
  const s = await halamanUntuk('peserta')
  const aktif = await duelAktif(s.id)
  if (aktif === undefined)
    return (
      <div className="kartu kosong">
        <Sprite n="slime" skala={4} />
        <h1>Mode Duel sedang disiapkan</h1>
        <p>Admin sedang menyiapkan Mode Duel. Coba buka lagi halaman ini nanti.</p>
      </div>
    )

  const [bank, saya, antrean, langsung, riwayat, papan, foto] = await Promise.all([
    db()
      .from('bank_ringkas')
      .select('id,judul')
      .eq('status', 'siap')
      .gt('jumlah_berkunci', 0)
      .order('judul')
      .then((r) => pasti<{ id: string; judul: string }[]>(r)),
    db()
      .from('users')
      .select('elo,duel_jumlah')
      .eq('id', s.id)
      .single()
      .then((r) => pasti<{ elo: number; duel_jumlah: number }>(r)),
    db()
      .from('duel_antrean')
      .select('bank_id,masuk_at,duel_id')
      .eq('user_id', s.id)
      .maybeSingle()
      .then((r) => pasti<{ bank_id: string; masuk_at: string; duel_id: string | null } | null>(r)),
    duelLangsung(),
    db()
      .from('duel_pemain')
      .select('duel_id,urut,poin,elo_ubah,duel!inner(status,pemenang_urut,jenis,selesai_at,bot)')
      .eq('user_id', s.id)
      .eq('duel.status', 'selesai')
      .limit(200)
      .then((r) => pasti<Riwayat[]>(r)),
    db()
      .from('users')
      .select('id,username,elo,duel_jumlah')
      .eq('role', 'peserta')
      .is('diblokir_at', null)
      .not('disetujui_at', 'is', null)
      .gt('duel_jumlah', 0)
      .order('elo', { ascending: false })
      .limit(10)
      .then((r) => pasti<{ id: string; username: string; elo: number; duel_jumlah: number }[]>(r)),
    petaFoto(),
  ])
  riwayat.sort((a, b) => b.duel.selesai_at.localeCompare(a.duel.selesai_at))
  const hasil = (r: Riwayat) => (r.duel.pemenang_urut === null ? 'seri' : r.duel.pemenang_urut === r.urut ? 'menang' : 'kalah')
  const rekap = { menang: 0, seri: 0, kalah: 0 }
  for (const r of riwayat) rekap[hasil(r)]++
  const terakhir = riwayat.slice(0, 8)
  const lawan = terakhir.length
    ? pasti<{ duel_id: string; user_id: string }[]>(
        await db()
          .from('duel_pemain')
          .select('duel_id,user_id')
          .in(
            'duel_id',
            terakhir.map((r) => r.duel_id),
          )
          .neq('user_id', s.id),
      )
    : []
  const namaLawan = lawan.length
    ? new Map(
        pasti<{ id: string; username: string }[]>(
          await db()
            .from('users')
            .select('id,username')
            .in(
              'id',
              lawan.map((l) => l.user_id),
            ),
        ).map((u) => [u.id, u.username]),
      )
    : new Map<string, string>()
  const lawanDari = (r: Riwayat) => r.duel.bot?.nama ?? namaLawan.get(lawan.find((l) => l.duel_id === r.duel_id)?.user_id ?? '') ?? 'Akun terhapus'
  const sekarang = kini()

  return (
    <>
      <div className="kepala">
        <div>
          <h1>Duel</h1>
          <p>
            Kerjakan 10 soal yang sama dengan lawanmu. Tiap jawaban benar bernilai 100 poin ditambah bonus sampai 50 untuk yang cepat. Pemenang
            mendapat poin duel; mengalahkan lawan yang poinnya lebih tinggi memberi lebih banyak.
          </p>
        </div>
      </div>

      {aktif && (
        <div className="pesan pesan-aktif" role="status">
          Kamu punya duel yang belum selesai.{' '}
          <Link href={`/duel/${aktif}`} className="btn btn-primer">
            Kembali ke duel
          </Link>
        </div>
      )}

      <div className="kisi-duel">
        <section className="kartu kartu-isi elo-kartu" aria-labelledby="judul-elo">
          <h2 id="judul-elo" className="kecil redup">
            Poin duelmu
          </h2>
          <p className="elo-angka">{saya.elo ?? ELO_AWAL}</p>
          <p className="redup kecil">
            {saya.duel_jumlah ? `${rekap.menang} menang · ${rekap.seri} seri · ${rekap.kalah} kalah` : 'Belum pernah duel. Semua mulai dari 1000.'}
          </p>
          {saya.duel_jumlah < 10 && <p className="kecil redup">Poinmu bergerak lebih cepat selama 10 duel pertama.</p>}
        </section>

        {antrean && !antrean.duel_id ? (
          <CariLawan bank={bank.find((b) => b.id === antrean.bank_id)?.judul ?? ''} masuk={sekarang - Date.parse(antrean.masuk_at)} />
        ) : (
          <section className="kartu kartu-isi" aria-labelledby="judul-mulai">
            <h2 id="judul-mulai" className="judul-bagian">
              Mulai duel
            </h2>
            <p className="redup" style={{ margin: '4px 0 16px' }}>
              Cari lawan acak dengan poin yang mirip, atau kirim tautan tantangan ke teman.
            </p>
            {aktif ? <p className="redup">Selesaikan duelmu yang sedang berjalan dulu.</p> : <MulaiDuel bank={bank} />}
          </section>
        )}
      </div>

      <section className="kartu" aria-labelledby="judul-langsung">
        <h2 className="daftar-judul" id="judul-langsung">
          Duel berlangsung
        </h2>
        <DaftarDuelLangsung duel={langsung} />
      </section>

      <div className="kisi-duel">
        <section className="kartu" aria-labelledby="judul-papan-duel">
          <h2 className="daftar-judul" id="judul-papan-duel">
            Peringkat duel
          </h2>
          {papan.length === 0 ? (
            <p className="redup" style={{ padding: '0 24px 24px' }}>
              Belum ada yang menyelesaikan duel. Jadilah yang pertama.
            </p>
          ) : (
            <ol className="papan-elo">
              {papan.map((u, i) => (
                <li key={u.id} aria-current={u.id === s.id ? 'true' : undefined}>
                  <span className="no-peringkat">{i + 1}</span>
                  <Avatar nama={u.username} foto={foto.get(u.id)} />
                  <Link href={`/profil/${u.username}`}>{u.username}</Link>
                  <span className="mono">{u.elo}</span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="kartu" aria-labelledby="judul-riwayat-duel">
          <h2 className="daftar-judul" id="judul-riwayat-duel">
            Duel terakhirmu
          </h2>
          {terakhir.length === 0 ? (
            <p className="redup" style={{ padding: '0 24px 24px' }}>
              Duel yang selesai tampil di sini beserta perubahan poinnya.
            </p>
          ) : (
            <ul className="riwayat-duel">
              {terakhir.map((r) => (
                <li key={r.duel_id}>
                  <span className={`chip ${hasil(r) === 'menang' ? 'chip-titik chip-siap' : hasil(r) === 'kalah' ? 'chip-salah' : 'chip-netral'}`}>
                    {hasil(r) === 'menang' ? 'Menang' : hasil(r) === 'kalah' ? 'Kalah' : 'Seri'}
                  </span>
                  <Link href={`/duel/${r.duel_id}`}>lawan {lawanDari(r)}</Link>
                  <span className="kecil redup">{relatif(r.duel.selesai_at, sekarang)}</span>
                  {r.elo_ubah !== null && (
                    <span className={`mono ${r.elo_ubah >= 0 ? 'naik' : 'turun'}`}>
                      {r.elo_ubah >= 0 ? '+' : ''}
                      {r.elo_ubah}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}
