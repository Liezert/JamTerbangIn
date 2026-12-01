'use server'
import { randomUUID } from 'node:crypto'
import { redirect } from 'next/navigation'
import { db, pasti } from './db'
import { BATAS_FOTO, POLA_FOTO } from './foto'
import {
  jawabanPercobaan,
  kumpulkanPercobaan,
  percobaanMilik,
  POLA_UUID,
  riwayatTerakhir,
  selesaikanKedaluwarsa,
  soalBank,
  type Bank,
} from './percobaan'
import { alasanSah, pesanGalatLaporan, rapikanSaran } from './laporan'
import { aksiUntuk } from './sesi'
import { jawabanSah, type Jawaban, type Soal } from './soal'
import { acak, undiSoal } from './undian'

const TENGGANG_MS = 10_000

async function percobaanAktif(userId: string, bankId: string) {
  return pasti(
    await db().from('attempts').select('id').eq('user_id', userId).eq('bank_id', bankId).is('selesai_at', null).maybeSingle<{ id: string }>(),
  )
}

export type StatusMulai = { galat?: string }

/** Mulai percobaan baru, atau lanjutkan percobaan yang masih aktif di bank ini. */
export async function mulaiTes(_: StatusMulai, form: FormData): Promise<StatusMulai> {
  const s = await aksiUntuk('peserta')
  const bankId = String(form.get('bankId') ?? '')
  if (!POLA_UUID.test(bankId)) return { galat: 'Bank soal tidak ditemukan.' }
  await selesaikanKedaluwarsa(s.id)

  const aktif = await percobaanAktif(s.id, bankId)
  if (aktif) redirect(`/tes/${aktif.id}`)

  const bank = pasti(await db().from('banks').select('*').eq('id', bankId).maybeSingle<Bank>())
  if (!bank || bank.status !== 'siap') return { galat: 'Bank soal ini belum siap dikerjakan. Pilih ujian lain di Beranda.' }
  const soal = (await soalBank(bankId)).filter((q) => q.punya_kunci)
  if (!soal.length) return { galat: 'Bank soal ini belum punya soal berkunci. Hubungi admin.' }

  const urutan = undiSoal(
    soal.map((q) => q.id),
    await riwayatTerakhir(s.id, bankId),
    bank.jumlah_soal_per_tes,
  )
  const peta = new Map<string, Soal>(soal.map((q) => [q.id, q]))
  const urutanOpsi: Record<string, string[]> = {}
  for (const id of urutan) {
    const q = peta.get(id)!
    if (q.tipe === 'isian') continue
    const ids = q.opsi.map((o) => o.id)
    urutanOpsi[id] = q.acak_opsi ? acak(ids) : ids
  }
  const { count } = await db().from('attempts').select('id', { count: 'exact', head: true }).eq('user_id', s.id).eq('bank_id', bankId)
  const mulai = Date.now()
  const { data, error } = await db()
    .from('attempts')
    .insert({
      user_id: s.id,
      bank_id: bankId,
      nomor_percobaan: (count ?? 0) + 1,
      mulai_at: new Date(mulai).toISOString(),
      batas_at: new Date(mulai + bank.durasi_menit * 60_000).toISOString(),
      urutan_soal: urutan,
      urutan_opsi: urutanOpsi,
    })
    .select('id')
    .single<{ id: string }>()
  if (error?.code === '23505') {
    // Tombol ditekan dua kali: percobaan sudah dibuat oleh permintaan lain.
    const lain = await percobaanAktif(s.id, bankId)
    if (lain) redirect(`/tes/${lain.id}`)
  }
  if (error || !data) return { galat: 'Tes belum bisa dimulai karena gangguan server. Coba lagi.' }
  redirect(`/tes/${data.id}`)
}

export type StatusSimpan = { ok: true } | { ok: false; galat: string; selesai?: boolean }

export async function simpanJawaban(attemptId: string, questionId: string, jawaban: unknown, ragu: boolean): Promise<StatusSimpan> {
  const s = await aksiUntuk('peserta')
  const a = await percobaanMilik(attemptId, s.id)
  if (!a) return { ok: false, galat: 'Percobaan tidak ditemukan.' }
  if (a.selesai_at) return { ok: false, galat: 'Percobaan sudah dikumpulkan.', selesai: true }
  if (Date.now() > Date.parse(a.batas_at) + TENGGANG_MS) {
    await kumpulkanPercobaan(a)
    return { ok: false, galat: 'Waktu habis. Jawaban sudah dikumpulkan.', selesai: true }
  }
  if (!a.urutan_soal.includes(questionId)) return { ok: false, galat: 'Soal ini tidak ada di percobaanmu.' }
  const q = pasti(
    await db().from('questions').select('tipe,pertanyaan,opsi').eq('id', questionId).maybeSingle<Pick<Soal, 'tipe' | 'pertanyaan' | 'opsi'>>(),
  )
  if (!q || !jawabanSah(q, jawaban)) return { ok: false, galat: 'Bentuk jawaban tidak sesuai soal.' }
  const { error } = await db()
    .from('answers')
    .upsert({ attempt_id: a.id, question_id: questionId, jawaban, ragu: ragu === true }, { onConflict: 'attempt_id,question_id' })
  return error ? { ok: false, galat: 'Belum tersimpan.' } : { ok: true }
}

export type Progres = { selesai: true } | { selesai: false; kini: number; jawaban: Record<string, { jawaban: Jawaban; ragu: boolean }> }

/**
 * Jawaban tersimpan dan jam server terbaru. Dipanggil setiap halaman tes tampil, karena tombol mundur/maju
 * browser memulihkan halaman dari cache router dengan data saat pertama dibuka.
 */
