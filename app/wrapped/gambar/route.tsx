import { ImageResponse } from 'next/og'
import { GambarWrapped, muatHuruf } from '@/lib/gambar'
import { ambilSesi } from '@/lib/sesi'
import { tahunWrapped } from '@/lib/wrapped'
import { muatWrapped } from '@/lib/wrapped-server'

/** Kartu ringkasan Wrapped 1080 x 1920 (ukuran story) milik peserta yang sedang masuk, untuk dibagikan atau diunduh. */
export async function GET(req: Request) {
  const s = await ambilSesi()
  if (!s || s.role !== 'peserta') return new Response('Masuk dulu untuk membuat kartu Wrapped.', { status: 401 })
  const tahun = tahunWrapped(new Date())
  const data = tahun ? await muatWrapped(s.id, s.username, tahun) : null
  if (!data) return new Response('Wrapped belum tersedia.', { status: 404 })
  const unduh = new URL(req.url).searchParams.has('unduh')
  return new ImageResponse(<GambarWrapped d={data} />, {
    width: 1080,
    height: 1920,
    fonts: await muatHuruf(),
    headers: {
      'Cache-Control': 'private, no-store',
      ...(unduh ? { 'Content-Disposition': `attachment; filename="jamterbangin-wrapped-${data.tahun}.png"` } : {}),
    },
  })
}
