// Membaca, memeriksa, dan menulis ulang file bank soal sesuai format-bank-soal.md.
import JSZip from 'jszip'
import { adaRumus } from './rumus'
import { hitungKosong, normalisasi, punyaKunci, type Opsi, type Soal, type Tipe } from './soal'

export const FORMAT = 'jamterbangin.bank-soal'
export const VERSI = 1
export const POLA_GAMBAR = /\.(png|jpe?g|webp)$/i
export const BATAS_GAMBAR = 5 * 1024 * 1024
const TIPE_SAH: Tipe[] = ['pilihan_ganda', 'kotak_centang', 'isian']

type IsiSoal = Pick<Soal, 'kode' | 'tipe' | 'konteks' | 'pertanyaan' | 'gambar' | 'opsi' | 'kunci' | 'pembahasan' | 'acak_opsi'>
export type SoalImpor = IsiSoal & { urutan: number; punya_kunci: boolean; gambar_hilang: string[] }
export type BankImpor = { judul: string; mapel: string; jumlah_soal_per_tes: number; durasi_menit: number; soal: SoalImpor[] }
export type Periksa = { ok: true; bank: BankImpor; peringatan: string[] } | { ok: false; galat: string[] }

const objek = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const teksAtauKosong = (x: unknown) => x === undefined || x === null || typeof x === 'string'
const bulat = (x: unknown, min: number, max: number) => Number.isInteger(x) && (x as number) >= min && (x as number) <= max
const teksBersih = (x: unknown) => (typeof x === 'string' && x.trim() ? x.trim() : null)

/** Rapikan path di dalam ZIP: garis miring, '.', dan '..'. */
export function normalPath(p: string) {
  const bagian: string[] = []
  for (const s of p.replace(/\\/g, '/').split('/')) {
    if (s === '' || s === '.') continue
    if (s === '..') bagian.pop()
    else bagian.push(s)
  }
  return bagian.join('/')
}

/**
 * Periksa isi file. `isiZip` = daftar path file di dalam ZIP (relatif ke folder file .json),
 * atau null untuk file .json biasa (gambar tidak bisa diperiksa, jadi ditandai belum ada).
 */
export function periksaBank(data: unknown, isiZip: ReadonlySet<string> | null): Periksa {
  const galat: string[] = []
  const peringatan: string[] = []
  if (!objek(data)) return { ok: false, galat: ['File harus berisi satu objek JSON.'] }
  if (data.format !== FORMAT) galat.push(`format: harus "${FORMAT}"`)
  if (data.versi !== VERSI) galat.push(`versi: harus ${VERSI}`)
  const judul = typeof data.judul === 'string' ? data.judul.trim() : ''
  if (!judul || judul.length > 120) galat.push('judul: wajib diisi, maksimal 120 karakter')
  if (!teksAtauKosong(data.mapel)) galat.push('mapel: harus teks')
  if (data.jumlah_soal_per_tes !== undefined && !bulat(data.jumlah_soal_per_tes, 1, 500))
    galat.push('jumlah_soal_per_tes: harus bilangan bulat 1 sampai 500')
  if (data.durasi_menit !== undefined && !bulat(data.durasi_menit, 1, 600))
    galat.push('durasi_menit: harus bilangan bulat 1 sampai 600')
  if (!Array.isArray(data.soal) || data.soal.length === 0) return { ok: false, galat: [...galat, 'soal: wajib berisi minimal satu soal'] }
  if (data.soal.length > 2000) return { ok: false, galat: [...galat, 'soal: maksimal 2000 soal per file'] }

  const dipakai = new Set<string>()
  const soal: SoalImpor[] = []
  data.soal.forEach((s, i) => {
    const hasil = periksaSoal(s, i, dipakai, isiZip, galat, peringatan)
    if (hasil) soal.push(hasil)
  })
  if (galat.length) return { ok: false, galat }
  return {
    ok: true,
    peringatan,
    bank: {
      judul,
      mapel: teksBersih(data.mapel) ?? '',
      jumlah_soal_per_tes: (data.jumlah_soal_per_tes as number | undefined) ?? 50,
      durasi_menit: (data.durasi_menit as number | undefined) ?? 90,
      soal,
    },
  }
}

