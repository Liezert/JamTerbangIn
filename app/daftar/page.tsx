import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { FormDaftar, KerangkaAkun } from '@/components/FormAkun'
import { halamanAwal } from '@/lib/peran'
import { ambilSesi } from '@/lib/sesi'

export const metadata: Metadata = { title: 'Daftar' }

export default async function Daftar() {
  const s = await ambilSesi()
  if (s) redirect(halamanAwal(s.role))
  return (
    <KerangkaAkun>
      <FormDaftar />
    </KerangkaAkun>
  )
}
