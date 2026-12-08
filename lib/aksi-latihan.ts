'use server'
import { redirect } from 'next/navigation'
import type { StatusMulai } from './aksi-peserta'
import { db, pasti } from './db'
import { DETIK_BAWAAN, langkah, lewatWaktu, putaranBaru, soalBerikutnya, type KeadaanEndless, type Umpan } from './endless'
import {
  idBerkunci,
  keadaanDari,
  muatPermainan,
  normalBerjalan,
  perbarui,
  permainanAktif,
  permainanMilik,
  soalSatu,
  umpanDari,
} from './endless-server'
import { terbukaDiMinigame } from './minigame-server'
import { POLA_UUID, type Bank } from './percobaan'
import { aksiUntuk } from './sesi'
import { jawabanSah, nilaiJawaban } from './soal'

const DIKUNCI = 'Selesaikan dulu try out Normal yang sedang berjalan di bank ini. Kunci jawaban tidak dibuka selama try out berjalan.'

/** Mode Praktis: periksa satu jawaban lalu kirim kunci dan pembahasannya. Tidak ada yang disimpan. */
export async function periksaPraktis(questionId: string, jawaban: unknown): Promise<{ umpan?: Umpan; galat?: string }> {
  const s = await aksiUntuk('peserta')
  if (!POLA_UUID.test(String(questionId))) return { galat: 'Soal tidak ditemukan.' }
  const q = await soalSatu(questionId)
  if (!q?.punya_kunci) return { galat: 'Soal ini baru saja diubah atau dihapus admin. Lanjut ke soal berikutnya.' }
  if (!jawabanSah(q, jawaban)) return { galat: 'Bentuk jawaban tidak sesuai soal.' }
  // Bank yang belum terbit atau ditarik ke draf tidak membuka kunci, walau ID soalnya tersimpan dari kunjungan lama.
  const bank = pasti(await db().from('banks').select('status').eq('id', q.bank_id).maybeSingle<Pick<Bank, 'status'>>())
  if (bank?.status !== 'siap') return { galat: 'Bank soal ini belum siap dikerjakan. Pilih ujian lain di Beranda.' }
  if (await normalBerjalan(s.id, q.bank_id)) return { galat: DIKUNCI }
  const main = await permainanAktif(s.id, q.bank_id)
  if (main?.soal_mulai_at && main.urutan[main.posisi] === q.id) return { galat: 'Soal ini sedang terbuka di mode Endless. Jawab di sana dulu.' }
  if (await terbukaDiMinigame(s.id, q.id)) return { galat: 'Soal ini sedang terbuka di minigame. Jawab di sana dulu.' }
  return { umpan: umpanDari(q, nilaiJawaban(q, jawaban)) }
}

/** Mulai permainan Endless baru, atau lanjutkan yang masih berjalan di bank ini. */
export async function mulaiEndless(_: StatusMulai, form: FormData): Promise<StatusMulai> {
  const s = await aksiUntuk('peserta')
  const bankId = String(form.get('bankId') ?? '')
  if (!POLA_UUID.test(bankId)) return { galat: 'Bank soal tidak ditemukan.' }
  const aktif = await permainanAktif(s.id, bankId)
  if (aktif === undefined) return { galat: 'Mode Endless belum tersedia. Coba lagi nanti.' }
  if (aktif) redirect(`/endless/${aktif.id}`)
  if (await normalBerjalan(s.id, bankId)) return { galat: DIKUNCI }
  const bank = pasti(await db().from('banks').select('*').eq('id', bankId).maybeSingle<Bank>())
  if (!bank || bank.status !== 'siap') return { galat: 'Bank soal ini belum siap dikerjakan. Pilih ujian lain di Beranda.' }
  const ids = await idBerkunci(bankId)
  if (!ids.length) return { galat: 'Bank soal ini belum punya soal berkunci. Hubungi admin.' }
  const { data, error } = await db()
    .from('endless')
    .insert({
      user_id: s.id,
      bank_id: bankId,
      detik_per_soal: bank.detik_per_soal ?? DETIK_BAWAAN,
      urutan: putaranBaru(ids),
      soal_mulai_at: new Date().toISOString(),
    })
    .select('id')
    .single<{ id: string }>()
  if (error?.code === '23505') {
    // Tombol ditekan dua kali: permainan sudah dibuat oleh permintaan lain.
    const lain = await permainanAktif(s.id, bankId)
    if (lain) redirect(`/endless/${lain.id}`)
  }
  if (error || !data) return { galat: 'Mode Endless belum bisa dimulai karena gangguan server. Coba lagi.' }
  redirect(`/endless/${data.id}`)
}

