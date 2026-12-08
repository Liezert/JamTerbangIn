'use server'
import { db, pasti } from './db'
import { POLA_UUID } from './percobaan'
import { dihitung, pangkat } from './peringkat'
import { muatPeringkat } from './peringkat-server'
import { tandatanganiSertifikat, type Sertifikat } from './sertifikat'
import { aksiUntuk } from './sesi'

export type HasilSertifikat = { url: string } | { galat: string }

/**
 * Menerbitkan e-sertifikat milik peserta yang sedang masuk. Angkanya dihitung ulang di server saat itu juga, jadi
 * peserta tidak bisa mengirim nilai sendiri. Nilai terbaik memakai try out yang dihitung (seperti profil dan peringkat).
 */
export async function terbitkanSertifikat(jenis: 'pangkat' | 'nilai', bankId?: string): Promise<HasilSertifikat> {
  const s = await aksiUntuk('peserta')
  const { daftar, percobaan } = await muatPeringkat()
  const milik = percobaan.filter((a) => a.user_id === s.id && dihitung(a))
  let data: Sertifikat
  if (jenis === 'pangkat') {
    if (!milik.length) return { galat: 'Kumpulkan try out dulu, minimal separuh soal dijawab, untuk mendapat sertifikat pangkat.' }
    const posisi = daftar.find((r) => r.user_id === s.id)
    data = {
      j: 'pangkat',
      u: s.username,
      p: pangkat(milik.length).nama,
      n: milik.length,
      r: posisi?.peringkat ?? null,
      dari: daftar.length,
      t: new Date().toISOString(),
    }
  } else {
    if (!bankId || !POLA_UUID.test(bankId)) return { galat: 'Ujian tidak ditemukan.' }
    const diBank = milik.filter((a) => a.bank_id === bankId)
    if (!diBank.length) return { galat: 'Belum ada try out yang dihitung di ujian ini.' }
    // Nilai tertinggi; jika sama, yang lebih dulu dicapai.
    const terbaik = diBank.reduce((a, b) =>
      (b.nilai ?? 0) > (a.nilai ?? 0) || ((b.nilai ?? 0) === (a.nilai ?? 0) && b.selesai_at! < a.selesai_at!) ? b : a,
    )
    const bank = pasti<{ judul: string; mapel: string } | null>(await db().from('banks').select('judul,mapel').eq('id', bankId).maybeSingle())
    if (!bank) return { galat: 'Ujian tidak ditemukan.' }
    data = {
      j: 'nilai',
      u: s.username,
      b: bank.judul,
      m: bank.mapel ?? '',
      v: terbaik.nilai ?? 0,
      k: terbaik.nomor_percobaan,
      t: terbaik.selesai_at!,
    }
  }
  return { url: `/sertifikat/${await tandatanganiSertifikat(data)}` }
}
