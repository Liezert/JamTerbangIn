import 'server-only'
import type { ItemPembahasan } from '@/components/Pembahasan'
import { db, pasti, semua, urlGambar } from './db'
import { lamaMenit } from './format'
import { hitungNilai, huruf, nilaiJawaban, normalisasi, soalPublik, type Hasil, type Jawaban, type Soal } from './soal'

export type Percobaan = {
  id: string
  user_id: string
  bank_id: string
  nomor_percobaan: number
  mulai_at: string
  batas_at: string
  selesai_at: string | null
  nilai: number | null
  benar: number | null
  salah: number | null
  kosong: number | null
  urutan_soal: string[]
  urutan_opsi: Record<string, string[]>
}

export type Bank = {
  id: string
  judul: string
  mapel: string
  status: 'draf' | 'siap'
  nama_file_sumber: string | null
  jumlah_soal_per_tes: number
  durasi_menit: number
  papan_simbol: boolean
  /** Batas waktu tiap soal di mode Endless. Kosong sebelum migrasi 20261202000000 dijalankan. */
  detik_per_soal?: number
  created_at: string
  updated_at: string
}

export const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
/** Jawaban try out Normal masih diterima sampai batas_at + tenggang ini (jaringan lambat). */
export const TENGGANG_MS = 10_000
export const KOLOM_SOAL = 'id,bank_id,kode,urutan,tipe,konteks,pertanyaan,gambar,opsi,kunci,pembahasan,acak_opsi,punya_kunci,gambar_hilang'

export const soalBank = (bankId: string) =>
  semua<Soal>((a, b) => db().from('questions').select(KOLOM_SOAL).eq('bank_id', bankId).order('urutan').order('id').range(a, b))

export async function percobaanMilik(id: string, userId: string): Promise<Percobaan | null> {
  if (!POLA_UUID.test(id)) return null
  const a = pasti(await db().from('attempts').select('*').eq('id', id).maybeSingle<Percobaan>())
  return a && a.user_id === userId ? a : null
}

/** Nilai seluruh jawaban dan tutup percobaan. Aman dipanggil dua kali. */
export async function kumpulkanPercobaan(a: Percobaan) {
  const soal = new Map((await soalBank(a.bank_id)).map((q) => [q.id, q]))
  const isian = pasti(await db().from('answers').select('question_id,jawaban').eq('attempt_id', a.id).limit(1000)) as {
    question_id: string
    jawaban: Jawaban
  }[]
  const jawaban = new Map(isian.map((r) => [r.question_id, r.jawaban]))
  const hitung = { benar: 0, salah: 0, kosong: 0 }
  const hasil = a.urutan_soal
    .filter((id) => soal.has(id))
    .map((id) => {
      const h = nilaiJawaban(soal.get(id)!, jawaban.get(id) ?? null)
      hitung[h]++
      return { question_id: id, hasil: h }
    })
  pasti(
    await db().rpc('kumpulkan_percobaan', {
      p_attempt: a.id,
      p_nilai: hitungNilai(hitung.benar, hasil.length),
      p_benar: hitung.benar,
      p_salah: hitung.salah,
      p_kosong: hitung.kosong,
      p_hasil: hasil,
    }),
  )
}

/** Kumpulkan otomatis percobaan peserta yang waktunya sudah habis. */
export async function selesaikanKedaluwarsa(userId: string) {
  const lewat = pasti(
    await db().from('attempts').select('*').eq('user_id', userId).is('selesai_at', null).lt('batas_at', new Date().toISOString()),
  ) as Percobaan[]
  for (const a of lewat) await kumpulkanPercobaan(a)
}

