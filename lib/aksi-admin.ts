'use server'
import bcrypt from 'bcryptjs'
import { randomInt, randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db, pasti } from './db'
import { bacaBerkas } from './format-bank'
import { kunciDariSaran, rapikanSaran } from './laporan'
import { POLA_UUID } from './percobaan'
import { aksiUntuk } from './sesi'
import { hitungKosong, punyaKunci, type Opsi, type Soal, type Tipe } from './soal'

const MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  json: 'application/json',
  zip: 'application/zip',
}
const POLA_PATH_GAMBAR = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(png|jpe?g|webp)$/

const EKSTENSI_SUARA = ['mp3', 'ogg', 'wav', 'm4a', 'webm']
/** Efek suara soundboard dibatasi kecil supaya cepat dimuat di layar pemain dan penonton. */
const BATAS_SUARA = 1024 * 1024

const ekstensi = (nama: string) => nama.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? ''

export type UnggahSiap = { ok: true; path: string; url: string } | { ok: false; galat: string }

/** Tautan unggah langsung ke Supabase Storage, supaya file besar tidak lewat batas 4,5 MB Vercel. */
export async function siapkanUnggah(jenis: 'impor' | 'gambar' | 'suara', namaFile: string, bankId?: string): Promise<UnggahSiap> {
  await aksiUntuk('admin')
  const ext = ekstensi(namaFile)
  let path: string
  if (jenis === 'impor') {
    if (ext !== 'json' && ext !== 'zip') return { ok: false, galat: 'File harus berakhiran .json atau .zip.' }
    path = `masuk/${randomUUID()}.${ext}`
  } else if (jenis === 'suara') {
    if (!EKSTENSI_SUARA.includes(ext)) return { ok: false, galat: 'Efek suara harus MP3, OGG, WAV, M4A, atau WEBM.' }
    path = `suara/${randomUUID()}.${ext}`
  } else {
    if (!['png', 'jpg', 'jpeg', 'webp'].includes(ext)) return { ok: false, galat: 'Gambar harus PNG, JPG, atau WEBP.' }
    if (!bankId || !POLA_UUID.test(bankId)) return { ok: false, galat: 'Bank soal tidak ditemukan.' }
    path = `${bankId}/${randomUUID()}.${ext}`
  }
  const { data, error } = await db()
    .storage.from(jenis === 'suara' ? 'gambar' : jenis)
    .createSignedUploadUrl(path)
  if (error || !data) return { ok: false, galat: 'Tautan unggah belum bisa dibuat. Coba lagi.' }
  return { ok: true, path, url: data.signedUrl }
}

export type StatusImpor = { ok: true; bankId: string } | { ok: false; galat: string[] }

export async function prosesImpor(path: string, namaFile: string): Promise<StatusImpor> {
  await aksiUntuk('admin')
  if (!/^masuk\/[0-9a-f-]{36}\.(json|zip)$/.test(path)) return { ok: false, galat: ['File unggahan tidak dikenal. Unggah ulang.'] }
  const gudang = db().storage.from('impor')
  try {
    const { data: blob, error } = await gudang.download(path)
    if (error || !blob) return { ok: false, galat: ['File belum sampai di server. Unggah ulang.'] }
    const berkas = await bacaBerkas(path, new Uint8Array(await blob.arrayBuffer()))
    if (!berkas.ok) return berkas

    const bankId = randomUUID()
    const peta = new Map<string, string>()
    try {
      const daftar = [...berkas.gambar]
      for (let i = 0; i < daftar.length; i += 5) {
        await Promise.all(
          daftar.slice(i, i + 5).map(async ([ref, isi]) => {
            const ext = ekstensi(ref)
            const tujuan = `${bankId}/${randomUUID()}.${ext}`
            pasti(await db().storage.from('gambar').upload(tujuan, isi, { contentType: MIME[ext] }))
            peta.set(ref, tujuan)
          }),
        )
      }
      const ganti = (r: string) => peta.get(r) ?? r
      const soal = berkas.bank.soal.map((s) => ({
        ...s,
        gambar: s.gambar.map(ganti),
        opsi: s.opsi.map((o) => (o.gambar ? { ...o, gambar: ganti(o.gambar) } : o)),
      }))
      const { judul, mapel, jumlah_soal_per_tes, durasi_menit } = berkas.bank
      pasti(
        await db().rpc('impor_bank', {
          p_bank: { id: bankId, judul, mapel, jumlah_soal_per_tes, durasi_menit, nama_file_sumber: namaFile.slice(0, 200) },
          p_soal: soal,
        }),
      )
    } catch (e) {
      console.error('Impor gagal', e)
      if (peta.size)
        await db()
          .storage.from('gambar')
          .remove([...peta.values()])
      return { ok: false, galat: ['Bank soal belum tersimpan karena gangguan server. Tidak ada yang disimpan, coba unggah ulang.'] }
    }
    revalidatePath('/admin')
    return { ok: true, bankId }
  } finally {
    await gudang.remove([path])
  }
}

