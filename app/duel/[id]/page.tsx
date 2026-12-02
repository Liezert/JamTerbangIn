import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { Duel } from '@/components/Duel'
import { db, pasti } from '@/lib/db'
import { daftarSuara, duelSatu, muatKeadaan } from '@/lib/duel-server'
import { POLA_UUID } from '@/lib/percobaan'
import { halamanMasuk } from '@/lib/sesi'

export const metadata: Metadata = { title: 'Duel' }

export default async function HalamanDuel({ params }: PageProps<'/duel/[id]'>) {
  const s = await halamanMasuk()
  const { id } = await params
  if (!POLA_UUID.test(id)) notFound()
  const d = await duelSatu(id).catch(() => null)
  if (!d) notFound()
  const [k, bank, suara, h] = await Promise.all([
    muatKeadaan(id, s, { soal: -1 }),
    db()
      .from('banks')
      .select('judul,papan_simbol')
      .eq('id', d.bank_id)
      .single()
      .then((r) => pasti<{ judul: string; papan_simbol: boolean }>(r)),
    daftarSuara(),
    headers(),
  ])
  if (!k) notFound()
  const host = h.get('x-forwarded-host') ?? h.get('host')
  const proto = h.get('x-forwarded-proto') ?? 'https'
  return (
    <Duel
      awal={k}
      soal={k.soal ?? null}
      bank={bank.judul}
      papanSimbol={bank.papan_simbol}
      suara={suara}
      bisaMain={s.role === 'peserta'}
      tautan={`${proto}://${host}/duel/${id}`}
    />
  )
}
