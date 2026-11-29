import JSZip from 'jszip'
import { db, pasti } from '@/lib/db'
import { keFormat } from '@/lib/format-bank'
import { POLA_UUID, soalBank, type Bank } from '@/lib/percobaan'
import { aksiUntuk, Dilarang } from '@/lib/sesi'

const slug = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'bank-soal'

/** Ekspor ke format yang sama. File besar disimpan dulu di Storage lalu diunduh lewat signed URL (batas respons Vercel 4,5 MB). */
export async function GET(_: Request, ctx: RouteContext<'/admin/bank/[id]/ekspor'>) {
  try {
    await aksiUntuk('admin')
  } catch (e) {
    if (e instanceof Dilarang) return new Response('Tidak diizinkan.', { status: 403 })
    throw e
  }
  const { id } = await ctx.params
  if (!POLA_UUID.test(id)) return new Response('Bank soal tidak ditemukan.', { status: 404 })
  const bank = pasti(await db().from('banks').select('*').eq('id', id).maybeSingle<Bank>())
  if (!bank) return new Response('Bank soal tidak ditemukan.', { status: 404 })
  const soal = await soalBank(id)

  const tersimpan = new Set<string>()
  for (const q of soal)
    for (const ref of [...q.gambar, ...q.opsi.flatMap((o) => (o.gambar ? [o.gambar] : []))])
      if (!q.gambar_hilang.includes(ref)) tersimpan.add(ref)
  const nama = (ref: string) => (tersimpan.has(ref) ? `gambar/${ref.split('/').pop()}` : ref)
  // ZIP hanya memuat gambar yang benar-benar ada, supaya file ekspor bisa diimpor ulang tanpa galat.
  const isiSoal = tersimpan.size
    ? soal.map((q) => ({
        ...q,
        gambar: q.gambar.filter((r) => tersimpan.has(r)),
        opsi: q.opsi.map((o) => (o.gambar && !tersimpan.has(o.gambar) ? { id: o.id, teks: o.teks } : o)),
      }))
    : soal
  const json = JSON.stringify(keFormat(bank, isiSoal, nama), null, 2)
  const dasar = slug(bank.judul)

  let isi: Uint8Array
  let ext: 'json' | 'zip'
  if (!tersimpan.size) {
    isi = new TextEncoder().encode(json)
    ext = 'json'
  } else {
    const zip = new JSZip()
    zip.file(`${dasar}.json`, json)
    for (const ref of tersimpan) {
      const { data } = await db().storage.from('gambar').download(ref)
      if (data) zip.file(nama(ref), new Uint8Array(await data.arrayBuffer()))
    }
    isi = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    ext = 'zip'
  }
  const gudang = db().storage.from('impor')
  const path = `ekspor/${id}.${ext}`
  pasti(await gudang.upload(path, isi, { upsert: true, contentType: ext === 'zip' ? 'application/zip' : 'application/json' }))
  const tautan = pasti(await gudang.createSignedUrl(path, 300, { download: `${dasar}.${ext}` }))
  if (!tautan) return new Response('Tautan unduhan belum bisa dibuat. Coba lagi.', { status: 500 })
  return Response.redirect(tautan.signedUrl, 303)
}
