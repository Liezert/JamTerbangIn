import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { Ujian } from '@/components/Ujian'
import { db, pasti, urlGambar } from '@/lib/db'
import { kini } from '@/lib/format'
import { kumpulkanPercobaan, percobaanMilik, soalBank } from '@/lib/percobaan'
import { halamanUntuk } from '@/lib/sesi'
import { soalPublik, type Jawaban } from '@/lib/soal'

export const metadata: Metadata = { title: 'Pengerjaan tes' }

export default async function Tes({ params }: PageProps<'/tes/[id]'>) {
  const { id } = await params
  const s = await halamanUntuk('peserta')
  const a = await percobaanMilik(id, s.id)
  if (!a) notFound()
  if (a.selesai_at) redirect(`/hasil/${a.id}`)
  if (kini() > Date.parse(a.batas_at)) {
    await kumpulkanPercobaan(a)
    redirect(`/hasil/${a.id}`)
  }
  const [bank, soal, jawaban] = await Promise.all([
    db().from('banks').select('judul,papan_simbol').eq('id', a.bank_id).single().then((r) => pasti<{ judul: string; papan_simbol: boolean }>(r)),
    soalBank(a.bank_id),
    db()
      .from('answers')
      .select('question_id,jawaban,ragu')
      .eq('attempt_id', a.id)
      .limit(1000)
      .then((r) => pasti<{ question_id: string; jawaban: Jawaban; ragu: boolean }[]>(r)),
  ])
  const peta = new Map(soal.map((q) => [q.id, q]))
  // Hanya data publik yang dikirim ke browser: kunci dan pembahasan tetap di server.
  const publik = a.urutan_soal.filter((q) => peta.has(q)).map((q) => soalPublik(peta.get(q)!, a.urutan_opsi[q], urlGambar))
  if (!publik.length) notFound()
  return (
    <Ujian
      attemptId={a.id}
      judul={bank.judul}
      papanSimbol={bank.papan_simbol}
      nomor={a.nomor_percobaan}
      batas={a.batas_at}
      kiniServer={kini()}
      soal={publik}
      awal={Object.fromEntries(jawaban.map((j) => [j.question_id, { jawaban: j.jawaban, ragu: j.ragu }]))}
    />
  )
}
