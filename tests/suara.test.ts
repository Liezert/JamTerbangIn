import { describe, expect, it } from 'vitest'
import { rapikanNama } from '../lib/peran'
import { DETIK_MAKS, jendelaBaru, puncak, wav } from '../lib/suara'

describe('pemotong suara', () => {
  const j = { mulai: 2, selesai: 5 }

  it('tepi awal dan akhir tetap di dalam berkas dan tidak saling melewati', () => {
    expect(jendelaBaru('awal', -3, j, 20)).toEqual({ mulai: 0, selesai: 5 })
    expect(jendelaBaru('awal', 9, j, 20).mulai).toBeCloseTo(4.7)
    expect(jendelaBaru('akhir', 30, { mulai: 17, selesai: 18 }, 20)).toEqual({ mulai: 17, selesai: 20 })
    expect(jendelaBaru('akhir', 0, j, 20).selesai).toBeCloseTo(2.3)
  })

  it('menarik satu tepi melewati batas panjang ikut menyeret tepi lainnya', () => {
    expect(jendelaBaru('akhir', 12, j, 20)).toEqual({ mulai: 12 - DETIK_MAKS, selesai: 12 })
    expect(jendelaBaru('awal', 0, { mulai: 8, selesai: 10 }, 20)).toEqual({ mulai: 0, selesai: DETIK_MAKS })
  })

  it('geser memindahkan seluruh potongan tanpa mengubah panjangnya', () => {
    expect(jendelaBaru('geser', 10, j, 20)).toEqual({ mulai: 10, selesai: 13 })
    expect(jendelaBaru('geser', 19, j, 20)).toEqual({ mulai: 17, selesai: 20 })
  })

  it('bentuk gelombang dinormalkan, WAV berkepala 44 byte', () => {
    expect(puncak(new Float32Array([0.1, -0.5, 0.25, 0]), 2)).toEqual([1, 0.5])
    const b = new DataView(wav(new Float32Array([0, 1, -1]), 32000))
    expect(b.byteLength).toBe(44 + 6)
    expect(String.fromCharCode(b.getUint8(8), b.getUint8(9), b.getUint8(10), b.getUint8(11))).toBe('WAVE')
    expect(b.getUint32(24, true)).toBe(32000)
    expect(b.getInt16(46, true)).toBe(0x7fff)
  })
})

describe('nama asli', () => {
  it('menerima nama dan nama panggilan, menolak angka dan isian kosong', () => {
    expect(rapikanNama('  Intan   Sari ')).toBe('Intan Sari')
    expect(rapikanNama("Ma'ruf A.")).toBe("Ma'ruf A.")
    expect(rapikanNama('Rafi')).toBe('Rafi')
    expect(rapikanNama('x')).toBeNull()
    expect(rapikanNama('bot123')).toBeNull()
    expect(rapikanNama('')).toBeNull()
  })
})