type SoalTersimpan = Pick<Soal, 'id' | 'bank_id' | 'pertanyaan' | 'gambar' | 'opsi' | 'gambar_hilang'>

async function ambilSoal(id: string) {
  if (!POLA_UUID.test(id)) return null
  return pasti(await db().from('questions').select('id,bank_id,pertanyaan,gambar,opsi,gambar_hilang').eq('id', id).maybeSingle<SoalTersimpan>())
}

const sentuhBank = async (bankId: string) => {
  await db().from('banks').update({ updated_at: new Date().toISOString() }).eq('id', bankId)
}

export type DataSoal = Pick<Soal, 'tipe' | 'konteks' | 'pertanyaan' | 'opsi' | 'kunci' | 'pembahasan' | 'acak_opsi'>
export type StatusSoal = { ok: true; punya_kunci: boolean } | { ok: false; galat: string }

const teksPendek = (x: unknown, maks: number) => typeof x === 'string' && x.length <= maks

export async function simpanSoal(id: string, d: DataSoal): Promise<StatusSoal> {
  await aksiUntuk('admin')
  const lama = await ambilSoal(id)
  if (!lama) return { ok: false, galat: 'Soal tidak ditemukan.' }
  const tipe = d.tipe as Tipe
  if (!['pilihan_ganda', 'kotak_centang', 'isian'].includes(tipe)) return { ok: false, galat: 'Tipe soal tidak dikenal.' }
  if (
    !teksPendek(d.pertanyaan, 20000) ||
    !(d.konteks === null || teksPendek(d.konteks, 20000)) ||
    !(d.pembahasan === null || teksPendek(d.pembahasan, 20000))
  )
    return { ok: false, galat: 'Teks soal terlalu panjang.' }
  if (typeof d.acak_opsi !== 'boolean') return { ok: false, galat: 'Pengaturan acak opsi tidak sah.' }

  const opsi: Opsi[] = []
  let kunci: unknown[] = []
  if (tipe === 'isian') {
    if (
      !Array.isArray(d.kunci) ||
      d.kunci.length > hitungKosong(d.pertanyaan) ||
      !d.kunci.every((k) => Array.isArray(k) && k.every((x) => teksPendek(x, 500)))
    )
      return { ok: false, galat: 'Kunci isian tidak sah.' }
    kunci = d.kunci
  } else {
    if (!Array.isArray(d.opsi) || d.opsi.length < 2 || d.opsi.length > 5) return { ok: false, galat: 'Opsi harus 2 sampai 5.' }
    const gambarLama = new Map(lama.opsi.map((o) => [o.id, o.gambar]))
    for (const o of d.opsi) {
      if (typeof o?.id !== 'string' || !/^[A-Za-z0-9_-]{1,20}$/.test(o.id) || !teksPendek(o.teks, 5000))
        return { ok: false, galat: 'Opsi tidak sah.' }
      const g = gambarLama.get(o.id)
      opsi.push(g ? { id: o.id, teks: o.teks, gambar: g } : { id: o.id, teks: o.teks })
    }
    const ids = new Set(opsi.map((o) => o.id))
    if (ids.size !== opsi.length) return { ok: false, galat: 'Id opsi ganda.' }
    if (!Array.isArray(d.kunci) || !d.kunci.every((k) => typeof k === 'string' && ids.has(k)) || new Set(d.kunci).size !== d.kunci.length)
      return { ok: false, galat: 'Kunci tidak cocok dengan opsi.' }
    if (tipe === 'pilihan_ganda' && d.kunci.length > 1) return { ok: false, galat: 'Pilihan ganda hanya boleh punya satu kunci.' }
    kunci = d.kunci
  }
  const punya = punyaKunci({ tipe, pertanyaan: d.pertanyaan, opsi, kunci })
  const { error } = await db()
    .from('questions')
    .update({
      tipe,
      konteks: d.konteks?.trim() ? d.konteks : null,
      pertanyaan: d.pertanyaan,
      opsi,
      kunci,
      pembahasan: d.pembahasan?.trim() ? d.pembahasan : null,
      acak_opsi: d.acak_opsi,
      punya_kunci: punya,
    })
    .eq('id', id)
  if (error) return { ok: false, galat: 'Belum tersimpan.' }
  await sentuhBank(lama.bank_id)
  return { ok: true, punya_kunci: punya }
}

