import { describe, expect, it } from 'vitest'
import { harapan, jawab, jendela, keadaanBot, pemenang, poinSoal, rencanaBot, rngDari, susul, TENGGANG_MS, ubahElo, type Bot } from '../lib/duel'

const urutan = ['q1', 'q2', 'q3']

describe('duel', () => {
  it('poin: benar 100 ditambah bonus cepat sampai 50, salah 0', () => {
    expect(poinSoal(true, 0, 30)).toBe(150)
    expect(poinSoal(true, 15_000, 30)).toBe(125)
    expect(poinSoal(true, 30_000, 30)).toBe(100)
    expect(poinSoal(false, 1000, 30)).toBe(0)
  })

  it('ELO: menang melawan poin tinggi memberi lebih banyak daripada melawan poin rendah', () => {
    expect(harapan(1000, 1000)).toBeCloseTo(0.5)
    const lawanKuat = ubahElo({ elo: 1000, jumlah: 20 }, 1400, 1)
    const lawanLemah = ubahElo({ elo: 1400, jumlah: 20 }, 1000, 1)
    expect(lawanKuat).toBe(22)
    expect(lawanLemah).toBe(2)
    // Kalah dari yang jauh lebih kuat hampir tidak mengurangi poin; seri dengan yang lebih kuat menambah.
    expect(ubahElo({ elo: 1000, jumlah: 20 }, 1400, 0)).toBe(-2)
    expect(ubahElo({ elo: 1000, jumlah: 20 }, 1400, 0.5)).toBeGreaterThan(0)
    // Pemain baru bergerak lebih cepat, lawan bot separuh, poin tidak turun di bawah 100.
    expect(ubahElo({ elo: 1000, jumlah: 0 }, 1000, 1)).toBe(20)
    expect(ubahElo({ elo: 1000, jumlah: 20 }, 1000, 1, 0.5)).toBe(6)
    expect(ubahElo({ elo: 105, jumlah: 20 }, 105, 0)).toBe(-5)
  })

  it('matchmaking: jendela poin melebar selama menunggu', () => {
    expect(jendela(0)).toBe(100)
    expect(jendela(10_500)).toBe(200)
    expect(jendela(60_000)).toBe(400)
  })

  it('waktu habis dicatat berurutan saat pemain diam', () => {
    const mulai = '2026-12-02T00:00:00.000Z'
    const t0 = Date.parse(mulai)
    const p = { posisi: 0, soal_mulai_at: mulai, jejak: [] }
    expect(susul(p, urutan, 10, t0 + 10_000 + TENGGANG_MS)).toBeNull()
    const s = susul(p, urutan, 10, t0 + 25_000)!
    expect(s.posisi).toBe(2)
    expect(s.soal_mulai_at).toBe('2026-12-02T00:00:20.000Z')
    expect(s.jejak.map((j) => j.h)).toEqual(['habis', 'habis'])
    expect(susul(p, urutan, 10, t0 + 99_000)).toMatchObject({ posisi: 3, soal_mulai_at: null })
  })

  it('menjawab mencatat lama, poin, dan langsung membuka soal berikutnya', () => {
    const mulai = '2026-12-02T00:00:00.000Z'
    const kini = Date.parse(mulai) + 6000
    const r = jawab({ posisi: 0, soal_mulai_at: mulai, poin: 0, benar: 0, jejak: [] }, urutan, 'benar', 30, kini)
    expect(r).toMatchObject({ posisi: 1, poin: 140, benar: 1, soal_mulai_at: new Date(kini).toISOString() })
    expect(r.jejak[0]).toEqual({ q: 'q1', h: 'benar', ms: 6000, p: 140 })
    const akhir = jawab({ ...r, posisi: 2 }, urutan, 'habis', 30, kini + 1000)
    expect(akhir).toMatchObject({ posisi: 3, soal_mulai_at: null, poin: 140 })
    expect(akhir.jejak[1].h).toBe('habis')
  })

  it('keadaan bot diturunkan dari rencana dan waktu', () => {
    const bot: Bot = {
      nama: 'Bot',
      elo: 1000,
      rencana: [
        { ms: 5000, benar: true },
        { ms: 40_000, benar: true },
        { ms: 2000, benar: false },
      ],
    }
    const mulai = '2026-12-02T00:00:00.000Z'
    const t0 = Date.parse(mulai)
    expect(keadaanBot(bot, urutan, mulai, 30, t0 + 4000)).toMatchObject({ posisi: 0, poin: 0 })
    expect(keadaanBot(bot, urutan, mulai, 30, t0 + 5000)).toMatchObject({ posisi: 1, poin: 142, benar: 1 })
    // Rencana yang lebih lama dari batas waktu dihitung habis tepat di batas.
    const akhir = keadaanBot(bot, urutan, mulai, 30, t0 + 40_000)
    expect(akhir.posisi).toBe(3)
    expect(akhir.jejak.map((j) => j.h)).toEqual(['benar', 'habis', 'salah'])
    expect(akhir.soal_mulai_at).toBeNull()
  })

  it('rencana bot: soal mudah lebih sering benar, bot berpoin tinggi lebih kuat, waktu dalam batas', () => {
    const rng = rngDari('uji')
    const mudah = Array.from({ length: 400 }, () => ({ benar: 90, total: 100, ms: [], panjang: 120, tipe: 'pilihan_ganda' as const }))
    const sulit = mudah.map((x) => ({ ...x, benar: 20 }))
    const rasio = (r: { benar: boolean }[]) => r.filter((x) => x.benar).length / r.length
    expect(rasio(rencanaBot(mudah, 1000, 30, rng))).toBeGreaterThan(0.8)
    expect(rasio(rencanaBot(sulit, 1000, 30, rng))).toBeLessThan(0.35)
    expect(rasio(rencanaBot(sulit, 1600, 30, rng))).toBeGreaterThan(rasio(rencanaBot(sulit, 700, 30, rng)))
    const waktu = rencanaBot([{ benar: 0, total: 0, ms: [4000, 5000, 6000], panjang: 0, tipe: 'isian' }], 1000, 30, rng)[0].ms
    expect(waktu).toBeGreaterThan(1500)
    expect(waktu).toBeLessThan(15_000)
  })

  it('pemenang: yang menyerah kalah, selain itu poin terbanyak, sama berarti seri', () => {
    expect(pemenang({ poin: 900, menyerah: true }, { poin: 0 })).toBe(1)
    expect(pemenang({ poin: 300 }, { poin: 200 })).toBe(0)
    expect(pemenang({ poin: 200 }, { poin: 200 })).toBeNull()
  })

  it('angka acak dari teks selalu sama', () => {
    expect(rngDari('a')()).toBe(rngDari('a')())
    expect(rngDari('a')()).not.toBe(rngDari('b')())
  })
})
