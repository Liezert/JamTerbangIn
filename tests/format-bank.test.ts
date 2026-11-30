import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { bacaBerkas, keFormat, periksaBank } from '../lib/format-bank'
import { contohBank } from './contoh'

const galatDari = (data: unknown, zip: Set<string> | null = null) => {
  const h = periksaBank(data, zip)
  if (h.ok) throw new Error('seharusnya ditolak')
  return h.galat
}

describe('periksaBank: contoh 6 soal', () => {
  it('menerima contoh sebagai .json dan menandai gambar belum ada serta soal tanpa kunci', () => {
    const h = periksaBank(contohBank(), null)
    expect(h.ok).toBe(true)
    if (!h.ok) return
    expect(h.bank.soal).toHaveLength(6)
    expect(h.bank.jumlah_soal_per_tes).toBe(5)
    expect(h.peringatan).toEqual(['q005: gambar "gambar/q005.png" belum ada', 'q006: belum ada kunci'])
    expect(h.bank.soal.map((s) => s.punya_kunci)).toEqual([true, true, true, true, true, false])
    expect(h.bank.soal[4].gambar_hilang).toEqual(['gambar/q005.png'])
    expect(h.bank.soal[4].acak_opsi).toBe(false)
  })

  it('kunci isian berisi LaTeX tetap diterima tetapi diberi peringatan', () => {
    const data = contohBank()
    data.soal[2].kunci = [[String.raw`$\frac{16}{2}$`, '8']]
    const h = periksaBank(data, null)
    expect(h.ok).toBe(true)
    if (!h.ok) return
    expect(h.peringatan).toContain('q003: kunci isian berisi rumus LaTeX, padahal peserta mengetik teks biasa (misalnya 1/2 atau √2)')
  })

  it('ekspor menghasilkan kembali isi yang sama', () => {
    const asli = contohBank()
    const h = periksaBank(asli, null)
    if (!h.ok) throw new Error('ditolak')
    const ulang = keFormat(h.bank, h.bank.soal)
    const tanpaAcakBawaan = (x: typeof ulang) => ({
      ...x,
      soal: x.soal.map((s) => {
        const { acak_opsi, ...lain } = s
        return acak_opsi ? lain : s
      }),
    })
    expect(tanpaAcakBawaan(ulang)).toEqual(asli)
    expect(periksaBank(JSON.parse(JSON.stringify(ulang)), null).ok).toBe(true)
  })
})

describe('periksaBank: file rusak', () => {
  it('menolak format dan versi yang salah', () => {
    expect(galatDari({ ...contohBank(), format: 'lain', versi: 2 })).toEqual([
      'format: harus "jamterbangin.bank-soal"',
      'versi: harus 1',
    ])
  })

  it('menolak id ganda', () => {
    const b = contohBank()
    b.soal[1].id = 'q001'
    expect(galatDari(b)).toContain('q001: id ganda, sudah dipakai soal lain')
  })

  it('menolak kunci yang tidak cocok dengan opsi', () => {
    const b = contohBank()
    b.soal[0].kunci = ['z']
    expect(galatDari(b)).toEqual(['q001: kunci "z" tidak cocok dengan opsi mana pun'])
  })

  it('menolak pilihan ganda dengan lebih dari satu kunci', () => {
    const b = contohBank()
    b.soal[0].kunci = ['a', 'b']
    expect(galatDari(b)).toEqual(['q001: pilihan ganda hanya boleh punya satu kunci'])
  })

  it('menolak opsi kurang dari dua', () => {
    const b = contohBank()
    b.soal[1].opsi = [{ id: 'a', teks: '2' }]
    b.soal[1].kunci = ['a']
    expect(galatDari(b)).toEqual(['q002: opsi minimal 2'])
  })

  it('menolak isian yang jumlah kuncinya tidak sama dengan jumlah ___', () => {
    const b = contohBank()
    b.soal[3].kunci = [['Bandung']]
    expect(galatDari(b)).toEqual(['q004: ada 2 bagian kosong (___) tetapi 1 daftar kunci'])
  })

  it('menolak gambar yang tidak ada di dalam ZIP', () => {
    expect(galatDari(contohBank(), new Set())).toEqual(['q005: gambar "gambar/q005.png" tidak ada di dalam ZIP'])
  })

  it('mengumpulkan semua kesalahan sekaligus dan tidak menyimpan sebagian', () => {
    const b = contohBank()
    b.soal[0].tipe = 'esai'
    b.soal[2].pertanyaan = ''
    const g = galatDari(b)
    expect(g).toContain('q001: tipe "esai" tidak dikenal')
    expect(g).toContain('q003: pertanyaan wajib diisi')
  })

  it('menolak isi yang bukan objek', () => {
    expect(galatDari([])).toEqual(['File harus berisi satu objek JSON.'])
  })
})

describe('bacaBerkas', () => {
  const enc = (x: unknown) => new TextEncoder().encode(JSON.stringify(x))

  it('menolak JSON yang tidak bisa diurai', async () => {
    const h = await bacaBerkas('bank.json', new TextEncoder().encode('{ rusak'))
    expect(h.ok).toBe(false)
  })

  it('membaca ZIP dengan .json di dalam folder dan gambar relatif terhadapnya', async () => {
    const zip = new JSZip()
    zip.file('bank/soal.json', enc(contohBank()))
    zip.file('bank/gambar/q005.png', new Uint8Array([137, 80, 78, 71]))
    const h = await bacaBerkas('bank.zip', await zip.generateAsync({ type: 'uint8array' }))
    expect(h.ok).toBe(true)
    if (!h.ok) return
    expect(h.peringatan).toEqual(['q006: belum ada kunci'])
    expect([...h.gambar.keys()]).toEqual(['gambar/q005.png'])
  })

  it('menolak ZIP tanpa gambar yang dirujuk', async () => {
    const zip = new JSZip()
    zip.file('soal.json', enc(contohBank()))
    const h = await bacaBerkas('bank.zip', await zip.generateAsync({ type: 'uint8array' }))
    expect(h).toEqual({ ok: false, galat: ['q005: gambar "gambar/q005.png" tidak ada di dalam ZIP'] })
  })

  it('menolak ZIP dengan dua file .json', async () => {
    const zip = new JSZip()
    zip.file('a.json', '{}')
    zip.file('b.json', '{}')
    const h = await bacaBerkas('bank.zip', await zip.generateAsync({ type: 'uint8array' }))
    expect(h.ok).toBe(false)
  })
})
