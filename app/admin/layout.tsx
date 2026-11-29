import { Shell } from '@/components/Shell'
import { halamanUntuk } from '@/lib/sesi'

export default async function LayoutAdmin({ children }: { children: React.ReactNode }) {
  const s = await halamanUntuk('admin')
  return (
    <Shell peran="admin" username={s.username}>
      {children}
    </Shell>
  )
}
