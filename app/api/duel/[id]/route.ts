import { muatKeadaan } from '@/lib/duel-server'
import { POLA_UUID } from '@/lib/percobaan'
import { ambilSesi } from '@/lib/sesi'

/**
 * Keadaan duel untuk pemain dan penonton, ditanyakan berkala oleh halaman duel.
 * ?soal=<nomor soal yang sedang dipegang browser> meminta soal baru jika posisinya berbeda; ?sejak=<kursor sorakan>.
 * ponytail: polling 1,5 sampai 2 detik; pindah ke Supabase Realtime jika jumlah pemanggilan fungsi Vercel mendekati batas.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await ambilSesi()
  if (!s) return Response.json({ galat: 'Masuk dulu.' }, { status: 401 })
  const { id } = await params
  if (!POLA_UUID.test(id)) return Response.json({ galat: 'Duel tidak ditemukan.' }, { status: 404 })
  const q = new URL(req.url).searchParams
  const angka = (k: string) => (q.has(k) && Number.isInteger(Number(q.get(k))) ? Number(q.get(k)) : undefined)
  const k = await muatKeadaan(id, s, { soal: angka('soal'), sejak: angka('sejak') })
  if (!k) return Response.json({ galat: 'Duel tidak ditemukan.' }, { status: 404 })
  return Response.json(k, { headers: { 'cache-control': 'no-store' } })
}
