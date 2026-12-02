import { Shell } from '@/components/Shell'
import { petaFoto } from '@/lib/foto'
import { after } from 'next/server'
import { catatPerangkat, halamanUntuk, infoPerangkat } from '@/lib/sesi'

export default async function LayoutPeserta({ children }: { children: React.ReactNode }) {
  const s = await halamanUntuk('peserta')
  // Perangkat yang dipakai akun ini dicatat setelah halaman terkirim, untuk fitur blokir perangkat admin.
  const info = await infoPerangkat(s.id)
  after(() => catatPerangkat(info))
  return (
    <Shell peran="peserta" username={s.username} foto={(await petaFoto()).get(s.id)}>
      {children}
    </Shell>
  )
}
