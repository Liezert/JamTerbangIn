import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { TombolSertifikat } from '@/components/Bagikan'
import { MulaiTes } from '@/components/Form'
import { Pembahasan } from '@/components/Pembahasan'
import { Sprite } from '@/components/Piksel'
import { db, pasti } from '@/lib/db'
import { durasi, kini, tanggalJam } from '@/lib/format'
import {
  itemPembahasan,
  jawabanPercobaan,
  kumpulkanPercobaan,
  lamaMenit,
  percobaanMilik,
  ringkas,
  soalBank,
  type Bank,
  type Percobaan,
} from '@/lib/percobaan'
import { dihitung } from '@/lib/peringkat'
import { halamanUntuk } from '@/lib/sesi'

export const metadata: Metadata = { title: 'Hasil' }

function reaksiPipit(nilai: number) {
  if (nilai >= 80) return 'Mendarat mulus! Nilai setinggi ini layak dipamerkan.'
  if (nilai >= 60) return 'Penerbangan lancar. Sedikit lagi menuju 80.'
  if (nilai >= 40) return 'Ada turbulensi, tapi kamu sampai. Ulangi untuk nilai lebih baik.'
  return 'Badainya kencang. Baca pembahasan, lalu terbang lagi.'
}

export default async function HalamanHasil({ params }: PageProps<'/hasil/[id]'>) {
  const { id } = await params
  const s = await halamanUntuk('peserta')
  let a = await percobaanMilik(id, s.id)
  if (!a) notFound()
  if (!a.selesai_at) {
    if (kini() <= Date.parse(a.batas_at)) redirect(`/tes/${a.id}`)
    await kumpulkanPercobaan(a)
    a = (await percobaanMilik(id, s.id))!
  }

  const [bank, semuaPercobaan, soal, jawaban] = await Promise.all([
    db().from('banks').select('*').eq('id', a.bank_id).single().then((r) => pasti<Bank>(r)),
    db()
      .from('attempts')
      .select('id,nomor_percobaan,mulai_at,selesai_at,nilai')
      .eq('user_id', s.id)
      .eq('bank_id', a.bank_id)
      .order('nomor_percobaan')
      .then((r) => pasti<Percobaan[]>(r)),
    soalBank(a.bank_id),
    jawabanPercobaan(a.id),
  ])

  const r = ringkas(semuaPercobaan)
  const sebelumnya = r.selesai.filter((x) => x.nomor_percobaan < a.nomor_percobaan)
  const nilai = a.nilai ?? 0
  const terbaikBaru = sebelumnya.length > 0 && nilai > Math.max(...sebelumnya.map((x) => x.nilai ?? 0))
  const lalu = sebelumnya.at(-1)
  const selisih = lalu ? nilai - (lalu.nilai ?? 0) : null
  const kalimatSelisih =
    selisih === null
      ? 'Percobaan pertamamu di bank soal ini.'
      : selisih > 0
        ? `Naik ${selisih} poin dari percobaan sebelumnya.`
        : selisih < 0
          ? `Turun ${-selisih} poin dari percobaan sebelumnya.`
          : 'Sama dengan percobaan sebelumnya.'
  const grafik = r.selesai.slice(-6)
  const berkunci = soal.filter((q) => q.punya_kunci).length
  const nBaru = Math.min(bank.jumlah_soal_per_tes, berkunci)

  const item = itemPembahasan(a, soal, jawaban)
  // Soal yang laporannya dari peserta ini masih terbuka. Jika tabel laporan belum dibuat, anggap belum ada.
  const { data: laporan } = await db().from('laporan').select('question_id').eq('user_id', s.id).eq('status', 'baru').limit(1000)
  const diTesIni = new Set(a.urutan_soal)
  const dilaporkan = (laporan ?? []).map((l: { question_id: string }) => l.question_id).filter((q) => diTesIni.has(q))

  return (
    <>
      <nav className="remah" aria-label="Remah roti">
        <Link href="/riwayat">Riwayat</Link>
        <span aria-hidden="true">/</span>
        <span>{bank.judul}</span>
      </nav>

      <div className="hasil-atas">
        <section className="kartu kartu-isi" aria-label="Nilai percobaan">
          <div className="soal-atas">
            <span className="nomor">
              Percobaan ke-{a.nomor_percobaan} · {tanggalJam(a.selesai_at!)}
            </span>
            {terbaikBaru && <span className="chip chip-titik chip-draf">Nilai terbaik baru</span>}
          </div>
          <div className="skor-baris">
            <p className="skor-besar">
              {nilai}
              <small>/ 100</small>
            </p>
            {/* Pipit menanggapi nilai: makin tinggi nilainya, makin tinggi lompatannya. */}
            <div className={`reaksi${nilai >= 80 ? ' reaksi-tinggi' : ''}`}>
              <p className="gelembung">{reaksiPipit(nilai)}</p>
              <Sprite n="pipit" skala={4} />
            </div>
          </div>
          <p className="redup">{kalimatSelisih}</p>
          <div className="angka4">
            <div>
              <b style={{ color: 'var(--success)' }}>{a.benar}</b>
              <span>Benar</span>
            </div>
            <div>
              <b style={{ color: 'var(--danger)' }}>{a.salah}</b>
              <span>Salah</span>
            </div>
            <div>
              <b>{a.kosong}</b>
              <span>Kosong</span>
            </div>
            <div>
              <b>{durasi(lamaMenit(a))}</b>
              <span>Waktu</span>
            </div>
          </div>
          <div className="deret-tombol">
            {bank.status === 'siap' && nBaru > 0 ? (
              r.aktif ? (
                <Link href={`/tes/${r.aktif.id}`} className="btn btn-primer">
                  Lanjutkan percobaan ke-{r.aktif.nomor_percobaan}
                </Link>
              ) : (
                <MulaiTes bankId={bank.id} label={`Ulangi dengan ${nBaru} soal baru`} />
              )
            ) : (
              <p className="redup kecil">Bank soal ini sedang ditutup admin, jadi belum bisa diulang.</p>
            )}
            <Link href="/beranda" className="btn btn-sekunder">
              Kembali ke beranda
            </Link>
            {dihitung(a) && <TombolSertifikat jenis="nilai" bankId={bank.id} label="E-sertifikat nilai terbaik" className="btn btn-hantu" />}
          </div>
        </section>

        <section className="kartu kartu-isi" aria-labelledby="judul-catatan">
          <h2 id="judul-catatan" style={{ fontSize: 17, fontWeight: 700 }}>
            Catatan jam terbang
          </h2>
          <div className="grafik" role="img" aria-label={`Nilai tiap percobaan: ${grafik.map((g) => `ke-${g.nomor_percobaan} ${g.nilai}`).join(', ')}`}>
            {grafik.map((g) => (
              <div key={g.id} className={`batang ${g.id === a.id ? 'ini' : ''}`}>
                <span className="mono">{g.nilai}</span>
                <i style={{ height: `${Math.max(2, g.nilai ?? 0) * 0.8}%` }} />
              </div>
            ))}
            <div className="batang nanti">
              <span>Berikutnya</span>
              <i />
            </div>
          </div>
          <div className="label-batang" aria-hidden="true">
            {grafik.map((g) => (
              <span key={g.id}>Ke-{g.nomor_percobaan}</span>
            ))}
            <span>Ke-{r.nomorBerikutnya}</span>
          </div>
          <div className="total-jam">
            <span className="redup">Total jam terbang</span>
            <b>{durasi(r.menit)}</b>
          </div>
        </section>
      </div>

      <Pembahasan item={item} lapor={{ attemptId: a.id, sudah: dilaporkan }} />
      <p className="catatan">Pembahasan hanya tampil jika tersedia di file sumber.</p>
    </>
  )
}
