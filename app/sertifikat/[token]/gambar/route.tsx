import { ImageResponse } from 'next/og'
import { GambarSertifikat, muatHuruf } from '@/lib/gambar'
import { bacaSertifikat, kodeSertifikat } from '@/lib/sertifikat'

/** Gambar PNG e-sertifikat: tampil di halaman sertifikat, pratinjau tautan, dan diunduh (?unduh=1). */
export async function GET(req: Request, ctx: RouteContext<'/sertifikat/[token]/gambar'>) {
  const { token } = await ctx.params
  const s = await bacaSertifikat(token)
  if (!s) return new Response('Sertifikat tidak sah.', { status: 404 })
  const unduh = new URL(req.url).searchParams.has('unduh')
  return new ImageResponse(<GambarSertifikat s={s} kode={kodeSertifikat(token)} />, {
    width: 1200,
    height: 630,
    fonts: await muatHuruf(),
    headers: {
      // Isi sertifikat terkunci oleh tanda tangannya, jadi gambarnya boleh disimpan selamanya.
      'Cache-Control': 'public, max-age=31536000, immutable',
      ...(unduh ? { 'Content-Disposition': `attachment; filename="sertifikat-${s.u}-${s.j}.png"` } : {}),
    },
  })
}
