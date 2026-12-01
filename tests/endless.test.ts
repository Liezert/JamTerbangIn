import { describe, expect, it } from 'vitest'
import { langkah, lewatWaktu, putaranBaru, soalBerikutnya, TENGGANG_SOAL_MS } from '../lib/endless'
import { susunPeringkatEndless } from '../lib/peringkat'

const awal = { posisi: 0, skor: 4, dijawab: 6, skor_at: '2026-12-01T01:00:00.000Z' }

describe('endless', () => {
  it('tanpa nyawa: benar menambah skor, salah hanya menambah dijawab, waktu habis tidak dihitung', () => {
    const kini = Date.parse('2026-12-01T02:00:00.000Z')
    expect(langkah(awal, 'benar', kini)).toEqual({ posisi: 1, soal_mulai_at: null, skor: 5, dijawab: 7, skor_at: '2026-12-01T02:00:00.000Z' })
    expect(langkah(awal, 'salah', kini)).toEqual({ posisi: 1, soal_mulai_at: null, skor: 4, dijawab: 7, skor_at: awal.skor_at })
    expect(langkah(awal, 'habis', kini)).toEqual({ posisi: 1, soal_mulai_at: null, skor: 4, dijawab: 6, skor_at: awal.skor_at })
  })

  it('jawaban diterima sampai batas waktu ditambah tenggang', () => {
    const p = { soal_mulai_at: '2026-12-01T00:00:00.000Z', detik_per_soal: 60 }
    const batas = Date.parse(p.soal_mulai_at) + 60_000
    expect(lewatWaktu(p, batas + TENGGANG_SOAL_MS)).toBe(false)
    expect(lewatWaktu(p, batas + TENGGANG_SOAL_MS + 1)).toBe(true)
    expect(lewatWaktu({ soal_mulai_at: null, detik_per_soal: 60 }, batas * 2)).toBe(false)
  })

  it('soal yang dihapus dilewati, putaran habis diacak ulang tanpa mengulang soal terakhir di awal', () => {
    const ada = new Set(['a', 'c', 'd'])
    expect(soalBerikutnya({ urutan: ['a', 'b', 'c'], posisi: 1, putaran: 1 }, ada)).toEqual({ urutan: ['a', 'b', 'c'], posisi: 2, putaran: 1 })
    for (let i = 0; i < 50; i++) {
      const r = soalBerikutnya({ urutan: ['a', 'c', 'd'], posisi: 3, putaran: 1 }, ada)!
      expect(r.posisi).toBe(0)
      expect(r.putaran).toBe(2)
      expect([...r.urutan].sort()).toEqual(['a', 'c', 'd'])
      expect(r.urutan[0]).not.toBe('d')
    }
    expect(soalBerikutnya({ urutan: ['a'], posisi: 1, putaran: 3 }, new Set())).toBeNull()
    expect(putaranBaru(['x'], 'x')).toEqual(['x'])
  })

  it('peringkat endless memakai skor terbaik tiap peserta, skor sama berbagi peringkat', () => {
    const akun = ['ana', 'budi', 'cici', 'dedi'].map((u) => ({ id: u, username: u }))
    const daftar = susunPeringkatEndless(
      [
        { user_id: 'ana', skor: 5, dijawab: 7, skor_at: '2026-12-01T03:00:00Z' },
        { user_id: 'ana', skor: 9, dijawab: 11, skor_at: '2026-12-01T05:00:00Z' },
        { user_id: 'budi', skor: 9, dijawab: 12, skor_at: '2026-12-01T04:00:00Z' },
        { user_id: 'cici', skor: 2, dijawab: 5, skor_at: '2026-12-01T01:00:00Z' },
        { user_id: 'dedi', skor: 0, dijawab: 3, skor_at: null },
        { user_id: 'hantu', skor: 50, dijawab: 50, skor_at: '2026-12-01T01:00:00Z' },
      ],
      akun,
    )
    expect(daftar.map((r) => [r.username, r.skor, r.peringkat])).toEqual([
      ['budi', 9, 1],
      ['ana', 9, 1],
      ['cici', 2, 3],
    ])
  })
})
