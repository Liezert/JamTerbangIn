import { describe, expect, it } from 'vitest'
import { LAGU } from '../lib/audio'
import {
  batangBaru,
  BIJI,
  catatRekor,
  hargaJual,
  hitungMutasi,
  KALI,
  MUTASI,
  mutasiTerlangka,
  peluangMutasi,
  UNTUNG,
  type HurufMutasi,
} from '../lib/kebun'
import { sasaranBerikut, terlewati } from '../lib/minigame'
import { besarPohon, gambarPohon, UKURAN } from '../lib/pohon'
import { SPRITE } from '../lib/sprite'

const urutan = (...xs: number[]) => {
  let i = 0
  return () => xs[i++ % xs.length]
}

describe('kebun', () => {
  it('harga naik bertingkat: biji, pengali koin 10 kali harga biji setingkat, dan keberuntungan', () => {
    expect(BIJI[0].harga).toBe(0)
    for (let i = 1; i < BIJI.length; i++) {
      expect(BIJI[i].harga).toBeGreaterThan(BIJI[i - 1].harga)
      expect(BIJI[i].tumbuh).toBeGreaterThan(BIJI[i - 1].tumbuh)
    }
    expect(KALI[1]).toEqual({ kali: 1.5, harga: 10 })
    for (let i = 2; i < KALI.length; i++) expect(KALI[i].harga).toBe(BIJI[i - 1].harga * 10)
    for (let i = 1; i < UNTUNG.length; i++) expect(UNTUNG[i].peluang).toBeGreaterThan(UNTUNG[i - 1].peluang)
  })

  it('batang baru: tanpa mutasi di atas peluang, mutasi dipilih menurut bobot', () => {
    expect(batangBaru(3, 0.05, urutan(0.9))).toBe('...')
    // rng pertama di bawah peluang = bermutasi; rng kedua memilih jenis menurut bobot (jumlah 100).
    const pilih = (r: number) => batangBaru(1, 0.05, urutan(0.01, r))
    expect([0.1, 0.5, 0.7, 0.85, 0.93, 0.97, 0.995].map(pilih).join('')).toBe('wefkmpb')
    expect(batangBaru(2, 1, urutan(0.5, 0.1))).toBe('ww')
  })

  it('mutasi: bobot 100, makin langka makin bernilai, huruf lama tetap ada', () => {
    const daftar = Object.values(MUTASI)
    expect(daftar.reduce((n, m) => n + m.bobot, 0)).toBe(100)
    for (let i = 1; i < daftar.length; i++) {
      expect(daftar[i].bobot).toBeLessThanOrEqual(daftar[i - 1].bobot)
      expect(daftar[i].kali).toBeGreaterThan(daftar[i - 1].kali)
    }
    for (const h of ['e', 'k', 'p', 'b']) expect(MUTASI).toHaveProperty(h)
    const total = (Object.keys(MUTASI) as HurufMutasi[]).reduce((n, h) => n + peluangMutasi(h, 0.2), 0)
    expect(total).toBeCloseTo(0.2)
    expect(hitungMutasi('.e.bwe.')).toEqual([
      ['b', 1],
      ['e', 2],
      ['w', 1],
    ])
    expect(mutasiTerlangka('..w.p.e')).toBe('p')
    expect(mutasiTerlangka('...')).toBeNull()
  })

  it('harga jual: nilai batang kali mutasi, bonus 10% per batang, kali pengali', () => {
    expect(hargaJual(0, '', 0)).toBe(0)
    expect(hargaJual(0, '.', 0)).toBe(2) // 2 x 1,1 = 2,2
    expect(hargaJual(0, '..........', 0)).toBe(40) // 20 x 2
    expect(hargaJual(0, '..........', 1)).toBe(60)
    expect(hargaJual(0, 'e', 0)).toBe(4) // 4 x 1,1
    expect(hargaJual(1, 'b.', 0)).toBe(52) // (40 + 4) x 1,2
  })

  it('rekor hanya naik', () => {
    const r = catatRekor({}, 0, 5, 'a')
    expect(r).toEqual({ 0: [5, 'a'] })
    expect(catatRekor(r, 0, 5, 'b')).toBe(r)
    expect(catatRekor(r, 0, 3, 'b')).toBe(r)
    expect(catatRekor(r, 0, 6, 'b')[0]).toEqual([6, 'b'])
    expect(catatRekor(r, 2, 1, 'c')).toEqual({ 0: [5, 'a'], 2: [1, 'c'] })
  })
})