export type StatusGambar = { ok: true; gambar: string[]; gambar_hilang: string[]; opsi: Opsi[] } | { ok: false; galat: string }

/**
 * Pasang gambar yang sudah diunggah. `ganti` = path gambar yang belum ada, untuk diganti dengan file ini.
 * `opsiId` = jadikan gambar opsi itu, menggantikan gambar opsinya yang lama.
 */
export async function tambahGambar(questionId: string, path: string, ganti?: string, opsiId?: string): Promise<StatusGambar> {
  await aksiUntuk('admin')
  const q = await ambilSoal(questionId)
  if (!q) return { ok: false, galat: 'Soal tidak ditemukan.' }
  if (!POLA_PATH_GAMBAR.test(path) || !path.startsWith(`${q.bank_id}/`)) return { ok: false, galat: 'Path gambar tidak sah.' }
  const { data: ada } = await db().storage.from('gambar').exists(path)
  if (!ada) return { ok: false, galat: 'Gambar belum terunggah. Coba lagi.' }

  let { gambar, gambar_hilang, opsi } = q
  let buang: string | undefined
  if (opsiId) {
    const lama = opsi.find((o) => o.id === opsiId)
    if (!lama) return { ok: false, galat: 'Opsi ini belum tersimpan. Tunggu sebentar sampai tersimpan, lalu unggah lagi.' }
    if (lama.gambar && gambar_hilang.includes(lama.gambar)) gambar_hilang = gambar_hilang.filter((g) => g !== lama.gambar)
    else if (lama.gambar?.startsWith(`${q.bank_id}/`)) buang = lama.gambar
    opsi = opsi.map((o) => (o.id === opsiId ? { ...o, gambar: path } : o))
  } else if (ganti && gambar_hilang.includes(ganti)) {
    gambar = gambar.map((g) => (g === ganti ? path : g))
    opsi = opsi.map((o) => (o.gambar === ganti ? { ...o, gambar: path } : o))
    gambar_hilang = gambar_hilang.filter((g) => g !== ganti)
  } else {
    gambar = [...gambar, path]
  }
  pasti(await db().from('questions').update({ gambar, gambar_hilang, opsi }).eq('id', q.id))
  if (buang) await db().storage.from('gambar').remove([buang])
  await sentuhBank(q.bank_id)
  return { ok: true, gambar, gambar_hilang, opsi }
}

