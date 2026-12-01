import { Shell } from '@/components/Shell'
import { petaFoto } from '@/lib/foto'
import { halamanUntuk } from '@/lib/sesi'

export default async function LayoutPeserta({ children }: { children: React.ReactNode }) {
  const s = await halamanUntuk('peserta')
  return (
    <Shell peran="peserta" username={s.username} foto={(await petaFoto()).get(s.id)}>
      {children}
    </Shell>
  )
}
