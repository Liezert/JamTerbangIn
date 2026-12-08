import { petaTombol } from '../lib/sprite-stik'
import { kartuBerikut } from '../lib/arah'
import { baruDitekan, jenisStik, labelStik, TOMBOL, TOMBOL_OPSI } from '../lib/stik'
import { describe, expect, it } from 'vitest'
import { cekPeran, halamanAwal, type Sesi } from '../lib/peran'
import { batasi, letak, zMaks } from '../lib/potong'
import { dihitung, pangkat, susunPeringkat, targetNaik, type PercobaanSelesai } from '../lib/peringkat'
import { kunciDariSaran, rapikanSaran } from '../lib/laporan'
import { pecahRumus, sorotKode } from '../lib/rumus'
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

  it('isian dicocokkan tanpa membedakan huruf besar kecil dan spasi', () => {
    expect(nilaiJawaban(isian, ['  BANDUNG ', 'SBY'])).toBe('benar')
    expect(nilaiJawaban({ ...isian, kunci: [['kota  baru'], ['x']] }, ['Kota   Baru', 'x'])).toBe('benar')
    expect(nilaiJawaban(isian, ['Bandung', 'Malang'])).toBe('salah')
    expect(nilaiJawaban(isian, ['Bandung', ''])).toBe('salah')
    expect(nilaiJawaban(isian, ['', '  '])).toBe('kosong')
  })

  it('isian matematika: spasi dan tanda minus Unicode tidak berpengaruh, bentuk lain tidak ditebak', () => {
    const mtk = { tipe: 'isian' as const, pertanyaan: 'x = ___', opsi: [], kunci: [['2x+1', '-3', '√2', '0,5']] }
    for (const j of ['2X + 1', ' 2 x+1 ', '−3', '– 3', '√ 2', '0,5']) expect(nilaiJawaban(mtk, [j])).toBe('benar')
    for (const j of ['2x+2', '3', '0.5', 'akar 2', '1/2']) expect(nilaiJawaban(mtk, [j])).toBe('salah')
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

describe('rumus', () => {
  it('mengenali $...$, $$...$$, \\(...\\), dan \\[...\\]', () => {
    expect(pecahRumus(String.raw`Nilai $x^2$ dan \(\frac{1}{2}\) lalu $$a+b$$ serta \[\sqrt{2}\].`)).toEqual([
      { teks: 'Nilai ' },
      { rumus: 'x^2', blok: false },
      { teks: ' dan ' },
      { rumus: String.raw`\frac{1}{2}`, blok: false },
      { teks: ' lalu ' },
      { rumus: 'a+b', blok: true },
      { teks: ' serta ' },
      { rumus: String.raw`\sqrt{2}`, blok: true },
      { teks: '.' },
    ])
  })

  it('\\$ tetap dolar biasa dan teks tanpa rumus utuh', () => {
    expect(pecahRumus(String.raw`Harga \$5 dan \$7`)).toEqual([{ teks: 'Harga $5 dan $7' }])
    expect(pecahRumus('Ibu kota ___.')).toEqual([{ teks: 'Ibu kota ___.' }])
  })

  it('rumus di baris sendiri boleh lebih dari satu baris', () => {
    const sistem = String.raw`\begin{cases} x=1 \\` + '\n' + String.raw` y=2 \end{cases}`
    expect(pecahRumus(`$$${sistem}$$`)).toEqual([{ rumus: sistem, blok: true }])
  })
})

describe('rumus blok dan ganti baris', () => {
  it('satu ganti baris di sekitar rumus blok tidak menjadi baris kosong', () => {
    expect(pecahRumus('Sistem:\n$$x=1$$\nJadi x = 1.')).toEqual([{ teks: 'Sistem:' }, { rumus: 'x=1', blok: true }, { teks: 'Jadi x = 1.' }])
    expect(pecahRumus('a\n$x$\nb')).toEqual([{ teks: 'a\n' }, { rumus: 'x', blok: false }, { teks: '\nb' }])
  })
})

describe('peringkat', () => {
  const akun = [
    { id: 'u1', username: 'ani' },
    { id: 'u2', username: 'budi' },
    { id: 'u3', username: 'cici' },
    { id: 'u4', username: 'dodi' },
  ]
  let n = 0
  const tes = (user_id: string, selesai: string | null, benar: number, salah: number, kosong: number): PercobaanSelesai => ({
    id: `a${++n}`,
    user_id,
    bank_id: 'b1',
    nomor_percobaan: n,
    mulai_at: '2026-11-30T01:00:00Z',
    selesai_at: selesai,
    nilai: benar * 10,
    benar,
    salah,
    kosong,
  })

  it('hanya menghitung try out yang dikumpulkan dengan minimal separuh soal dijawab', () => {
    expect(dihitung(tes('u1', '2026-11-30T01:10:00Z', 3, 2, 5))).toBe(true)
    expect(dihitung(tes('u1', '2026-11-30T01:10:00Z', 0, 4, 6))).toBe(false)
    expect(dihitung(tes('u1', '2026-11-30T01:10:00Z', 0, 0, 10))).toBe(false)
    expect(dihitung(tes('u1', null, 10, 0, 0))).toBe(false)
  })

  it('urut menurut jumlah try out, seri berbagi peringkat dan yang lebih dulu mencapai di atas', () => {
    const daftar = susunPeringkat(
      [
        tes('u1', '2026-11-30T02:00:00Z', 5, 0, 0),
        tes('u2', '2026-11-30T01:30:00Z', 5, 0, 0),
        tes('u2', '2026-11-30T01:40:00Z', 5, 0, 0),
        tes('u3', '2026-11-30T01:20:00Z', 5, 0, 0),
        tes('u3', '2026-11-30T01:50:00Z', 5, 0, 0),
        tes('u4', '2026-11-30T01:20:00Z', 0, 0, 5),
      ],
      akun,
    )
    expect(daftar.map((r) => [r.username, r.jumlah, r.peringkat])).toEqual([
      ['budi', 2, 1],
      ['cici', 2, 1],
      ['ani', 1, 3],
    ])
    expect(daftar[0].menit).toBe(70)
  })

  it('target naik: jumlah try out untuk menyamai peserta tepat di atas', () => {
    const daftar = susunPeringkat(
      [
        tes('u1', '2026-11-30T02:00:00Z', 5, 0, 0),
        tes('u2', '2026-11-30T01:30:00Z', 5, 0, 0),
        tes('u2', '2026-11-30T01:40:00Z', 5, 0, 0),
        tes('u2', '2026-11-30T01:45:00Z', 5, 0, 0),
        tes('u3', '2026-11-30T01:20:00Z', 5, 0, 0),
        tes('u3', '2026-11-30T01:50:00Z', 5, 0, 0),
      ],
      akun,
    )
    expect(targetNaik(daftar, 'u1')).toEqual({ kurang: 1, peringkat: 2 })
    expect(targetNaik(daftar, 'u3')).toEqual({ kurang: 1, peringkat: 1 })
    expect(targetNaik(daftar, 'u2')).toBeNull()
    expect(targetNaik(daftar, 'u4')).toBeNull()
  })

  it('pangkat dari jumlah try out, sisa menuju pangkat berikutnya, dan kemajuannya', () => {
    expect(pangkat(0)).toEqual({ nama: 'Bronze', berikut: { nama: 'Silver', kurang: 5 }, kemajuan: 0 })
    expect(pangkat(5)).toEqual({ nama: 'Silver', berikut: { nama: 'Gold', kurang: 10 }, kemajuan: 0 })
    expect(pangkat(29)).toEqual({ nama: 'Gold', berikut: { nama: 'Platinum', kurang: 1 }, kemajuan: 93 })
    expect(pangkat(49)).toEqual({ nama: 'Platinum', berikut: { nama: 'Diamond', kurang: 1 }, kemajuan: 95 })
    expect(pangkat(80)).toEqual({ nama: 'Mythical', berikut: null, kemajuan: 100 })
    expect(pangkat(500).nama).toBe('Mythical')
  })
})

describe('potong foto profil', () => {
  const g = { bitmap: null as unknown as ImageBitmap, url: '', w: 1200, h: 800 }

  it('menjaga potongan di dalam gambar dan perbesaran dalam batas', () => {
    expect(batasi(g, { cx: 0, cy: 0, z: 1 })).toEqual({ cx: 400, cy: 400, z: 1 })
    expect(batasi(g, { cx: 5000, cy: 5000, z: 1 })).toEqual({ cx: 800, cy: 400, z: 1 })
    // Sisi terpendek 800 px: perbesaran maksimal 800 / 256, supaya potongan tidak di bawah 256 px.
    expect(batasi(g, { cx: 600, cy: 400, z: 9 }).z).toBeCloseTo(3.125)
    expect(batasi(g, { cx: 600, cy: 400, z: 0.2 }).z).toBe(1)
    expect(zMaks({ ...g, w: 200, h: 300 })).toBe(1)
  })

  it('menaruh gambar di bingkai dalam persen, sama untuk bingkai besar dan pratinjau', () => {
    expect(letak(g, { cx: 600, cy: 400, z: 1 })).toEqual({ width: '150%', left: '-25%', top: '0%' })
    expect(letak(g, { cx: 400, cy: 300, z: 2 })).toEqual({ width: '300%', left: '-50%', top: '-25%' })
  })
})

describe('saran jawaban dari laporan', () => {
  const pgSaran = { tipe: 'pilihan_ganda' as const, pertanyaan: 'P?', opsi, kunci: ['b'] }
  const kcSaran = { tipe: 'kotak_centang' as const, pertanyaan: 'P?', opsi, kunci: ['a', 'c'] }
  const isianSaran = { tipe: 'isian' as const, pertanyaan: 'Ibu kota ___ dan ___.', opsi: [], kunci: [['Bandung'], ['Surabaya']] }

  it('hanya menerima saran yang sesuai soal', () => {
    expect(rapikanSaran(pgSaran, ['c'])).toEqual(['c'])
    expect(rapikanSaran(pgSaran, ['a', 'c'])).toBeNull()
    expect(rapikanSaran(pgSaran, ['z'])).toBeNull()
    expect(rapikanSaran(pgSaran, 'c')).toBeNull()
    expect(rapikanSaran(kcSaran, ['a', 'a', 'z', 'd'])).toEqual(['a', 'd'])
    expect(rapikanSaran(kcSaran, [])).toBeNull()
    expect(rapikanSaran(isianSaran, [' Bogor ', ''])).toEqual(['Bogor', ''])
    expect(rapikanSaran(isianSaran, ['Bogor'])).toBeNull()
    expect(rapikanSaran(isianSaran, ['', ' '])).toBeNull()
  })

  it('menerapkan saran: pilihan mengganti kunci, isian menambah jawaban yang diterima', () => {
    expect(kunciDariSaran(pgSaran, ['c'])).toEqual(['c'])
    expect(kunciDariSaran(kcSaran, ['a', 'd'])).toEqual(['a', 'd'])
    expect(kunciDariSaran(isianSaran, ['Bogor', ''])).toEqual([['Bandung', 'Bogor'], ['Surabaya']])
    expect(kunciDariSaran(isianSaran, ['bandung', 'Malang'])).toEqual([['Bandung'], ['Surabaya', 'Malang']])
  })
})

describe('kode di soal', () => {
  it('blok ``` dan kode sebaris dipisah, isinya tidak dianggap rumus', () => {
    const isi = 'Perhatikan kode:\n```python\nharga = "$5"\nprint(harga)\n```\nNilai `x` adalah $2$.'
    expect(pecahRumus(isi)).toEqual([
      { teks: 'Perhatikan kode:' },
      { kode: 'harga = "$5"\nprint(harga)', bahasa: 'python', blok: true },
      { teks: 'Nilai ' },
      { kode: 'x', bahasa: '', blok: false },
      { teks: ' adalah ' },
      { rumus: '2', blok: false },
      { teks: '.' },
    ])
  })

  it('pewarnaan sintaks mengenali kata kunci, string, angka, dan komentar', () => {
    const t = sorotKode('for i in range(3): # ulang\n  print("hai", i)', 'python')
    const jenis = (j: string) => t.filter((x) => x.jenis === j).map((x) => x.teks)
    expect(jenis('kunci')).toEqual(['for', 'in', 'range', 'print'])
    expect(jenis('angka')).toEqual(['3'])
    expect(jenis('komentar')).toEqual(['# ulang'])
    expect(jenis('string')).toEqual(['"hai"'])
    expect(t.map((x) => x.teks).join('')).toBe('for i in range(3): # ulang\n  print("hai", i)')
    expect(
      sorotKode('int x = 1; // c', 'cpp')
        .filter((x) => x.jenis === 'komentar')
        .map((x) => x.teks),
    ).toEqual(['// c'])
  })
})

describe('stik', () => {
  it('mengenali stik PlayStation, Xbox, dan stik lain dari id-nya', () => {
    expect(jenisStik('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)')).toBe('ps')
    expect(jenisStik('054c-09cc-Wireless Controller')).toBe('ps')
    expect(jenisStik('DualSense Wireless Controller')).toBe('ps')
    expect(jenisStik('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)')).toBe('xbox')
    expect(jenisStik('xinput')).toBe('xbox')
    expect(jenisStik('8BitDo Pro 2 (Vendor: 2dc8 Product: 6006)')).toBe('umum')
  })

  it('label opsi mengikuti tombol muka lalu R2/RT, L1/R1 pindah soal, dan hanya tombol yang baru ditekan yang dihitung', () => {
    expect(labelStik('ps').opsi).toEqual(['✕', '○', '□', '△', 'R2'])
    expect(labelStik('xbox').opsi).toEqual(['A', 'B', 'X', 'Y', 'RT'])
    expect([labelStik('ps').mundur, labelStik('ps').maju, labelStik('ps').ragu]).toEqual(['L1', 'R1', 'L2'])
    expect(TOMBOL_OPSI).toEqual([0, 1, 2, 3, 7])
    expect(TOMBOL_OPSI).not.toContain(TOMBOL.l1)
    expect(TOMBOL_OPSI).not.toContain(TOMBOL.r1)
    expect(baruDitekan([false, true, false], [true, true, false])).toEqual([0])
    expect(baruDitekan([true, true], [true, true])).toEqual([])
  })
})

describe('ikon piksel stik', () => {
  it('semua label tombol tergambar, tombol muka bulat 13x13, tombol bahu lebih lebar', () => {
    for (const j of ['ps', 'xbox', 'umum'] as const)
      for (const l of labelStik(j).opsi) {
        const peta = petaTombol(l)
        expect(peta).toHaveLength(13)
        expect(new Set(peta.map((b) => b.length)).size).toBe(1)
        expect(peta.join('')).toMatch(/^[f.]+$/)
      }
    for (const l of ['L1', 'R1', 'L2', 'LB', 'RB', 'LT']) expect(petaTombol(l)).toHaveLength(13)
    expect(petaTombol('✕')[0]).toBe('....fffff....')
    expect(petaTombol('LB')[0].length).toBeGreaterThan(13)
    expect(() => petaTombol('Z')).toThrow()
  })
})

describe('navigasi kartu W A S D', () => {
  // Dua kartu lebar bertumpuk, lalu kisi 3 kolom dua baris.
  const k = (x: number, y: number, w: number, h: number) => ({ x, y, w, h })
  const daftar = [
    k(0, 0, 900, 200),
    k(0, 220, 900, 100),
    k(0, 340, 290, 150),
    k(305, 340, 290, 150),
    k(610, 340, 290, 150),
    k(0, 510, 290, 150),
    k(305, 510, 290, 150),
  ]
  it('turun dari kartu lebar ke kartu pertama baris berikutnya, lalu lurus ke bawah', () => {
    expect(kartuBerikut(daftar, 0, 'bawah')).toBe(1)
    expect(kartuBerikut(daftar, 1, 'bawah')).toBe(2)
    expect(kartuBerikut(daftar, 3, 'bawah')).toBe(6)
    expect(kartuBerikut(daftar, 4, 'bawah')).toBe(6)
    expect(kartuBerikut(daftar, 6, 'bawah')).toBe(-1)
  })
  it('kiri dan kanan hanya sebaris; naik kembali ke kartu lebar', () => {
    expect(kartuBerikut(daftar, 2, 'kanan')).toBe(3)
    expect(kartuBerikut(daftar, 3, 'kiri')).toBe(2)
    expect(kartuBerikut(daftar, 4, 'kanan')).toBe(-1)
    expect(kartuBerikut(daftar, 1, 'kanan')).toBe(-1)
    expect(kartuBerikut(daftar, 4, 'atas')).toBe(1)
    expect(kartuBerikut(daftar, 0, 'atas')).toBe(-1)
  })
})
