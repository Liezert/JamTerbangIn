import { db, pasti } from '@/lib/db'
import { jendela } from '@/lib/duel'
import { ambilSesi } from '@/lib/sesi'

/** Halaman pencarian lawan bertanya ke sini setiap 2 detik. Pemasangan terjadi di fungsi SQL duel_pasangkan. */
export async function GET() {
  const s = await ambilSesi()
  if (!s) return Response.json({ galat: 'Masuk dulu.' }, { status: 401 })
  const a = pasti<{ bank_id: string; masuk_at: string; duel_id: string | null } | null>(
    await db().from('duel_antrean').select('bank_id,masuk_at,duel_id').eq('user_id', s.id).maybeSingle(),
  )
  if (!a) return Response.json({ keluar: true })
  const duel = a.duel_id ?? pasti<string | null>(await db().rpc('duel_pasangkan', { p_user: s.id, p_bank: a.bank_id }))
  if (duel) await db().from('duel_antrean').delete().eq('user_id', s.id)
  const menunggu = Date.now() - Date.parse(a.masuk_at)
  return Response.json({ duel, menunggu, jendela: jendela(menunggu) }, { headers: { 'cache-control': 'no-store' } })
}
