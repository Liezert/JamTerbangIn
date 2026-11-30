import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Editor } from '@/components/admin/Editor'
import { db, pasti, urlGambar } from '@/lib/db'
import { POLA_UUID, soalBank, type Bank } from '@/lib/percobaan'
import { halamanUntuk } from '@/lib/sesi'

export const metadata: Metadata = { title: 'Editor bank soal' }

export default async function HalamanEditor({ params, searchParams }: PageProps<'/admin/bank/[id]'>) {
  const { id } = await params
  const { soal: soalDipilih } = await searchParams
  await halamanUntuk('admin')
  if (!POLA_UUID.test(id)) notFound()
  const bank = pasti(await db().from('banks').select('*').eq('id', id).maybeSingle<Bank>())
  if (!bank) notFound()
  const soal = await soalBank(id)
  return <Editor key={bank.id} bank={bank} soal={soal} urlDasar={urlGambar('')} soalAwal={typeof soalDipilih === 'string' ? soalDipilih : undefined} />
}
