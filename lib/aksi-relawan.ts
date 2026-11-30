'use server'
import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db, pasti } from './db'
import { POLA_UUID } from './percobaan'
import { ekstensiKiriman, MAKS_KIRIMAN_PER_ORANG, periksaBerkasKiriman } from './relawan'
import { aksiUntuk } from './sesi'

const gudang = () => db().storage.from('kiriman')

async function rencanaDibuka(id: string) {
  if (!POLA_UUID.test(id)) return null
  const r = pasti(await db().from('rencana').select('id,status').eq('id', id).maybeSingle<{ id: string; status: string }>())
  return r?.status === 'dibuka' ? r : null
}

/* ---------- Peserta ---------- */

export type KirimanSiap = { ok: true; path: string; url: string } | { ok: false; galat: string }

/** Tautan unggah langsung ke Storage untuk satu berkas bahan soal. */
export async function siapkanKiriman(rencanaId: string, namaFile: string, ukuran: number): Promise<KirimanSiap> {
  const s = await aksiUntuk('peserta')
  if (!(await rencanaDibuka(rencanaId))) return { ok: false, galat: 'Mata pelajaran ini sudah tidak menerima kiriman.' }
  const galat = periksaBerkasKiriman(namaFile, ukuran)
  if (galat) return { ok: false, galat }
  const { count } = await db().from('kiriman').select('id', { count: 'exact', head: true }).eq('rencana_id', rencanaId).eq('user_id', s.id)
  if ((count ?? 0) >= MAKS_KIRIMAN_PER_ORANG) return { ok: false, galat: `Batas ${MAKS_KIRIMAN_PER_ORANG} berkas per orang untuk mata pelajaran ini sudah tercapai.` }
  const path = `${rencanaId}/${randomUUID()}.${ekstensiKiriman(namaFile)}`
  const { data, error } = await gudang().createSignedUploadUrl(path)
  if (error || !data) return { ok: false, galat: 'Tautan unggah belum bisa dibuat. Coba lagi.' }
  return { ok: true, path, url: data.signedUrl }
}

/** Catat berkas yang sudah sampai di Storage. Ukuran diambil dari Storage, bukan dari browser. */
export async function catatKiriman(rencanaId: string, path: string, namaFile: string, catatan: string): Promise<{ ok?: true; galat?: string }> {
  const s = await aksiUntuk('peserta')
  if (!(await rencanaDibuka(rencanaId))) return { galat: 'Mata pelajaran ini sudah tidak menerima kiriman.' }
  const cocok = path.match(/^([0-9a-f-]{36})\/([0-9a-f-]{36}\.[a-z]+)$/)
  if (!cocok || cocok[1] !== rencanaId) return { galat: 'Berkas tidak dikenal. Unggah ulang.' }
  const { data } = await gudang().list(rencanaId, { search: cocok[2], limit: 1 })
  const ukuran = Number(data?.[0]?.metadata?.size ?? 0)
  if (!data?.length || !ukuran) return { galat: 'Berkas belum sampai di server. Unggah ulang.' }
  const galat = periksaBerkasKiriman(namaFile, ukuran)
  if (galat) {
    await gudang().remove([path])
    return { galat }
  }
  const { error } = await db()
    .from('kiriman')
    .insert({ rencana_id: rencanaId, user_id: s.id, path, nama_file: namaFile.slice(0, 200), ukuran, catatan: catatan.trim().slice(0, 500) || null })
  if (error) return { galat: 'Kiriman belum tercatat. Coba lagi.' }
  revalidatePath(`/segera/${rencanaId}`)
  return { ok: true }
}

/** Peserta boleh menarik kirimannya selama belum ditinjau. */
export async function tarikKiriman(id: string) {
  const s = await aksiUntuk('peserta')
  if (!POLA_UUID.test(id)) return
  const k = pasti(
    await db().from('kiriman').select('id,path,rencana_id,status,user_id').eq('id', id).maybeSingle<{ id: string; path: string; rencana_id: string; status: string; user_id: string }>(),
  )
  if (!k || k.user_id !== s.id || k.status !== 'menunggu') return
  pasti(await db().from('kiriman').delete().eq('id', k.id))
  await gudang().remove([k.path])
  revalidatePath(`/segera/${k.rencana_id}`)
}

/* ---------- Admin ---------- */

export type StatusForm = { ok?: boolean; galat?: string }

export async function buatRencana(_: StatusForm, form: FormData): Promise<StatusForm> {
  await aksiUntuk('admin')
  const judul = String(form.get('judul') ?? '').trim()
  const deskripsi = String(form.get('deskripsi') ?? '').trim()
  if (!judul || judul.length > 120) return { galat: 'Nama mata pelajaran wajib diisi, maksimal 120 karakter.' }
  if (deskripsi.length > 1000) return { galat: 'Keterangan maksimal 1000 karakter.' }
  const { error } = await db().from('rencana').insert({ judul, deskripsi: deskripsi || null })
  if (error) return { galat: 'Belum tersimpan. Coba lagi.' }
  revalidatePath('/admin', 'layout')
  return { ok: true }
}

export async function ubahStatusRencana(id: string, status: 'dibuka' | 'ditutup') {
  await aksiUntuk('admin')
  if (!POLA_UUID.test(id) || (status !== 'dibuka' && status !== 'ditutup')) return
  pasti(await db().from('rencana').update({ status, bank_id: null }).eq('id', id))
  revalidatePath('/admin', 'layout')
}

/** Terbitkan: tautkan rencana ke bank soal hasil olahan kiriman. Relawan yang kirimannya diterima tampil di pratinjau ujian. */
export async function terbitkanRencana(id: string, form: FormData) {
  await aksiUntuk('admin')
  const bankId = String(form.get('bank') ?? '')
  if (!POLA_UUID.test(id) || !POLA_UUID.test(bankId)) return
  pasti(await db().from('rencana').update({ status: 'terbit', bank_id: bankId }).eq('id', id))
  revalidatePath('/admin', 'layout')
}

export async function tinjauKiriman(id: string, status: 'menunggu' | 'diterima' | 'ditolak') {
  await aksiUntuk('admin')
  if (!POLA_UUID.test(id) || !['menunggu', 'diterima', 'ditolak'].includes(status)) return
  pasti(await db().from('kiriman').update({ status, ditinjau_at: status === 'menunggu' ? null : new Date().toISOString() }).eq('id', id))
  revalidatePath('/admin', 'layout')
}

export async function hapusRencana(id: string) {
  await aksiUntuk('admin')
  if (!POLA_UUID.test(id)) return
  const berkas = pasti(await db().from('kiriman').select('path').eq('rencana_id', id).limit(5000)) as { path: string }[]
  for (let i = 0; i < berkas.length; i += 100) await gudang().remove(berkas.slice(i, i + 100).map((b) => b.path))
  pasti(await db().from('rencana').delete().eq('id', id))
  revalidatePath('/admin', 'layout')
  redirect('/admin/segera')
}