function periksaSoal(
  s: unknown,
  i: number,
  dipakai: Set<string>,
  isiZip: ReadonlySet<string> | null,
  galat: string[],
  peringatan: string[],
): SoalImpor | null {
  const awal = galat.length
  if (!objek(s)) {
    galat.push(`soal ke-${i + 1}: harus berupa objek`)
    return null
  }
  const idSah = typeof s.id === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(s.id)
  const id = idSah ? (s.id as string) : `soal ke-${i + 1}`
  const salah = (pesan: string) => galat.push(`${id}: ${pesan}`)
  if (!idSah) salah('id wajib diisi dengan huruf, angka, _ atau -, maksimal 40 karakter')
  else if (dipakai.has(id)) salah('id ganda, sudah dipakai soal lain')
  else dipakai.add(id)

  const tipe = s.tipe as Tipe
  if (!TIPE_SAH.includes(tipe)) {
    salah(`tipe "${String(s.tipe)}" tidak dikenal`)
    return null
  }
  const pertanyaan = typeof s.pertanyaan === 'string' ? s.pertanyaan.trim() : ''
  if (!pertanyaan) salah('pertanyaan wajib diisi')
  if (!teksAtauKosong(s.konteks)) salah('konteks harus teks')
  if (!teksAtauKosong(s.pembahasan)) salah('pembahasan harus teks')
  if (s.acak_opsi !== undefined && typeof s.acak_opsi !== 'boolean') salah('acak_opsi harus true atau false')

  const gambarHilang: string[] = []
  const cekGambar = (p: unknown): string | null => {
    if (typeof p !== 'string' || !p.trim()) {
      salah('path gambar harus teks')
      return null
    }
    const ref = normalPath(p)
    if (!POLA_GAMBAR.test(ref)) {
      salah(`gambar "${p}" harus .png, .jpg, .jpeg, atau .webp`)
      return null
    }
    if (isiZip) {
      if (!isiZip.has(ref)) salah(`gambar "${p}" tidak ada di dalam ZIP`)
    } else if (!gambarHilang.includes(ref)) {
      gambarHilang.push(ref)
      peringatan.push(`${id}: gambar "${ref}" belum ada`)
    }
    return ref
  }

  let gambar: string[] = []
  if (s.gambar !== undefined && s.gambar !== null) {
    if (!Array.isArray(s.gambar)) salah('gambar harus berupa daftar path')
    else gambar = s.gambar.map(cekGambar).filter((x): x is string => x !== null)
  }

  const opsi: Opsi[] = []
  let kunci: unknown[] = []
  if (!Array.isArray(s.kunci)) salah('kunci harus berupa daftar, isi [] jika belum ada')
  else if (tipe === 'isian') {
    const n = hitungKosong(pertanyaan)
    if (n === 0) salah('pertanyaan isian harus punya minimal satu ___')
    if (s.kunci.length > 0) {
      if (s.kunci.length !== n) salah(`ada ${n} bagian kosong (___) tetapi ${s.kunci.length} daftar kunci`)
      s.kunci.forEach((d, k) => {
        if (!Array.isArray(d) || !d.every((x) => typeof x === 'string') || !d.some((x) => normalisasi(x) !== ''))
          salah(`kunci bagian ke-${k + 1} harus berupa daftar teks yang tidak kosong`)
      })
      kunci = s.kunci.map((d) => (Array.isArray(d) ? d.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim()) : []))
    }
  } else if (!Array.isArray(s.opsi)) {
    salah('opsi wajib berupa daftar')
  } else {
    if (s.opsi.length < 2) salah('opsi minimal 2')
    if (s.opsi.length > 5) salah('opsi maksimal 5')
    const ids = new Set<string>()
    s.opsi.forEach((o, k) => {
      if (!objek(o) || typeof o.id !== 'string' || !/^[A-Za-z0-9_-]{1,20}$/.test(o.id)) {
        salah(`opsi ke-${k + 1}: id wajib diisi`)
        return
      }
      if (ids.has(o.id)) salah(`id opsi "${o.id}" ganda`)
      ids.add(o.id)
      if (!teksAtauKosong(o.teks)) salah(`opsi "${o.id}": teks harus teks`)
      const teks = typeof o.teks === 'string' ? o.teks.trim() : ''
      const g = o.gambar === undefined || o.gambar === null ? null : cekGambar(o.gambar)
      if (!teks && !g) salah(`opsi "${o.id}": teks atau gambar wajib diisi`)
      opsi.push(g ? { id: o.id, teks, gambar: g } : { id: o.id, teks })
    })
    for (const k of s.kunci) {
      if (typeof k !== 'string' || !ids.has(k)) salah(`kunci "${String(k)}" tidak cocok dengan opsi mana pun`)
    }
    if (new Set(s.kunci).size !== s.kunci.length) salah('kunci berisi id yang sama lebih dari sekali')
    if (tipe === 'pilihan_ganda' && s.kunci.length > 1) salah('pilihan ganda hanya boleh punya satu kunci')
    kunci = s.kunci
  }
  if (galat.length > awal) return null

  const hasil: SoalImpor = {
    kode: id,
    urutan: i + 1,
    tipe,
    konteks: teksBersih(s.konteks),
    pertanyaan,
    gambar,
    opsi,
    kunci,
    pembahasan: teksBersih(s.pembahasan),
    acak_opsi: (s.acak_opsi as boolean | undefined) ?? true,
    punya_kunci: false,
    gambar_hilang: gambarHilang,
  }
  hasil.punya_kunci = punyaKunci(hasil)
  if (!hasil.punya_kunci) peringatan.push(`${id}: belum ada kunci`)
  if (tipe === 'isian' && (kunci as string[][]).some((d) => Array.isArray(d) && d.some((x) => typeof x === 'string' && adaRumus(x))))
    peringatan.push(`${id}: kunci isian berisi rumus LaTeX, padahal peserta mengetik teks biasa (misalnya 1/2 atau √2)`)
  return hasil
}

