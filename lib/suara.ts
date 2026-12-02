// Hitungan pemotong efek suara soundboard (admin): jendela potongan, bentuk gelombang, dan berkas WAV hasilnya.

/** Panjang potongan yang boleh diunggah, dalam detik. */
export const DETIK_MAKS = 6
export const DETIK_MIN = 0.3
/** Hasil potongan: mono 32 kHz 16-bit, jadi 6 detik sekitar 384 KB. */
export const RATE_POTONGAN = 32_000

export type Jendela = { mulai: number; selesai: number }

const jepit = (v: number, min: number, maks: number) => Math.min(maks, Math.max(min, v))

/**
 * Geser tepi awal, tepi akhir, atau seluruh potongan ke detik `t`, tetap di dalam berkas dan antara DETIK_MIN sampai DETIK_MAKS.
 * Seperti soundboard Discord: menarik satu tepi melewati batas panjang ikut menyeret tepi lainnya.
 */
export function jendelaBaru(jenis: 'awal' | 'akhir' | 'geser', t: number, j: Jendela, lama: number): Jendela {
  const min = Math.min(DETIK_MIN, lama)
  if (jenis === 'geser') {
    const p = j.selesai - j.mulai
    const mulai = jepit(t, 0, lama - p)
    return { mulai, selesai: mulai + p }
  }
  if (jenis === 'awal') {
    const mulai = jepit(t, 0, j.selesai - min)
    return { mulai, selesai: Math.min(j.selesai, mulai + DETIK_MAKS) }
  }
  const selesai = jepit(t, j.mulai + min, lama)
  return { mulai: Math.max(j.mulai, selesai - DETIK_MAKS), selesai }
}

/** Tinggi `n` batang bentuk gelombang (0 sampai 1, dinormalkan ke batang tertinggi). */
export function puncak(sampel: Float32Array, n: number): number[] {
  const langkah = Math.max(1, Math.floor(sampel.length / n))
  const hasil: number[] = []
  for (let i = 0; i < n; i++) {
    let m = 0
    for (let k = i * langkah; k < Math.min(sampel.length, (i + 1) * langkah); k++) m = Math.max(m, Math.abs(sampel[k]))
    hasil.push(m)
  }
  const tertinggi = Math.max(...hasil) || 1
  return hasil.map((v) => v / tertinggi)
}

/** Berkas WAV PCM 16-bit mono dari sampel -1..1. */
export function wav(sampel: Float32Array, rate: number): ArrayBuffer {
  const v = new DataView(new ArrayBuffer(44 + sampel.length * 2))
  const teks = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)))
  teks(0, 'RIFF')
  v.setUint32(4, 36 + sampel.length * 2, true)
  teks(8, 'WAVE')
  teks(12, 'fmt ')
  v.setUint32(16, 16, true)
  v.setUint16(20, 1, true) // PCM
  v.setUint16(22, 1, true) // mono
  v.setUint32(24, rate, true)
  v.setUint32(28, rate * 2, true)
  v.setUint16(32, 2, true)
  v.setUint16(34, 16, true)
  teks(36, 'data')
  v.setUint32(40, sampel.length * 2, true)
  sampel.forEach((x, i) => v.setInt16(44 + i * 2, jepit(x, -1, 1) * 0x7fff, true))
  return v.buffer
}

/** Detik untuk tampilan, misalnya 1,2. */
export const detik = (t: number) => t.toFixed(1).replace('.', ',')
