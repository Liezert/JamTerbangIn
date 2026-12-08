import { describe, expect, it } from 'vitest'
import { batangBaru, BIJI, catatRekor, hargaJual, KALI, UNTUNG } from '../lib/kebun'
import { sasaranBerikut, terlewati } from '../lib/minigame'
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
    // rng pertama di bawah peluang = bermutasi; rng kedua memilih jenis (bobot emas 60 dari 100).
    expect(batangBaru(1, 0.05, urutan(0.01, 0.1))).toBe('e')
    expect(batangBaru(1, 0.05, urutan(0.01, 0.7))).toBe('k')
    expect(batangBaru(1, 0.05, urutan(0.01, 0.9))).toBe('p')
    expect(batangBaru(1, 0.05, urutan(0.01, 0.99))).toBe('b')
    expect(batangBaru(2, 1, urutan(0.5, 0.1))).toBe('ee')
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
    for (const n of ['pot', 'siram', 'petir', 'apel', 'daun'] as const)
      for (const b of SPRITE[n]) expect(new Set(b.map((r) => r.length)).size, n).toBe(1)
  })
})