type HasilAksi = { umpan?: Umpan; keadaan?: KeadaanEndless; galat?: string }

async function keadaanTerbaru(id: string, userId: string): Promise<HasilAksi> {
  const p = await permainanMilik(id, userId)
  if (!p) return { galat: 'Permainan tidak ditemukan.' }
  const m = await muatPermainan(p)
  return { keadaan: keadaanDari(m.p, m.soal) }
}

/** Jawab soal Endless yang sedang dibuka. Jawaban yang tiba setelah batas waktu (plus tenggang) dihitung habis. */
export async function jawabEndless(id: string, questionId: string, jawaban: unknown): Promise<HasilAksi> {
  const s = await aksiUntuk('peserta')
  const p = await permainanMilik(id, s.id)
  if (!p) return { galat: 'Permainan tidak ditemukan.' }
  // Sudah dijawab dari tab lain atau tombol ditekan dua kali: kirim keadaan terbaru saja.
  if (p.selesai_at || !p.soal_mulai_at || p.urutan[p.posisi] !== questionId) return keadaanTerbaru(id, s.id)
  if (await normalBerjalan(s.id, p.bank_id)) return { galat: DIKUNCI }
  const q = await soalSatu(questionId)
  if (!q?.punya_kunci) return { galat: 'Soal ini baru saja diubah admin, jadi dilewati.', ...(await keadaanTerbaru(id, s.id)) }
  const kini = Date.now()
  const habis = lewatWaktu(p, kini)
  if (!habis && !jawabanSah(q, jawaban)) return { galat: 'Bentuk jawaban tidak sesuai soal.' }
  const nilai = habis ? 'kosong' : nilaiJawaban(q, jawaban as Parameters<typeof nilaiJawaban>[1])
  const hasil = nilai === 'kosong' ? 'habis' : nilai
  const baru = await perbarui(p, langkah(p, hasil, kini), true)
  if (!baru) return keadaanTerbaru(id, s.id)
  return { umpan: umpanDari(q, hasil), keadaan: keadaanDari(baru, null) }
}

/** Buka soal berikutnya. Waktunya mulai dihitung sekarang. */
export async function lanjutEndless(id: string): Promise<HasilAksi> {
  const s = await aksiUntuk('peserta')
  const awal = await permainanMilik(id, s.id)
  if (!awal) return { galat: 'Permainan tidak ditemukan.' }
  const m = await muatPermainan(awal)
  if (m.p.selesai_at || m.p.soal_mulai_at) return { keadaan: keadaanDari(m.p, m.soal) }
  if (await normalBerjalan(s.id, m.p.bank_id)) return { galat: DIKUNCI }
  const maju = soalBerikutnya(m.p, new Set(await idBerkunci(m.p.bank_id)))
  const kini = new Date().toISOString()
  const baru = (await perbarui(m.p, maju ? { ...maju, soal_mulai_at: kini } : { selesai_at: kini }, false)) ?? (await permainanMilik(id, s.id))
  if (!baru) return { galat: 'Permainan tidak ditemukan.' }
  const q = baru.soal_mulai_at && !baru.selesai_at ? await soalSatu(baru.urutan[baru.posisi]) : null
  return { keadaan: keadaanDari(baru, q) }
}

export async function akhiriEndless(id: string) {
  const s = await aksiUntuk('peserta')
  const p = await permainanMilik(id, s.id)
  if (!p) redirect('/beranda')
  if (!p.selesai_at)
    pasti(await db().from('endless').update({ selesai_at: new Date().toISOString(), soal_mulai_at: null }).eq('id', p.id).is('selesai_at', null))
  redirect(`/endless/${p.id}`)
}