export async function hapusGambar(questionId: string, ref: string): Promise<StatusGambar> {
  await aksiUntuk('admin')
  const q = await ambilSoal(questionId)
  if (!q) return { ok: false, galat: 'Soal tidak ditemukan.' }
  const gambar = q.gambar.filter((g) => g !== ref)
  const gambar_hilang = q.gambar_hilang.filter((g) => g !== ref)
  const opsi = q.opsi.map((o) => (o.gambar === ref ? { id: o.id, teks: o.teks } : o))
  pasti(await db().from('questions').update({ gambar, gambar_hilang, opsi }).eq('id', q.id))
  if (!q.gambar_hilang.includes(ref) && ref.startsWith(`${q.bank_id}/`)) await db().storage.from('gambar').remove([ref])
  await sentuhBank(q.bank_id)
  return { ok: true, gambar, gambar_hilang, opsi }
}

export type StatusPengaturan = { ok?: boolean; galat?: string }

export async function simpanPengaturan(bankId: string, _: StatusPengaturan, form: FormData): Promise<StatusPengaturan> {
  await aksiUntuk('admin')
  const judul = String(form.get('judul') ?? '').trim()
  const mapel = String(form.get('mapel') ?? '').trim()
  const jumlah = Number(form.get('jumlah_soal_per_tes'))
  const durasi = Number(form.get('durasi_menit'))
  const papanSimbol = form.get('papan_simbol') === 'on'
  const detik = Number(form.get('detik_per_soal'))
  if (!judul || judul.length > 120) return { galat: 'Judul wajib diisi, maksimal 120 karakter.' }
  if (mapel.length > 80) return { galat: 'Mapel maksimal 80 karakter.' }
  if (!Number.isInteger(jumlah) || jumlah < 1 || jumlah > 500) return { galat: 'Jumlah soal per tes harus 1 sampai 500.' }
  if (!Number.isInteger(durasi) || durasi < 1 || durasi > 600) return { galat: 'Durasi harus 1 sampai 600 menit.' }
  if (!Number.isInteger(detik) || detik < 10 || detik > 600) return { galat: 'Waktu per soal Endless harus 10 sampai 600 detik.' }
  const isi = { judul, mapel, jumlah_soal_per_tes: jumlah, durasi_menit: durasi, papan_simbol: papanSimbol, updated_at: new Date().toISOString() }
  let { error } = await db()
    .from('banks')
    .update({ ...isi, detik_per_soal: detik })
    .eq('id', bankId)
  // Kolom detik_per_soal belum ada (migrasi 20261202000000 belum dijalankan): simpan pengaturan lainnya.
  if (error?.code === 'PGRST204') ({ error } = await db().from('banks').update(isi).eq('id', bankId))
  if (error) return { galat: 'Pengaturan belum tersimpan. Coba lagi.' }
  revalidatePath(`/admin/bank/${bankId}`)
  return { ok: true }
}

export async function ubahStatus(bankId: string, status: 'siap' | 'draf'): Promise<{ galat?: string }> {
  await aksiUntuk('admin')
  if (status === 'siap') {
    const { count: total } = await db().from('questions').select('id', { count: 'exact', head: true }).eq('bank_id', bankId)
    const { count: kurang } = await db().from('questions').select('id', { count: 'exact', head: true }).eq('bank_id', bankId).eq('punya_kunci', false)
    if (!total) return { galat: 'Bank ini belum punya soal.' }
    if (kurang) return { galat: `Masih ada ${kurang} soal tanpa kunci. Lengkapi dulu kuncinya.` }
  }
  const { error } = await db().from('banks').update({ status, updated_at: new Date().toISOString() }).eq('id', bankId)
  if (error) return { galat: 'Status belum berubah. Coba lagi.' }
  revalidatePath(`/admin/bank/${bankId}`)
  return {}
}

export async function hapusBank(bankId: string) {
  await aksiUntuk('admin')
  if (!POLA_UUID.test(bankId)) redirect('/admin')
  const gudang = db().storage.from('gambar')
  for (;;) {
    const { data } = await gudang.list(bankId, { limit: 1000 })
    if (!data?.length) break
    pasti(await gudang.remove(data.map((f) => `${bankId}/${f.name}`)))
    if (data.length < 1000) break
  }
  pasti(
    await db()
      .storage.from('impor')
      .remove([`ekspor/${bankId}.json`, `ekspor/${bankId}.zip`]),
  )
  pasti(await db().from('banks').delete().eq('id', bankId))
  revalidatePath('/admin')
  redirect('/admin')
}