export type Berkas = { ok: true; bank: BankImpor; peringatan: string[]; gambar: Map<string, Uint8Array> } | { ok: false; galat: string[] }

function bacaJson(teks: string): { ok: true; data: unknown } | { ok: false; galat: string[] } {
  try {
    return { ok: true, data: JSON.parse(teks.replace(/^﻿/, '')) }
  } catch (e) {
    return { ok: false, galat: [`File JSON tidak bisa dibaca: ${(e as Error).message}`] }
  }
}

/** Baca file .json atau .zip mentah, periksa, dan siapkan isi gambar yang dirujuk. */
export async function bacaBerkas(nama: string, isi: Uint8Array): Promise<Berkas> {
  const n = nama.toLowerCase()
  if (n.endsWith('.json')) {
    const j = bacaJson(new TextDecoder().decode(isi))
    if (!j.ok) return j
    const hasil = periksaBank(j.data, null)
    return hasil.ok ? { ...hasil, gambar: new Map() } : hasil
  }
  if (!n.endsWith('.zip')) return { ok: false, galat: ['File harus berakhiran .json atau .zip.'] }

  let zip: JSZip
  try {
    zip = await JSZip.loadAsync(isi)
  } catch {
    return { ok: false, galat: ['File ZIP rusak atau tidak bisa dibuka.'] }
  }
  const berkas = Object.values(zip.files).filter(
    (f) => !f.dir && !f.name.startsWith('__MACOSX/') && !f.name.split('/').pop()!.startsWith('.'),
  )
  const json = berkas.filter((f) => f.name.toLowerCase().endsWith('.json'))
  if (json.length !== 1) return { ok: false, galat: [`ZIP harus berisi tepat satu file .json, ditemukan ${json.length}.`] }
  const dasar = json[0].name.slice(0, json[0].name.lastIndexOf('/') + 1)
  const peta = new Map<string, JSZip.JSZipObject>()
  for (const f of berkas) if (f.name.startsWith(dasar)) peta.set(normalPath(f.name.slice(dasar.length)), f)

  const j = bacaJson(await json[0].async('string'))
  if (!j.ok) return j
  const hasil = periksaBank(j.data, new Set(peta.keys()))
  if (!hasil.ok) return hasil

  const galat: string[] = []
  const gambar = new Map<string, Uint8Array>()
  for (const s of hasil.bank.soal) {
    for (const ref of [...s.gambar, ...s.opsi.flatMap((o) => (o.gambar ? [o.gambar] : []))]) {
      if (gambar.has(ref)) continue
      const f = peta.get(ref)!
      // ponytail: ukuran asli dibaca dari field internal JSZip agar ZIP bom ditolak sebelum diurai.
      const ukuran = (f as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0
      const data = ukuran > BATAS_GAMBAR ? null : await f.async('uint8array')
      if (!data || data.byteLength > BATAS_GAMBAR) galat.push(`${s.kode}: gambar "${ref}" lebih dari 5 MB`)
      else gambar.set(ref, data)
    }
  }
  return galat.length ? { ok: false, galat } : { ...hasil, gambar }
}

/** Tulis bank kembali ke format yang sama. `namaGambar` memetakan referensi gambar ke path di file ekspor. */
export function keFormat(
  bank: Pick<BankImpor, 'judul' | 'mapel' | 'jumlah_soal_per_tes' | 'durasi_menit'>,
  soal: IsiSoal[],
  namaGambar: (ref: string) => string = (r) => r,
) {
  return {
    format: FORMAT,
    versi: VERSI,
    judul: bank.judul,
    ...(bank.mapel ? { mapel: bank.mapel } : {}),
    jumlah_soal_per_tes: bank.jumlah_soal_per_tes,
    durasi_menit: bank.durasi_menit,
    soal: soal.map((s) => ({
      id: s.kode,
      tipe: s.tipe,
      ...(s.konteks ? { konteks: s.konteks } : {}),
      pertanyaan: s.pertanyaan,
      ...(s.gambar.length ? { gambar: s.gambar.map(namaGambar) } : {}),
      ...(s.tipe === 'isian'
        ? {}
        : { opsi: s.opsi.map((o) => (o.gambar ? { id: o.id, teks: o.teks, gambar: namaGambar(o.gambar) } : { id: o.id, teks: o.teks })) }),
      kunci: s.kunci,
      ...(s.pembahasan ? { pembahasan: s.pembahasan } : {}),
      acak_opsi: s.acak_opsi,
    })),
  }
}
