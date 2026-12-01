import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { Praktis } from '@/components/Latihan'
import { db, pasti } from '@/lib/db'
import { normalBerjalan, publikAcak } from '@/lib/endless-server'
import { POLA_UUID, soalBank } from '@/lib/percobaan'
import { halamanUntuk } from '@/lib/sesi'
import { acak } from '@/lib/undian'

export const metadata: Metadata = { title: 'Mode Praktis' }

export default async function HalamanPraktis({ params }: PageProps<'/latihan/[id]'>) {
  const s = await halamanUntuk('peserta')
  const { id } = await params
  if (!POLA_UUID.test(id)) notFound()
  const bank = pasti(
    await db()
      .from('banks')
      .select('id,judul,status,papan_simbol')
      .eq('id', id)
      .maybeSingle<{ id: string; judul: string; status: string; papan_simbol: boolean }>(),
  )
  if (!bank || bank.status !== 'siap') notFound()
  // Pratinjau ujian menjelaskan kenapa Praktis terkunci selama try out Normal berjalan.
  if (await normalBerjalan(s.id, id)) redirect(`/ujian/${id}?mode=praktis`)
  // Hanya data publik yang dikirim ke browser: kunci dan pembahasan diambil per soal setelah dijawab.
  const soal = acak((await soalBank(id)).filter((q) => q.punya_kunci)).map(publikAcak)
  if (!soal.length) redirect(`/ujian/${id}`)
  return <Praktis judul={bank.judul} bankId={bank.id} papanSimbol={bank.papan_simbol} soal={soal} />
}
