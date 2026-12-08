import 'server-only'
import { db, pasti, semua } from './db'
import { dihitung } from './peringkat'
import { muatPeringkat } from './peringkat-server'
import { susunWrapped, type DataWrapped } from './wrapped'

/** Data Wrapped satu peserta untuk satu tahun, atau null jika tahun itu belum ada try out yang dihitung. */
export async function muatWrapped(userId: string, username: string, tahun: number): Promise<DataWrapped | null> {
  const awal = `${tahun - 1}-12-31T17:00:00Z` // 1 Januari 00.00 WIB
  const akhir = `${tahun}-12-31T17:00:00Z`
  const [{ daftar, percobaan }, endless, duel] = await Promise.all([
    muatPeringkat(),
    db()
      .from('endless')
      .select('skor')
      .eq('user_id', userId)
      .gte('mulai_at', awal)
      .lt('mulai_at', akhir)
      .order('skor', { ascending: false })
      .limit(1)
      .then((r) => pasti<{ skor: number }[]>(r)),
    semua<{ urut: number; duel: { status: string; pemenang_urut: number | null; selesai_at: string | null } | null }>((a, b) =>
      db().from('duel_pemain').select('urut, duel(status, pemenang_urut, selesai_at)').eq('user_id', userId).order('duel_id').range(a, b),
    ),
  ])
  const milik = percobaan.filter((a) => a.user_id === userId)
  const idBank = [...new Set(milik.map((a) => a.bank_id))]
  const banks = idBank.length ? pasti<{ id: string; judul: string }[]>(await db().from('banks').select('id,judul').in('id', idBank)) : []
  const posisi = daftar.find((r) => r.user_id === userId)
  const duelTahun = duel.filter((d) => d.duel?.status === 'selesai' && d.duel.selesai_at && d.duel.selesai_at >= awal && d.duel.selesai_at < akhir)
  return susunWrapped({
    tahun,
    username,
    userId,
    percobaan: milik,
    judul: new Map(banks.map((b) => [b.id, b.judul])),
    semuaMilik: milik.filter(dihitung).length,
    peringkat: posisi ? { r: posisi.peringkat, dari: daftar.length } : null,
    endless: endless[0]?.skor ?? 0,
    duel: { main: duelTahun.length, menang: duelTahun.filter((d) => d.duel!.pemenang_urut === d.urut).length },
  })
}
