import { Shell } from '@/components/Shell'
import { db } from '@/lib/db'
import { after } from 'next/server'
import { catatPerangkat, halamanUntuk, infoPerangkat } from '@/lib/sesi'

export default async function LayoutAdmin({ children }: { children: React.ReactNode }) {
  const s = await halamanUntuk('admin')
  // Perangkat yang dipakai akun ini dicatat setelah halaman terkirim, untuk fitur blokir perangkat admin.
  const info = await infoPerangkat(s.id)
  after(() => catatPerangkat(info))
  // Jumlah laporan baru untuk lencana menu. Jika tabel laporan belum dibuat, lencana tidak tampil.
  const [{ count }, { count: kiriman }] = await Promise.all([
    db().from('laporan').select('id', { count: 'exact', head: true }).eq('status', 'baru'),
    db().from('kiriman').select('id', { count: 'exact', head: true }).eq('status', 'menunggu'),
  ])
  return (
    <Shell peran="admin" username={s.username} lencana={{ '/admin/laporan': count ?? 0, '/admin/segera': kiriman ?? 0 }}>
      {children}
    </Shell>
  )
}