const HURUF_SANDI = 'abcdefghjkmnpqrstuvwxyz23456789'

export async function aturUlangSandi(userId: string): Promise<{ sandi?: string; galat?: string }> {
  await aksiUntuk('admin')
  if (!POLA_UUID.test(userId)) return { galat: 'Akun tidak ditemukan.' }
  const sandi = Array.from({ length: 10 }, () => HURUF_SANDI[randomInt(HURUF_SANDI.length)]).join('')
  const { data, error } = await db()
    .from('users')
    .update({ password_hash: await bcrypt.hash(sandi, 10) })
    .eq('id', userId)
    .eq('role', 'peserta')
    .select('id')
  if (error || !data?.length) return { galat: 'Kata sandi belum diatur ulang. Coba lagi.' }
  return { sandi }
}

/** Berkas foto profil peserta di Storage (biasanya satu). */
async function berkasFoto(userId: string) {
  const { data } = await db().storage.from('gambar').list(`foto/${userId}`)
  return (data ?? []).map((f) => `foto/${userId}/${f.name}`)
}

export async function hapusPeserta(userId: string): Promise<{ galat?: string }> {
  await aksiUntuk('admin')
  if (!POLA_UUID.test(userId)) return { galat: 'Akun tidak ditemukan.' }
  const foto = await berkasFoto(userId)
  const { error } = await db().from('users').delete().eq('id', userId).eq('role', 'peserta')
  if (error) return { galat: 'Akun belum terhapus. Coba lagi.' }
  if (foto.length) await db().storage.from('gambar').remove(foto)
  revalidatePath('/admin/peserta')
  return {}
}

/** Hapus foto profil peserta yang tidak pantas. Peserta tetap bisa memasang foto lain. */
export async function hapusFotoPeserta(userId: string) {
  await aksiUntuk('admin')
  if (!POLA_UUID.test(userId)) return
  const foto = await berkasFoto(userId)
  pasti(await db().from('users').update({ foto: null }).eq('id', userId).eq('role', 'peserta'))
  if (foto.length) await db().storage.from('gambar').remove(foto)
  revalidatePath(`/admin/peserta/${userId}`)
}

/** Tandai laporan soal sudah ditangani (atau buka lagi). Dipakai sebagai aksi form di halaman Laporan. */
export async function ubahStatusLaporan(id: string, status: 'baru' | 'selesai') {
  await aksiUntuk('admin')
  if (!POLA_UUID.test(id) || (status !== 'baru' && status !== 'selesai')) return
  const { error } = await db()
    .from('laporan')
    .update({ status, selesai_at: status === 'selesai' ? new Date().toISOString() : null })
    .eq('id', id)
  // Membuka lagi bisa bentrok dengan laporan baru dari peserta yang sama untuk soal yang sama (indeks unik).
  if (error && error.code !== '23505') throw new Error(`Database: ${error.message}`)
  revalidatePath('/admin', 'layout')
}

/**
 * Terapkan saran jawaban dari laporan ke kunci soal, lalu tandai laporan selesai.
 * Pilihan ganda/kotak centang: kunci diganti saran. Isian: saran ditambahkan ke jawaban yang diterima.
 * Nilai percobaan yang sudah dikumpulkan tidak berubah; kunci baru berlaku untuk try out berikutnya.
 */
