// Ikon piksel tombol stik. Satu warna ('f'), digambar dengan currentColor supaya ikut tema dan warna opsi terpilih.

/** Simbol 7 baris: tombol muka PlayStation dan huruf tombol Xbox. */
const SIMBOL: Record<string, string[]> = {
  '✕': ['f.....f', '.f...f.', '..f.f..', '...f...', '..f.f..', '.f...f.', 'f.....f'],
  '○': ['..fff..', '.f...f.', 'f.....f', 'f.....f', 'f.....f', '.f...f.', '..fff..'],
  '□': ['.......', '.fffff.', '.f...f.', '.f...f.', '.f...f.', '.fffff.', '.......'],
  '△': ['...f...', '...f...', '..f.f..', '..f.f..', '.f...f.', '.f...f.', 'fffffff'],
  A: ['.fff.', 'f...f', 'f...f', 'fffff', 'f...f', 'f...f', 'f...f'],
  B: ['ffff.', 'f...f', 'f...f', 'ffff.', 'f...f', 'f...f', 'ffff.'],
  X: ['f...f', 'f...f', '.f.f.', '..f..', '.f.f.', 'f...f', 'f...f'],
  Y: ['f...f', 'f...f', '.f.f.', '..f..', '..f..', '..f..', '..f..'],
  L: ['f....', 'f....', 'f....', 'f....', 'f....', 'f....', 'fffff'],
  R: ['ffff.', 'f...f', 'f...f', 'ffff.', 'f.f..', 'f..f.', 'f...f'],
  T: ['fffff', '..f..', '..f..', '..f..', '..f..', '..f..', '..f..'],
  '1': ['.f.', 'ff.', '.f.', '.f.', '.f.', '.f.', 'fff'],
  '2': ['ff.', '..f', '..f', '.f.', 'f..', 'f..', 'fff'],
}

/** Bingkai tombol bulat bertangga (tombol muka) atau pil (tombol bahu L1/LB, pemicu R2/RT), 13 piksel tinggi, dalamnya kosong. */
function bingkai(lebar: number): string[] {
  const t = 13
  const lengkung = [4, 2, 1, 1] // jarak tepi pada empat baris teratas dan terbawah, membentuk lengkung bertangga
  return Array.from({ length: t }, (_, y) => {
    const i = Math.min(y, t - 1 - y)
    const masuk = lengkung[i] ?? 0
    const baris = Array.from({ length: lebar }, () => '.')
    if (i === 0) for (let x = masuk; x < lebar - masuk; x++) baris[x] = 'f'
    else {
      baris[masuk] = baris[lebar - 1 - masuk] = 'f'
      if (i === 1) baris[masuk + 1] = baris[lebar - 2 - masuk] = 'f'
    }
    return baris.join('')
  })
}

/** Peta piksel lencana untuk label tombol (✕, A, L1, LB, dan seterusnya): bingkai dengan simbol di tengahnya. */
export function petaTombol(label: string): string[] {
  const huruf = [...label].map((c) => SIMBOL[c])
  if (huruf.some((h) => !h)) throw new Error(`Simbol tombol "${label}" belum digambar`)
  // Beberapa huruf (L1, LB) disusun bersebelahan dengan jarak satu piksel.
  const isi = Array.from({ length: 7 }, (_, y) => huruf.map((h) => h[y]).join('.'))
  const lebar = Math.max(13, isi[0].length + 6)
  const peta = bingkai(lebar).map((b) => [...b])
  const kiri = Math.floor((lebar - isi[0].length) / 2)
  isi.forEach((baris, y) => [...baris].forEach((c, x) => c === 'f' && (peta[y + 3][kiri + x] = 'f')))
  return peta.map((b) => b.join(''))
}

/** Stik di petunjuk: badan, D-pad di kiri, dan empat tombol di kanan. */
export const PETA_STIK = [
  '..############..',
  '.f............f.',
  'f...f......f...f',
  'f..fff....f.f..f',
  'f...f......f...f',
  'f..............f',
  'f....ffffff....f',
  'f...f......f...f',
  '.fff........fff.',
].map((b) => b.replace(/#/g, 'f'))