export async function progresTes(attemptId: string): Promise<Progres> {
  const s = await aksiUntuk('peserta')
  const a = await percobaanMilik(attemptId, s.id)
  if (!a || a.selesai_at || Date.now() > Date.parse(a.batas_at) + TENGGANG_MS) return { selesai: true }
  const baris = await jawabanPercobaan(a.id)
  return { selesai: false, kini: Date.now(), jawaban: Object.fromEntries(baris.map((j) => [j.question_id, { jawaban: j.jawaban, ragu: j.ragu }])) }
}

/**
 * Laporkan soal yang dianggap keliru dari halaman review, boleh dengan saran jawaban yang benar.
 * Laporan terbuka yang sama diperbarui, tidak digandakan.
 */
export async function laporkanSoal(
  attemptId: string,
  questionId: string,
  alasan: string,
  catatan: string,
  saranMentah: unknown = null,
): Promise<{ ok?: true; galat?: string }> {
  const s = await aksiUntuk('peserta')
  if (!alasanSah(alasan)) return { galat: 'Pilih alasan laporan.' }
  const teks =
    String(catatan ?? '')
      .trim()
      .slice(0, 500) || null
  const a = await percobaanMilik(attemptId, s.id)
  if (!a?.selesai_at || !a.urutan_soal.includes(questionId)) return { galat: 'Soal ini tidak ada di try out yang sudah kamu kumpulkan.' }
  const q = pasti(
    await db().from('questions').select('tipe,pertanyaan,opsi').eq('id', questionId).maybeSingle<Pick<Soal, 'tipe' | 'pertanyaan' | 'opsi'>>(),
  )
  if (!q) return { galat: 'Soal ini sudah dihapus admin.' }
  const saran = rapikanSaran(q, saranMentah)
  const ada = await db()
    .from('laporan')
    .select('id')
    .eq('user_id', s.id)
    .eq('question_id', questionId)
    .eq('status', 'baru')
    .maybeSingle<{ id: string }>()
  if (ada.error) return { galat: pesanGalatLaporan(ada.error) }
  const simpan = (isi: Record<string, unknown>) =>
    ada.data
      ? db().from('laporan').update(isi).eq('id', ada.data.id)
      : db()
          .from('laporan')
          .insert({ question_id: questionId, user_id: s.id, ...isi })
  let { error } = await simpan({ alasan, catatan: teks, attempt_id: a.id, saran })
  // Kolom saran belum ada (migrasi 20261130010000 belum dijalankan): kirim laporan tanpa saran.
  if (error?.code === 'PGRST204') ({ error } = await simpan({ alasan, catatan: teks, attempt_id: a.id }))
  return error ? { galat: pesanGalatLaporan(error) } : { ok: true }
}

export async function kumpulkan(attemptId: string) {
  const s = await aksiUntuk('peserta')
  const a = await percobaanMilik(attemptId, s.id)
  if (!a) redirect('/beranda')
  if (!a.selesai_at) await kumpulkanPercobaan(a)
  redirect(`/hasil/${a.id}`)
}

/** Tautan unggah untuk foto profil baru. Browser memotong dan mengecilkan fotonya dulu menjadi JPG 256 piksel. */
export async function siapkanFoto(): Promise<{ ok: true; path: string; url: string } | { ok: false; galat: string }> {
  const s = await aksiUntuk('peserta')
  const path = `foto/${s.id}/${randomUUID()}.jpg`
  const { data, error } = await db().storage.from('gambar').createSignedUploadUrl(path)
  if (error || !data) return { ok: false, galat: 'Tautan unggah belum bisa dibuat. Coba lagi.' }
  return { ok: true, path, url: data.signedUrl }
}

/** Pasang foto yang sudah diunggah sebagai foto profil, lalu hapus foto lama. */
export async function simpanFoto(path: string): Promise<{ ok?: true; galat?: string }> {
  const s = await aksiUntuk('peserta')
  if (!POLA_FOTO.test(String(path)) || !path.startsWith(`foto/${s.id}/`)) return { galat: 'Foto tidak dikenal. Unggah ulang.' }
  const gudang = db().storage.from('gambar')
  const nama = path.split('/').pop()!
  const { data: daftar } = await gudang.list(`foto/${s.id}`, { search: nama })
  const berkas = daftar?.find((f) => f.name === nama)
  if (!berkas) return { galat: 'Foto belum sampai di server. Coba lagi.' }
  if ((berkas.metadata?.size ?? 0) > BATAS_FOTO) {
    await gudang.remove([path])
    return { galat: 'Foto terlalu besar. Pilih foto lain.' }
  }
  const { data: lama } = await db().from('users').select('foto').eq('id', s.id).maybeSingle<{ foto: string | null }>()
  const { error } = await db().from('users').update({ foto: path }).eq('id', s.id)
  if (error) {
    await gudang.remove([path])
    return { galat: error.code === 'PGRST204' ? 'Foto profil belum tersedia. Coba lagi nanti.' : 'Foto belum tersimpan. Coba lagi.' }
  }
  if (lama?.foto && lama.foto !== path) await gudang.remove([lama.foto])
  return { ok: true }
}

export async function hapusFoto(): Promise<{ ok?: true; galat?: string }> {
  const s = await aksiUntuk('peserta')
  const { data: lama } = await db().from('users').select('foto').eq('id', s.id).maybeSingle<{ foto: string | null }>()
  const { error } = await db().from('users').update({ foto: null }).eq('id', s.id)
  if (error) return { galat: 'Foto belum terhapus. Coba lagi.' }
  if (lama?.foto) await db().storage.from('gambar').remove([lama.foto])
  return { ok: true }
}