describe('papan minigame', () => {
  const papan = [
    { user_id: 'a', username: 'ana', skor: 50 },
    { user_id: 'b', username: 'budi', skor: 30 },
    { user_id: 'c', username: 'cici', skor: 30 },
    { user_id: 'd', username: 'dodi', skor: 10 },
  ]

  it('sasaran: peserta terdekat di atas, skor sama belum melewati, diri sendiri tidak dihitung', () => {
    expect(sasaranBerikut(papan, 'x', 0)).toEqual({ username: 'dodi', kurang: 11 })
    expect(sasaranBerikut(papan, 'x', 10)).toEqual({ username: 'dodi', kurang: 1 })
    expect(sasaranBerikut(papan, 'x', 20)).toEqual({ username: 'budi', kurang: 11 })
    expect(sasaranBerikut(papan, 'x', 51)).toBeNull()
    expect(sasaranBerikut(papan, 'a', 20)).toEqual({ username: 'budi', kurang: 11 })
    expect(sasaranBerikut(papan, 'a', 40)).toBeNull()
  })

  it('terlewati: peserta yang tadinya di atas atau sama, kini di bawah', () => {
    expect(terlewati(papan, 'x', 10, 20)).toEqual(['dodi'])
    expect(terlewati(papan, 'x', 20, 40)).toEqual(['budi', 'cici'])
    expect(terlewati(papan, 'x', 20, 30)).toEqual([])
    expect(terlewati(papan, 'b', 20, 40)).toEqual(['cici'])
  })
})

describe('sprite minigame', () => {
  it('setiap baris sprite sama panjang', () => {
    for (const n of ['pot', 'siram', 'petir', 'apel', 'koin', 'kantong'] as const)
      for (const b of SPRITE[n]) expect(new Set(b.map((r) => r.length)).size, n).toBe(1)
  })
})

describe('pohon piksel', () => {
  it('tetap untuk masukan yang sama, muat di kanvas, dan membesar menurut tinggi', () => {
    expect(besarPohon(0)).toBe(0)
    expect(besarPohon(1)).toBeGreaterThan(0.3)
    expect(besarPohon(5000)).toBe(1)
    for (let biji = 0; biji < BIJI.length; biji++) {
      const kecil = gambarPohon(biji, '.'.repeat(3))
      const besar = gambarPohon(biji, '.'.repeat(120))
      expect(gambarPohon(biji, '.'.repeat(3))).toEqual(kecil)
      for (const g of [kecil, besar]) {
        expect(g.peta).toHaveLength(UKURAN)
        expect(new Set(g.peta.map((r) => r.length))).toEqual(new Set([UKURAN]))
      }
      expect(besar.kotak[1], `biji ${biji}`).toBeLessThan(kecil.kotak[1])
    }
  })

  it('buah: satu per batang bermutasi, paling langka dulu, menempel di tajuk tanpa bertumpuk', () => {
    const g = gambarPohon(3, '.e..b....p.' + '.'.repeat(30))
    expect(g.buah.map((b) => b.h)).toEqual(['b', 'p', 'e'])
    for (const b of g.buah) expect('DdLHfFy').toContain(g.peta[b.y][b.x])
    expect(gambarPohon(3, '').buah).toEqual([])
    const banyak = gambarPohon(3, 'e'.repeat(200)).buah
    for (let i = 0; i < banyak.length; i++)
      for (let j = i + 1; j < banyak.length; j++)
        expect(Math.abs(banyak[i].x - banyak[j].x) >= 4 || Math.abs(banyak[i].y - banyak[j].y) >= 4).toBe(true)
  })
})

describe('musik', () => {
  it('tiap birama melodi 16 langkah dan nadanya terbaca', () => {
    for (const [n, l] of Object.entries(LAGU)) {
      expect(l.bas, n).toHaveLength(16)
      expect(l.arp, n).toHaveLength(16)
      for (const d of Object.values('drum' in l ? l.drum : {})) expect(d, n).toHaveLength(16)
      for (const b of 'melodi' in l ? l.melodi : []) {
        const t = b.split(' ')
        expect(t, `${n}: ${b}`).toHaveLength(16)
        for (const x of t) expect(x, n).toMatch(/^([A-G][#b]?\d|\.|_)$/)
      }
      for (const a of l.akor) expect(a, n).toMatch(/^[A-G][#b]?m?$/)
    }
  })
})