export async function terapkanSaran(id: string) {
  await aksiUntuk('admin')
  if (!POLA_UUID.test(id)) return
  const l = pasti(
    await db().from('laporan').select('id,question_id,saran').eq('id', id).maybeSingle<{ id: string; question_id: string; saran: unknown }>(),
  )
  if (!l) return
  const q = pasti(
    await db()
      .from('questions')
      .select('id,bank_id,tipe,pertanyaan,opsi,kunci')
      .eq('id', l.question_id)
      .maybeSingle<Pick<Soal, 'id' | 'bank_id' | 'tipe' | 'pertanyaan' | 'opsi' | 'kunci'>>(),
  )
  const saran = q && rapikanSaran(q, l.saran)
  if (!q || !saran) throw new Error('Saran ini tidak lagi cocok dengan soalnya. Perbaiki lewat editor.')
  const kunci = kunciDariSaran(q, saran)
  pasti(
    await db()
      .from('questions')
      .update({ kunci, punya_kunci: punyaKunci({ ...q, kunci }) })
      .eq('id', q.id),
  )
  await sentuhBank(q.bank_id)
  pasti(await db().from('laporan').update({ status: 'selesai', selesai_at: new Date().toISOString() }).eq('id', l.id))
  revalidatePath('/admin', 'layout')
}

/**
 * Hapus satu soal dari bank, beserta gambarnya di Storage. Jawaban peserta dan laporan untuk soal ini ikut terhapus
 * (cascade), jadi soal ini tidak tampil lagi di review; nilai yang sudah tersimpan di percobaan tidak berubah.
 */
export async function hapusSoal(questionId: string): Promise<{ ok: boolean; galat?: string }> {
  await aksiUntuk('admin')
  const q = await ambilSoal(questionId)
  if (!q) return { ok: false, galat: 'Soal tidak ditemukan. Mungkin sudah dihapus.' }
  const { error } = await db().from('questions').delete().eq('id', q.id)
  if (error) return { ok: false, galat: 'Soal belum terhapus. Coba lagi.' }
  // Hanya berkas milik bank ini yang benar-benar sudah diunggah; path "belum ada" tidak punya berkas.
  const berkas = [...q.gambar, ...q.opsi.flatMap((o) => (o.gambar ? [o.gambar] : []))].filter(
    (ref) => !q.gambar_hilang.includes(ref) && ref.startsWith(`${q.bank_id}/`),
  )
  if (berkas.length)
    await db()
      .storage.from('gambar')
      .remove([...new Set(berkas)])
  await sentuhBank(q.bank_id)
  revalidatePath('/admin')
  return { ok: true }
}

/** Simpan efek suara soundboard yang sudah diunggah ke bucket gambar, folder suara/. */
export async function simpanSuara(path: string, nama: string): Promise<{ galat?: string }> {
  await aksiUntuk('admin')
  if (!/^suara\/[0-9a-f-]{36}\.(mp3|ogg|wav|m4a|webm)$/.test(String(path))) return { galat: 'Berkas tidak dikenal. Unggah ulang.' }
  const gudang = db().storage.from('gambar')
  const n = String(nama ?? '').trim()
  if (!n || n.length > 30) {
    await gudang.remove([path])
    return { galat: 'Nama suara harus 1 sampai 30 karakter.' }
  }
  const berkas = path.split('/')[1]
  const { data } = await gudang.list('suara', { search: berkas })
  const b = data?.find((f) => f.name === berkas)
  if (!b) return { galat: 'Berkas belum sampai di server. Coba lagi.' }
  if ((b.metadata?.size ?? 0) > BATAS_SUARA) {
    await gudang.remove([path])
    return { galat: 'Berkas lebih dari 1 MB. Potong suaranya supaya lebih pendek.' }
  }
  const { error } = await db().from('suara').insert({ nama: n, path })
  if (error) {
    await gudang.remove([path])
    return { galat: error.code === 'PGRST205' ? 'Soundboard belum tersedia. Jalankan migrasi terbaru.' : 'Suara belum tersimpan. Coba lagi.' }
  }
  revalidatePath('/admin/suara')
  return {}
}

export async function hapusSuara(id: string) {
  await aksiUntuk('admin')
  if (!POLA_UUID.test(id)) return
  const { data } = await db().from('suara').delete().eq('id', id).select('path')
  if (data?.[0]) await db().storage.from('gambar').remove([data[0].path])
  revalidatePath('/admin/suara')
}