/** Hasil terakhir tiap soal yang pernah muncul untuk peserta di bank ini. */
export async function riwayatTerakhir(userId: string, bankId: string): Promise<Map<string, Hasil>> {
  const selesai = pasti(
    await db().from('attempts').select('id,nomor_percobaan').eq('user_id', userId).eq('bank_id', bankId).not('selesai_at', 'is', null),
  ) as { id: string; nomor_percobaan: number }[]
  if (!selesai.length) return new Map()
  const nomor = new Map(selesai.map((a) => [a.id, a.nomor_percobaan]))
  const baris = await semua<{ attempt_id: string; question_id: string; hasil: Hasil }>((a, b) =>
    db()
      .from('answers')
      .select('attempt_id,question_id,hasil')
      .in('attempt_id', [...nomor.keys()])
      .not('hasil', 'is', null)
      .order('attempt_id')
      .order('question_id')
      .range(a, b),
  )
  baris.sort((p, q) => nomor.get(p.attempt_id)! - nomor.get(q.attempt_id)!)
  return new Map(baris.map((r) => [r.question_id, r.hasil]))
}

// Dipindah ke format.ts agar bisa dipakai modul yang diuji tanpa database; diekspor ulang untuk impor lama.
export { lamaMenit }

type RingkasMasuk = Pick<Percobaan, 'id' | 'nomor_percobaan' | 'mulai_at' | 'selesai_at' | 'nilai'>

/** Nilai terbaik, jumlah percobaan, dan jam terbang dihitung dari daftar percobaan, tidak disimpan terpisah. */
export function ringkas<T extends RingkasMasuk>(daftar: T[]) {
  const selesai = daftar.filter((a) => a.selesai_at).sort((a, b) => a.nomor_percobaan - b.nomor_percobaan)
  return {
    selesai,
    terbaik: selesai.length ? Math.max(...selesai.map((a) => a.nilai ?? 0)) : null,
    jumlah: selesai.length,
    menit: selesai.reduce((t, a) => t + lamaMenit(a), 0),
    aktif: daftar.find((a) => !a.selesai_at) ?? null,
    terakhir: selesai.at(-1) ?? null,
    nomorBerikutnya: daftar.length + 1,
  }
}

type BarisJawaban = { question_id: string; jawaban: Jawaban; ragu: boolean; hasil: Hasil | null }

export const jawabanPercobaan = (attemptId: string) =>
  db()
    .from('answers')
    .select('question_id,jawaban,ragu,hasil')
    .eq('attempt_id', attemptId)
    .limit(1000)
    .then((r) => pasti<BarisJawaban[]>(r))

/** Pembahasan per soal, dengan urutan soal dan opsi yang sama seperti saat peserta mengerjakan. */
export function itemPembahasan(a: Pick<Percobaan, 'urutan_soal' | 'urutan_opsi'>, soal: Soal[], jawaban: BarisJawaban[]): ItemPembahasan[] {
  const petaSoal = new Map(soal.map((q) => [q.id, q]))
  const petaJawaban = new Map(jawaban.map((j) => [j.question_id, j]))
  return a.urutan_soal
    .filter((qid) => petaSoal.has(qid))
    .map((qid, i) => {
      const q = petaSoal.get(qid)!
      const j = petaJawaban.get(qid)
      const p = soalPublik(q, a.urutan_opsi[qid], urlGambar)
      const dipilih = new Set(Array.isArray(j?.jawaban) ? j.jawaban : j?.jawaban ? [j.jawaban] : [])
      const kunci = new Set(q.tipe === 'isian' ? [] : (q.kunci as string[]))
      const isi = Array.isArray(j?.jawaban) ? j.jawaban : []
      return {
        id: q.id,
        nomor: i + 1,
        tipe: q.tipe,
        konteks: q.konteks,
        pertanyaan: q.pertanyaan,
        gambar: p.gambar,
        opsi: p.opsi.map((o, k) => ({ ...o, huruf: huruf(k), dipilih: dipilih.has(o.id), kunci: kunci.has(o.id) })),
        isian:
          q.tipe === 'isian'
            ? (q.kunci as string[][]).map((d, k) => ({
                jawaban: isi[k] ?? '',
                diterima: d,
                cocok: d.some((x) => normalisasi(x) === normalisasi(isi[k] ?? '')),
              }))
            : [],
        hasil: j?.hasil ?? 'kosong',
        ragu: j?.ragu ?? false,
        pembahasan: q.pembahasan,
      }
    })
}
