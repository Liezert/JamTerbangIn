import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { FormMasuk, KerangkaAkun } from '@/components/FormAkun'
import { halamanAwal } from '@/lib/peran'
import { ambilSesi } from '@/lib/sesi'

// Template judul di layout tidak berlaku untuk halaman di segmen yang sama.
export const metadata: Metadata = { title: { absolute: 'Masuk · JamTerbangIn' } }

export default async function Masuk({ searchParams }: PageProps<'/'>) {
  const s = await ambilSesi()
  if (s) redirect(halamanAwal(s.role))
  const { daftar } = await searchParams
  return (
    <KerangkaAkun>
      <FormMasuk baruDaftar={daftar === 'berhasil'} />
    </KerangkaAkun>
  )
}
