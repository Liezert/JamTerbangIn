export type JenisStik = 'ps' | 'xbox' | 'umum'

/**
 * Jenis stik dari Gamepad.id. Chrome dan Edge menulis vendor USB (054c Sony, 045e Microsoft); Firefox dan Safari
 * menulis nama perangkat. Stik lain dianggap bertata letak Xbox, karena pemetaan standar mengikuti tata letak itu.
 */
export function jenisStik(id: string): JenisStik {
  const s = id.toLowerCase()
  if (/054c|playstation|dualshock|dualsense/.test(s)) return 'ps'
  if (/045e|xbox|xinput/.test(s)) return 'xbox'
  return 'umum'
}

/** Nomor tombol pada pemetaan standar Gamepad API (W3C "standard gamepad"). */
export const TOMBOL = {
  bawah: 0,
  kanan: 1,
  kiri: 2,
  atas: 3,
  l1: 4,
  r1: 5,
  l2: 6,
  r2: 7,
  mulai: 9,
  dpadAtas: 12,
  dpadBawah: 13,
  dpadKiri: 14,
  dpadKanan: 15,
} as const

/**
 * Opsi A sampai E: empat tombol muka lalu R2/RT. Urutannya mengikuti nomor tombol, jadi di stik Xbox opsi A memakai
 * tombol A dan opsi B memakai tombol B. L1/R1 dipakai untuk pindah soal.
 */
export const TOMBOL_OPSI: readonly number[] = [TOMBOL.bawah, TOMBOL.kanan, TOMBOL.kiri, TOMBOL.atas, TOMBOL.r2]

type Label = { opsi: string[]; nama: string[]; mundur: string; maju: string; ragu: string; menu: string; batal: string; stik: string }

const LABEL: Record<JenisStik, Label> = {
  ps: {
    opsi: ['✕', '○', '□', '△', 'R2'],
    nama: ['Silang', 'Lingkaran', 'Kotak', 'Segitiga', 'R2'],
    mundur: 'L1',
    maju: 'R1',
    ragu: 'L2',
    menu: 'Options',
    batal: '○',
    stik: 'Stik PlayStation',
  },
  xbox: {
    opsi: ['A', 'B', 'X', 'Y', 'RT'],
    nama: ['A', 'B', 'X', 'Y', 'RT'],
    mundur: 'LB',
    maju: 'RB',
    ragu: 'LT',
    menu: 'Menu',
    batal: 'B',
    stik: 'Stik Xbox',
  },
  umum: {
    opsi: ['A', 'B', 'X', 'Y', 'RT'],
    nama: ['A', 'B', 'X', 'Y', 'RT'],
    mundur: 'LB',
    maju: 'RB',
    ragu: 'LT',
    menu: 'Start',
    batal: 'B',
    stik: 'Stik',
  },
}

export const labelStik = (jenis: JenisStik) => LABEL[jenis]

/** Tombol yang baru ditekan dibanding bacaan sebelumnya, supaya menahan tombol tidak memilih berulang kali. */
export function baruDitekan(lalu: readonly boolean[], kini: readonly boolean[]): number[] {
  return kini.flatMap((t, i) => (t && !lalu[i] ? [i] : []))
}
