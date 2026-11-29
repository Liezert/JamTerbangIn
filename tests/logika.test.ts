import { describe, expect, it } from 'vitest'
import { cekPeran, halamanAwal, type Sesi } from '../lib/peran'
import { hitungNilai, jawabanSah, nilaiJawaban, punyaKunci, soalPublik, type Hasil, type Soal } from '../lib/soal'
import { undiSoal } from '../lib/undian'

const opsi = ['a', 'b', 'c', 'd'].map((id) => ({ id, teks: id.toUpperCase() }))
const pg = { tipe: 'pilihan_ganda' as const, pertanyaan: 'P?', opsi, kunci: ['b'] }
const kc = { tipe: 'kotak_centang' as const, pertanyaan: 'P?', opsi, kunci: ['a', 'c'] }
const isian = { tipe: 'isian' as const, pertanyaan: 'Ibu kota ___ dan ___.', opsi: [], kunci: [['Bandung'], ['Surabaya', 'sby']] }

describe('penilaian', () => {
  it('pilihan ganda benar hanya jika sama dengan kunci', () => {
    expect(nilaiJawaban(pg, 'b')).toBe('benar')
    expect(nilaiJawaban(pg, 'a')).toBe('salah')
    expect(nilaiJawaban(pg, null)).toBe('kosong')
    expect(nilaiJawaban(pg, '')).toBe('kosong')
  })

  it('kotak centang benar hanya jika himpunannya persis sama', () => {
    expect(nilaiJawaban(kc, ['c', 'a'])).toBe('benar')
    expect(nilaiJawaban(kc, ['a'])).toBe('salah')
    expect(nilaiJawaban(kc, ['a', 'c', 'd'])).toBe('salah')
    expect(nilaiJawaban(kc, [])).toBe('kosong')
  })

  it('isian dicocokkan setelah trim, huruf kecil, dan spasi ganda dirapikan', () => {
    expect(nilaiJawaban(isian, ['  BANDUNG ', 'SBY'])).toBe('benar')
    expect(nilaiJawaban({ ...isian, kunci: [['kota  baru'], ['x']] }, ['Kota   Baru', 'x'])).toBe('benar')
    expect(nilaiJawaban(isian, ['Bandung', 'Malang'])).toBe('salah')
    expect(nilaiJawaban(isian, ['Bandung', ''])).toBe('salah')
    expect(nilaiJawaban(isian, ['', '  '])).toBe('kosong')
  })

  it('nilai = round(benar / jumlah soal x 100)', () => {
    expect(hitungNilai(38, 50)).toBe(76)
    expect(hitungNilai(1, 3)).toBe(33)
    expect(hitungNilai(2, 3)).toBe(67)
    expect(hitungNilai(0, 0)).toBe(0)
  })

  it('punyaKunci mengikuti aturan tiap tipe', () => {
    expect(punyaKunci(pg)).toBe(true)
    expect(punyaKunci({ ...pg, kunci: [] })).toBe(false)
    expect(punyaKunci({ ...pg, kunci: ['a', 'b'] })).toBe(false)
    expect(punyaKunci({ ...kc, kunci: ['z'] })).toBe(false)
    expect(punyaKunci(isian)).toBe(true)
    expect(punyaKunci({ ...isian, kunci: [['Bandung'], []] })).toBe(false)
  })

  it('jawabanSah menolak id opsi asing', () => {
    expect(jawabanSah(pg, 'z')).toBe(false)
    expect(jawabanSah(kc, ['a', 'a'])).toBe(false)
    expect(jawabanSah(isian, ['a', 'b', 'c'])).toBe(false)
    expect(jawabanSah(isian, ['a', 'b'])).toBe(true)
  })
})