/** Whitelist: izinkan akun peserta yang sudah mengirim nama asli untuk masuk. */
export async function setujuiAkun(userId: string): Promise<{ galat?: string }> {
  await aksiUntuk('admin')
  if (!POLA_UUID.test(userId)) return { galat: 'Akun tidak ditemukan.' }
  const { data, error } = await db()
    .from('users')
    .update({ disetujui_at: new Date().toISOString() })
    .eq('id', userId)
    .eq('role', 'peserta')
    .not('nama_asli', 'is', null)
    .select('id')
  if (error) return { galat: 'Belum tersimpan. Coba lagi.' }
  if (!data?.length) return { galat: 'Akun ini belum mengirim nama asli.' }
  // Layout admin ikut dimuat ulang supaya lencana menu Peserta berkurang.
  revalidatePath('/admin', 'layout')
  return {}
}

/** Blokir atau buka blokir akun peserta. Akun yang diblokir langsung keluar dan tidak bisa masuk lagi. */
export async function blokirAkun(userId: string, blokir: boolean): Promise<{ galat?: string }> {
  await aksiUntuk('admin')
  if (!POLA_UUID.test(userId)) return { galat: 'Akun tidak ditemukan.' }
  const { data, error } = await db()
    .from('users')
    .update({ diblokir_at: blokir ? new Date().toISOString() : null })
    .eq('id', userId)
    .eq('role', 'peserta')
    .select('id')
  if (error?.code === 'PGRST204' || error?.code === '42703') return { galat: 'Fitur blokir belum tersedia. Jalankan migrasi terbaru.' }
  if (error || !data?.length) return { galat: 'Belum tersimpan. Coba lagi.' }
  if (blokir) await db().from('duel_antrean').delete().eq('user_id', userId)
  revalidatePath('/admin/peserta')
  return {}
}

/**
 * Blokir semua perangkat yang pernah dipakai akun ini, sekaligus memblokir akunnya. Perangkat yang juga pernah dipakai
 * admin tidak ikut diblokir, supaya admin tidak mengunci dirinya sendiri.
 */
export async function blokirPerangkat(userId: string): Promise<{ jumlah?: number; galat?: string }> {
  const admin = await aksiUntuk('admin')
  if (!POLA_UUID.test(userId)) return { galat: 'Akun tidak ditemukan.' }
  const u = pasti<{ username: string } | null>(await db().from('users').select('username').eq('id', userId).eq('role', 'peserta').maybeSingle())
  if (!u) return { galat: 'Akun tidak ditemukan.' }
  const r = await db().from('perangkat').select('perangkat,user_id').in('user_id', [userId, admin.id])
  if (r.error) return { galat: 'Fitur blokir perangkat belum tersedia. Jalankan migrasi terbaru.' }
  const baris = pasti<{ perangkat: string; user_id: string }[]>(r)
  const milikAdmin = new Set(baris.filter((x) => x.user_id === admin.id).map((x) => x.perangkat))
  const ids = [...new Set(baris.filter((x) => x.user_id === userId && !milikAdmin.has(x.perangkat)).map((x) => x.perangkat))]
  if (ids.length) {
    const { error } = await db()
      .from('perangkat_blokir')
      .upsert(
        ids.map((perangkat) => ({ perangkat, username: u.username })),
        { onConflict: 'perangkat', ignoreDuplicates: true },
      )
    if (error) return { galat: 'Perangkat belum diblokir. Coba lagi.' }
  }
  const akun = await blokirAkun(userId, true)
  if (akun.galat) return akun
  return { jumlah: ids.length }
}

export async function cabutBlokirPerangkat(perangkat: string) {
  await aksiUntuk('admin')
  if (POLA_UUID.test(perangkat)) await db().from('perangkat_blokir').delete().eq('perangkat', perangkat)
  revalidatePath('/admin/peserta')
}
