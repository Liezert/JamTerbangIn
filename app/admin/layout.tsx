import { Shell } from '@/components/Shell'
import { db } from '@/lib/db'
import { halamanUntuk } from '@/lib/sesi'

export default async function LayoutAdmin({ children }: { children: React.ReactNode }) {
  const s = await halamanUntuk('admin')
  // Jumlah laporan baru untuk lencana menu. Jika tabel laporan belum dibuat, lencana tidak tampil.
  const { count } = await db().from('laporan').select('id', { count: 'exact', head: true }).eq('status', 'baru')
  return (
    <Shell peran="admin" username={s.username} lencana={{ '/admin/laporan': count ?? 0 }}>
      {children}
    </Shell>
  )
}
