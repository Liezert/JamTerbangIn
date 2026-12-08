// Navigasi kartu dengan W A S D (dan D-pad stik): memilih kartu terdekat ke arah yang ditekan.

export type Arah = 'atas' | 'bawah' | 'kiri' | 'kanan'
export type Kotak = { x: number; y: number; w: number; h: number }

/**
 * Indeks kartu berikutnya dari kartu ke-`kini` ke arah tertentu, atau -1 jika tidak ada.
 * Ke kiri/kanan hanya kartu yang sebaris (bertumpang tindih tegak). Ke atas/bawah, kartu yang segaris tegak didahulukan,
 * lalu yang paling kiri, supaya turun dari kartu lebar mendarat di kartu pertama baris berikutnya.
 */
export function kartuBerikut(daftar: Kotak[], kini: number, arah: Arah): number {
  const d = daftar[kini]
  const tegak = arah === 'atas' || arah === 'bawah'
  const maju = arah === 'bawah' || arah === 'kanan' ? 1 : -1
  let terbaik = -1
  let skor = Infinity
  daftar.forEach((c, i) => {
    if (i === kini) return
    const pusat = tegak ? (c.y + c.h / 2 - (d.y + d.h / 2)) * maju : (c.x + c.w / 2 - (d.x + d.w / 2)) * maju
    if (pusat <= 1) return
    let s: number
    if (tegak) {
      const celah = maju > 0 ? c.y - (d.y + d.h) : d.y - (c.y + c.h)
      const samping = Math.max(0, c.x - (d.x + d.w), d.x - (c.x + c.w))
      s = Math.max(0, celah) + samping * 2 + c.x * 0.001
    } else {
      if (c.y >= d.y + d.h || c.y + c.h <= d.y) return
      const celah = maju > 0 ? c.x - (d.x + d.w) : d.x - (c.x + c.w)
      s = Math.max(0, celah) + Math.abs(c.y - d.y) * 2
    }
    if (s < skor) [terbaik, skor] = [i, s]
  })
  return terbaik
}
