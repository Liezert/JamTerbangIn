import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { MulaiTes } from '@/components/Form'
import { Pembahasan, type ItemPembahasan } from '@/components/Pembahasan'
import { db, pasti, urlGambar } from '@/lib/db'
import { durasi, kini, tanggalJam } from '@/lib/format'
import { kumpulkanPercobaan, lamaMenit, percobaanMilik, ringkas, soalBank, type Bank, type Percobaan } from '@/lib/percobaan'
import { halamanUntuk } from '@/lib/sesi'
import { huruf, normalisasi, soalPublik, type Hasil, type Jawaban } from '@/lib/soal'

export const metadata: Metadata = { title: 'Hasil' }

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
    db()
      .from('answers')
      .select('question_id,jawaban,ragu,hasil')
      .eq('attempt_id', a.id)
      .limit(1000)
      .then((r) => pasti<{ question_id: string; jawaban: Jawaban; ragu: boolean; hasil: Hasil | null }[]>(r)),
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

  const petaSoal = new Map(soal.map((q) => [q.id, q]))
  const petaJawaban = new Map(jawaban.map((j) => [j.question_id, j]))
  const item: ItemPembahasan[] = a.urutan_soal
    .filter((qid) => petaSoal.has(qid))
    .map((qid, i) => {
      const q = petaSoal.get(qid)!
      const j = petaJawaban.get(qid)
      const p = soalPublik(q, a.urutan_opsi[qid], urlGambar)
      const dipilih = new Set(Array.isArray(j?.jawaban) ? j.jawaban : j?.jawaban ? [j.jawaban] : [])
      const kunci = new Set(q.tipe === 'isian' ? [] : (q.kunci as string[]))
      const isi = Array.isArray(j?.jawaban) ? j.jawaban : []
      return {
        id: q.id,
        nomor: i + 1,
        tipe: q.tipe,
        konteks: q.konteks,
        pertanyaan: q.pertanyaan,
        gambar: p.gambar,
        opsi: p.opsi.map((o, k) => ({ ...o, huruf: huruf(k), dipilih: dipilih.has(o.id), kunci: kunci.has(o.id) })),
        isian:
          q.tipe === 'isian'
            ? (q.kunci as string[][]).map((d, k) => ({
                jawaban: isi[k] ?? '',
                diterima: d,
                cocok: d.some((x) => normalisasi(x) === normalisasi(isi[k] ?? '')),
              }))
            : [],
        hasil: j?.hasil ?? 'kosong',
        ragu: j?.ragu ?? false,
        pembahasan: q.pembahasan,
      }
    })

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
          <p className="skor-besar">
            {nilai}
            <small>/ 100</small>
          </p>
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

      <Pembahasan item={item} />
      <p className="catatan">Pembahasan hanya tampil jika tersedia di file sumber.</p>
    </>
  )
}
