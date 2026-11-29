import { Shell } from '@/components/Shell'
import { halamanUntuk } from '@/lib/sesi'

export default async function LayoutPeserta({ children }: { children: React.ReactNode }) {
  const s = await halamanUntuk('peserta')
  return (
    <Shell peran="peserta" username={s.username}>
      {children}
    </Shell>
  )
}