describe('undian', () => {
  const ids = Array.from({ length: 20 }, (_, i) => `s${i}`)
  // s0-s4 terakhir benar, s5-s9 terakhir salah, s10-s11 terakhir kosong, sisanya belum pernah muncul.
  const riwayat = new Map<string, Hasil>([
    ...ids.slice(0, 5).map((id) => [id, 'benar'] as const),
    ...ids.slice(5, 10).map((id) => [id, 'salah'] as const),
    ...ids.slice(10, 12).map((id) => [id, 'kosong'] as const),
  ])
  const baru = ids.slice(12)

  it('tidak pernah mengambil soal yang sama dua kali', () => {
    for (let n = 0; n < 200; n++) {
      const hasil = undiSoal([...ids, ...ids], riwayat, 15)
      expect(hasil).toHaveLength(15)
      expect(new Set(hasil).size).toBe(15)
    }
  })

  it('mendahulukan soal baru, lalu salah atau kosong, lalu sisanya', () => {
    for (let n = 0; n < 200; n++) {
      expect(new Set(undiSoal(ids, riwayat, 8))).toEqual(new Set(baru))
      const sepuluh = undiSoal(ids, riwayat, 10)
      expect(baru.every((id) => sepuluh.includes(id))).toBe(true)
      expect(sepuluh.filter((id) => !baru.includes(id)).every((id) => ['salah', 'kosong'].includes(riwayat.get(id)!))).toBe(true)
      const limabelas = undiSoal(ids, riwayat, 15)
      expect(ids.slice(5).every((id) => limabelas.includes(id))).toBe(true)
    }
  })

  it('mengambil semua soal jika bank lebih kecil dari N', () => {
    expect(new Set(undiSoal(ids, riwayat, 50))).toEqual(new Set(ids))
  })

  it('mengacak urutan akhir', () => {
    const urutan = new Set(Array.from({ length: 30 }, () => undiSoal(ids, new Map(), 20).join()))
    expect(urutan.size).toBeGreaterThan(1)
  })
})

describe('peran', () => {
  const admin: Sesi = { id: '1', username: 'admin', role: 'admin' }
  const peserta: Sesi = { id: '2', username: 'rafi', role: 'peserta' }

  it('peserta tidak boleh membuka halaman admin', () => {
    expect(cekPeran(peserta, 'admin')).toBe('dilarang')
    expect(cekPeran(admin, 'admin')).toBe('ok')
  })

  it('admin tidak memakai halaman peserta dan tamu harus masuk', () => {
    expect(cekPeran(admin, 'peserta')).toBe('dilarang')
    expect(cekPeran(peserta, 'peserta')).toBe('ok')
    expect(cekPeran(null, 'peserta')).toBe('masuk')
    expect(cekPeran(null, 'admin')).toBe('masuk')
  })

  it('setelah masuk, admin ke Bank soal dan peserta ke Beranda', () => {
    expect(halamanAwal('admin')).toBe('/admin')
    expect(halamanAwal('peserta')).toBe('/beranda')
  })
})

describe('data soal untuk peserta', () => {
  const soal: Soal = {
    id: 'x',
    bank_id: 'b',
    kode: 'q001',
    urutan: 1,
    tipe: 'pilihan_ganda',
    konteks: null,
    pertanyaan: 'P?',
    gambar: ['b/1.png', 'gambar/hilang.png'],
    opsi,
    kunci: ['b'],
    pembahasan: 'RAHASIA',
    acak_opsi: true,
    punya_kunci: true,
    gambar_hilang: ['gambar/hilang.png'],
  }

  it('tidak membawa kunci maupun pembahasan, dan memakai urutan opsi percobaan', () => {
    const p = soalPublik(soal, ['d', 'c', 'b', 'a'], (r) => `https://cdn/${r}`)
    const teks = JSON.stringify(p)
    expect(teks).not.toContain('RAHASIA')
    expect(Object.keys(p)).not.toContain('kunci')
    expect(Object.keys(p)).not.toContain('pembahasan')
    expect(p.opsi.map((o) => o.id)).toEqual(['d', 'c', 'b', 'a'])
    expect(p.gambar).toEqual([{ url: 'https://cdn/b/1.png' }, { url: null }])
  })
})
