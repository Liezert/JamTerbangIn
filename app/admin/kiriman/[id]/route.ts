import { db } from '@/lib/db'
import { POLA_UUID } from '@/lib/percobaan'
import { aksiUntuk, Dilarang } from '@/lib/sesi'

/** Unduh berkas kiriman relawan lewat signed URL 5 menit. Hanya admin. */
export async function GET(_: Request, ctx: RouteContext<'/admin/kiriman/[id]'>) {
  try {
    await aksiUntuk('admin')
  } catch (e) {
    if (e instanceof Dilarang) return new Response('Tidak diizinkan.', { status: 403 })
    throw e
  }
  const { id } = await ctx.params
  if (!POLA_UUID.test(id)) return new Response('Kiriman tidak ditemukan.', { status: 404 })
  const { data: k } = await db().from('kiriman').select('path,nama_file').eq('id', id).maybeSingle<{ path: string; nama_file: string }>()
  if (!k) return new Response('Kiriman tidak ditemukan.', { status: 404 })
  const { data } = await db().storage.from('kiriman').createSignedUrl(k.path, 300, { download: k.nama_file })
  if (!data) return new Response('Tautan unduhan belum bisa dibuat. Coba lagi.', { status: 500 })
  return Response.redirect(data.signedUrl, 303)
}
