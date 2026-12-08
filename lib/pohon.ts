// Pohon piksel Kebun, digambar dari aturan, bukan sprite tetap. Bentuknya tetap untuk biji yang sama dan membesar mengikuti
// tinggi dengan skala log, supaya pohon 5 batang dan 500 batang sama-sama muat di panggung. Batang bermutasi tampil
// sebagai buah berwarna di tajuk.
import { MUTASI, type HurufMutasi } from './kebun'

export const UKURAN = 64
const X0 = 32
const Y0 = UKURAN - 1
const MAKS_BUAH = 30
/** Huruf peta yang termasuk tajuk (daun, kelopak), tempat buah boleh menempel. */
const TAJUK = 'DdLHfFy'

const GARIS = '#191a3a'
/** Warna per biji. B/b/l batang gelap-terang, D/d/L/H daun gelap-terang, sisanya khusus biji. */
export const WARNA_POHON: Record<string, string>[] = [
  // Kacang: tanaman merambat hijau.
  { '#': GARIS, B: '#2f7a3a', b: '#4cb94c', l: '#8be07a', D: '#2f7a3a', d: '#4cb94c', L: '#86d66b', H: '#c8f59a' },
  // Bunga Matahari.
  {
    '#': GARIS,
    B: '#2f6b2a',
    b: '#4c9a3c',
    l: '#7cc95a',
    D: '#2f7a3a',
    d: '#4cb94c',
    L: '#86d66b',
    H: '#b8ef8e',
    F: '#e8a317',
    f: '#ffd23f',
    y: '#fff3a0',
    c: '#5a3a1e',
    C: '#8a5a3c',
  },
  // Bambu.
  { '#': GARIS, B: '#4f9a2f', b: '#8bd14b', l: '#c8ef8a', n: '#3d7a24', D: '#3d7a24', d: '#6bbf3f', L: '#a6e070', H: '#d4f58a' },
  // Beringin, dengan akar gantung.
  { '#': GARIS, B: '#4a2f1c', b: '#6b4426', l: '#8a5a3c', r: '#5a3a24', D: '#1d5c2e', d: '#2f8f46', L: '#4cb94c', H: '#86d66b' },
  // Sakura, dengan kelopak gugur.
  { '#': GARIS, B: '#3a2420', b: '#5a3a2a', l: '#7a5240', D: '#d0507f', d: '#ff8fbd', L: '#ffc2db', H: '#ffe8f1', p: '#ffc2db' },
  // Pohon Langit: tajuk awan bertingkat dan kilau bintang.
  { '#': GARIS, B: '#8a93b8', b: '#c9d4ec', l: '#ffffff', D: '#7a6ad0', d: '#aab6ff', L: '#dfe5ff', H: '#ffffff', x: '#ffd23f' },
]

export type Buah = { x: number; y: number; h: HurufMutasi; i: number }
export type GambarPohon = { peta: string[]; buah: Buah[]; kotak: [number, number, number, number] }

/** Besar pohon 0,3 sampai 1 menurut tinggi (0 = tunas). Log, supaya tiap batang awal terasa dan pohon raksasa tetap muat. */
export const besarPohon = (tinggi: number) => (tinggi <= 0 ? 0 : 0.3 + 0.7 * Math.min(1, Math.log1p(tinggi) / Math.log1p(150)))

function acak(benih: number) {
  return () => {
    benih = (benih + 0x6d2b79f5) | 0
    let t = Math.imul(benih ^ (benih >>> 15), 1 | benih)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
/** Bising tetap per piksel, tidak bergantung urutan gambar. */
const bising = (x: number, y: number, benih: number) => {
  const s = Math.sin(x * 12.9898 + y * 78.233 + benih * 37.719) * 43758.5453
  return s - Math.floor(s)
}

type Peta = string[][]
const kosong = (): Peta => Array.from({ length: UKURAN }, () => Array<string>(UKURAN).fill('.'))
function titik(p: Peta, x: number, y: number, c: string) {
  x = Math.round(x)
  y = Math.round(y)
  if (x >= 0 && y >= 0 && x < UKURAN && y < UKURAN) p[y][x] = c
}
const isi = (p: Peta, x: number, y: number) => p[y]?.[x] !== undefined && p[y][x] !== '.'

/** Batang meruncing dari pangkal (x, y) setinggi t, lebar a di pangkal sampai z di ujung. geser(u) melengkungkannya. */
function batang(p: Peta, x: number, y: number, t: number, a: number, z: number, geser: (u: number) => number = () => 0): [number, number] {
  let cx = x
  for (let i = 0; i <= t; i++) {
    const u = i / Math.max(t, 1)
    cx = x + geser(u)
    const w = Math.max(1, Math.round(a + (z - a) * u))
    const kiri = Math.round(cx - (w - 1) / 2)
    for (let j = 0; j < w; j++) titik(p, kiri + j, y - i, w >= 3 && j === 0 ? 'l' : w >= 2 && j === w - 1 ? 'B' : 'b')
  }
  return [cx, y - t]
}

/** Dahan lurus yang menipis ke ujung. */
function dahan(p: Peta, x0: number, y0: number, x1: number, y1: number, tebal: number) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1)
  for (let i = 0; i <= n; i++) {
    const w = Math.max(1, Math.round(tebal * (1 - (0.5 * i) / n)))
    const x = Math.round(x0 + ((x1 - x0) * i) / n - (w - 1) / 2)
    const y = Math.round(y0 + ((y1 - y0) * i) / n - (w - 1) / 2)
    for (let dy = 0; dy < w; dy++) for (let dx = 0; dx < w; dx++) titik(p, x + dx, y + dy, w > 1 && dy === w - 1 ? 'B' : 'b')
  }
}

/** Gumpalan daun berbentuk elips bertepi tak rata, diarsir dari kiri atas. gelap > 0 untuk lapisan belakang. */
function gumpal(p: Peta, cx: number, cy: number, rx: number, ry: number, benih: number, gelap = 0) {
  for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++)
    for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
      const nx = (x - cx) / rx
      const ny = (y - cy) / ry
      if (nx * nx + ny * ny > 1 + (bising(x, y, benih) - 0.5) * 0.4) continue
      const v = -(nx * 0.55 + ny * 0.85) + (bising(y, x, benih) - 0.5) * 0.4 - gelap
      titik(p, x, y, v > 0.8 ? 'H' : v > 0.2 ? 'L' : v > -0.45 ? 'd' : 'D')
    }
}

/** Garis tepi gelap di sekeliling semua yang sudah digambar. */
function tepi(p: Peta) {
  const kena: [number, number][] = []
  for (let y = 0; y < UKURAN; y++)
    for (let x = 0; x < UKURAN; x++)
      if (p[y][x] === '.' && [isi(p, x - 1, y), isi(p, x + 1, y), isi(p, x, y - 1), isi(p, x, y + 1)].some(Boolean)) kena.push([x, y])
  for (const [x, y] of kena) p[y][x] = '#'
}

function tunas(p: Peta, benih: number) {
  batang(p, X0, Y0, 4, 1, 1)
  gumpal(p, X0 - 2.5, Y0 - 5, 2.3, 1.3, benih)
  gumpal(p, X0 + 2.5, Y0 - 6, 2.3, 1.3, benih + 1)
  tepi(p)
}

function kacang(p: Peta, f: number, benih: number) {
  const t = Math.round(12 + 26 * f)
  const geser = (u: number) => 1.6 * Math.sin(u * t * 0.28)
  const [ux, uy] = batang(p, X0, Y0, t, 2, 1, geser)
  for (let i = 5, sisi = 1; i < t - 2; i += 4, sisi = -sisi) {
    const x = X0 + geser(i / t)
    gumpal(p, x + sisi * (2.6 + 2 * f), Y0 - i - 1, 2.2 + 1.8 * f, 1.4 + 0.9 * f, benih + i)
  }
  gumpal(p, ux - 1.5, uy + 1, 2.8 + 2 * f, 2.2 + 1.2 * f, benih + 90, 0.2)
  gumpal(p, ux + 1.5, uy - 0.5, 2.6 + 2 * f, 2.2 + 1.2 * f, benih + 91)
  tepi(p)
}

function bungaMatahari(p: Peta, f: number, benih: number) {
  const t = Math.round(16 + 30 * f)
  const geser = (u: number) => 1.5 * Math.sin(u * Math.PI)
  const [ux, uy] = batang(p, X0, Y0, t, f > 0.6 ? 3 : 2, 2, geser)
  for (const [u, sisi] of [
    [0.25, -1],
    [0.42, 1],
    [0.6, -1],
    [0.75, 1],
  ] as const) {
    if (u > 0.3 + f * 0.5) continue
    const x = X0 + geser(u) + sisi * (3 + 2.4 * f)
    gumpal(p, x, Y0 - t * u + 1, 3 + 2.2 * f, 1.8 + 0.9 * f, benih + u * 100)
  }
  const r = 4 + 5 * f
  const cy = uy - r * 0.7
  for (let y = Math.floor(cy - r - 2); y <= cy + r + 2; y++)
    for (let x = Math.floor(ux - r - 2); x <= ux + r + 2; x++) {
      const dx = x - ux
      const dy = y - cy
      const d = Math.hypot(dx, dy)
      const terang = -(dx * 0.55 + dy * 0.85) / r
      if (d <= r * 0.55) titik(p, x, y, (x + y) % 2 && terang > -0.1 ? 'C' : 'c')
      else if (d <= r + 1.3 * Math.abs(Math.cos(Math.atan2(dy, dx) * 6))) titik(p, x, y, terang > 0.45 ? 'y' : terang > -0.4 ? 'f' : 'F')
    }
  tepi(p)
}

/** Helai daun runcing dari (x, y) sepanjang n piksel ke arah (dx, dy), terkulai di ujung. */
function helai(p: Peta, x: number, y: number, dx: number, dy: number, n: number) {
  for (let i = 0; i <= n; i++) {
    const u = i / n
    const px = x + dx * i
    const py = y + dy * i + u * u * 2.5
    titik(p, px, py, 'd')
    if (u < 0.7) titik(p, px, py - 1, u < 0.35 ? 'L' : 'd')
    if (u > 0.15 && u < 0.5) titik(p, px, py + 1, 'D')
  }
}

function bambu(p: Peta, f: number, benih: number) {
  const r = acak(benih)
  const tinggi = 18 + 42 * f
  const rumpun = [
    { dx: 0, h: 1 },
    { dx: -4, h: 0.74 },
    { dx: 4, h: 0.86 },
    { dx: -8, h: 0.55 },
  ].slice(0, 1 + Math.round(f * 3))
  const miring = rumpun.map(() => (r() - 0.5) * 3)
  rumpun.forEach((c, k) => {
    const t = Math.round(tinggi * c.h)
    const xDi = (i: number) => X0 + c.dx + (miring[k] * i) / t
    for (let i = 0; i <= t; i++) {
      const x = Math.round(xDi(i)) - 1
      const ruas = i % 7 === 6
      for (let j = 0; j < 3; j++) titik(p, x + j, Y0 - i, ruas ? 'n' : ['l', 'b', 'B'][j])
    }
    for (let i = 13; i < t - 2; i += 7) {
      if (bising(k, i, benih) < 0.4) continue
      const sisi = bising(i, k, benih) < 0.5 ? -1 : 1
      helai(p, xDi(i) + sisi * 2, Y0 - i, sisi, -0.35, Math.round(4 + 3 * f))
    }
    const ux = xDi(t)
    helai(p, ux - 1, Y0 - t, -1, -0.5, Math.round(4 + 3 * f))
    helai(p, ux + 1, Y0 - t, 1, -0.6, Math.round(4 + 3 * f))
    helai(p, ux, Y0 - t - 1, 0.25, -1, 3)
  })
  tepi(p)
}

function beringin(p: Peta, f: number, benih: number) {
  const r = acak(benih)
  const t = Math.round(9 + 16 * f)
  const a = 4 + 5 * f
  const [ux, uy] = batang(p, X0, Y0, t, a, 3 + 2 * f)
  for (let s = -1; s <= 1; s += 2) {
    titik(p, X0 + s * (a / 2 + 1), Y0, 'b')
    titik(p, X0 + s * (a / 2 + 2), Y0, s < 0 ? 'l' : 'B')
    titik(p, X0 + s * (a / 2 + 1), Y0 - 1, 'b')
  }
  const hw = 9 + 21 * f
  const hc = 6 + 10 * f
  const cy = uy - hc * 0.6
  dahan(p, ux, uy, ux - hw * 0.55, cy + hc * 0.2, 2 + f)
  dahan(p, ux, uy, ux + hw * 0.55, cy + hc * 0.1, 2 + f)
  const lapis: [number, number, number, number][] = [
    [-0.6, 0.15, 0.42, 0.35],
    [0.6, 0.15, 0.42, 0.35],
    [0, -0.25, 0.5, 0.35],
    [-0.78, 0.35, 0.28, 0],
    [0.78, 0.35, 0.28, 0],
    [-0.38, -0.05, 0.36, 0],
    [0.38, -0.05, 0.36, 0],
    [0, -0.5, 0.34, 0],
    [0, 0.25, 0.34, 0],
  ]
  lapis.forEach(([dx, dy, rr, gelap], i) => gumpal(p, ux + dx * hw, cy + dy * hc * 2, rr * hw, rr * hw * 0.72, benih + i, gelap))
  tepi(p)
  const akar = 2 + Math.round(4 * f)
  const posisi = Array.from({ length: 6 }, () => r())
  for (let k = 0; k < akar; k++) {
    const x = Math.round(ux + (posisi[k] * 2 - 1) * hw * 0.75)
    if (Math.abs(x - X0) <= a / 2 + 1) continue
    let y = Math.round(cy)
    while (y < Y0 && isi(p, x, y + 1)) y++
    const sampai = y + Math.round((Y0 - y) * (0.35 + posisi[(k + 3) % 6] * 0.45))
    for (let yy = y + 1; yy <= sampai; yy++) titik(p, x, yy, 'r')
  }
}

function sakura(p: Peta, f: number, benih: number) {
  const r = acak(benih)
  const t = Math.round(9 + 15 * f)
  const arah = r() < 0.5 ? -1 : 1
  const [ux, uy] = batang(p, X0, Y0, t, 3 + 3 * f, 2, (u) => arah * 2.5 * Math.sin(u * Math.PI))
  const hw = 8 + 17 * f
  const hc = 6 + 9 * f
  const ujung: [number, number][] = [
    [ux - hw * 0.6, uy - hc * 0.7],
    [ux + hw * 0.55, uy - hc * 0.9],
    [ux + arah * 2, uy - hc * 1.3],
  ]
  for (const [x, y] of ujung) dahan(p, ux, uy, x, y, 2 + f)
  const lapis: [number, number, number, number][] = [
    [-0.55, -0.75, 0.4, 0.3],
    [0.55, -0.95, 0.4, 0.3],
    [0.05, -1.35, 0.42, 0.3],
    [-0.7, -0.6, 0.3, 0],
    [0.7, -0.8, 0.3, 0],
    [-0.2, -1.1, 0.36, 0],
    [0.3, -1.3, 0.32, 0],
  ]
  lapis.forEach(([dx, dy, rr, gelap], i) => gumpal(p, ux + dx * hw, uy + dy * hc, rr * hw, rr * hw * 0.8, benih + i, gelap))
  for (let y = 0; y < UKURAN; y++) for (let x = 0; x < UKURAN; x++) if (p[y][x] === 'd' && bising(x, y, benih + 5) < 0.12) p[y][x] = 'H'
  tepi(p)
  const kelopak = 3 + Math.round(4 * f)
  for (let k = 0; k < kelopak; k++) {
    const x = Math.round(ux + (r() * 2 - 1) * hw)
    const y = Math.round(uy + r() * (Y0 - uy - 2))
    if (!isi(p, x, y) && !isi(p, x + 1, y)) titik(p, x, y, 'p')
  }
}

function pohonLangit(p: Peta, f: number, benih: number) {
  const r = acak(benih)
  const t = Math.round(16 + 28 * f)
  const geser = (u: number) => 1.5 * Math.sin(u * Math.PI * 2)
  const [ux, uy] = batang(p, X0, Y0, t, 3 + 2 * f, 2, geser)
  // Tajuk awan bertingkat: makin ke atas makin kecil, batang terlihat di sela tingkat.
  const tingkat = 2 + Math.round(f * 2)
  for (let i = 0; i < tingkat; i++) {
    const u = 0.38 + (0.62 * i) / Math.max(tingkat - 1, 1)
    const x = X0 + geser(u)
    const y = Y0 - t * u
    const hw = (7 + 15 * f) * (1 - 0.5 * (i / Math.max(tingkat - 1, 1)))
    const ry = 1.4 + f
    gumpal(p, x, y, hw, ry, benih + i * 11, 0.35)
    gumpal(p, x - hw * 0.4, y - ry * 0.7, hw * 0.5, ry * 0.9, benih + i * 13)
    gumpal(p, x + hw * 0.35, y - ry * 0.8, hw * 0.45, ry * 0.9, benih + i * 17)
  }
  gumpal(p, ux, uy - 2.5, 2.5 + 2 * f, 2 + f, benih + 99)
  tepi(p)
  const kilau = 2 + Math.round(4 * f)
  for (let k = 0; k < kilau; k++) {
    const x = Math.round(ux + (r() * 2 - 1) * (8 + 18 * f))
    const y = Math.round(uy - 4 + r() * t * 0.7)
    if ([0, 1, -1].some((d) => isi(p, x + d, y) || isi(p, x, y + d))) continue
    titik(p, x, y, 'x')
    if (f > 0.6)
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
        if (!isi(p, x + dx, y + dy)) titik(p, x + dx, y + dy, 'x')
  }
}

const GAMBAR = [kacang, bungaMatahari, bambu, beringin, sakura, pohonLangit]

/** Buah untuk tiap batang bermutasi, paling langka dulu, menempel di tajuk dan tidak saling tumpuk. */
function letakBuah(p: Peta, batangPohon: string, benih: number): Buah[] {
  const mut = [...batangPohon].flatMap((c, i) => (c in MUTASI ? [{ h: c as HurufMutasi, i }] : []))
  if (!mut.length) return []
  mut.sort((a, b) => MUTASI[a.h].bobot - MUTASI[b.h].bobot || a.i - b.i)
  const daun = (x: number, y: number) => TAJUK.includes(p[y]?.[x] ?? '.')
  const calon: [number, number][] = []
  for (let y = 0; y < UKURAN - 1; y++)
    for (let x = 0; x < UKURAN - 1; x++) if (daun(x, y) && daun(x + 1, y) && daun(x, y + 1) && daun(x + 1, y + 1)) calon.push([x, y])
  const r = acak(benih + 7)
  for (let i = calon.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[calon[i], calon[j]] = [calon[j], calon[i]]
  }
  const buah: Buah[] = []
  const batas = Math.min(mut.length, MAKS_BUAH)
  for (const [x, y] of calon) {
    if (buah.length >= batas) break
    if (buah.some((b) => Math.abs(b.x - x) < 4 && Math.abs(b.y - y) < 4)) continue
    buah.push({ x, y, ...mut[buah.length] })
  }
  return buah
}

/** Gambar pohon untuk biji dan batang tertentu. Hasilnya sama untuk masukan yang sama. */
export function gambarPohon(biji: number, batangPohon: string, tinggi = batangPohon.length): GambarPohon {
  const p = kosong()
  const benih = 7919 * (biji + 1)
  const f = besarPohon(tinggi)
  if (f === 0) tunas(p, benih)
  else GAMBAR[biji](p, f, benih)
  const buah = f === 0 ? [] : letakBuah(p, batangPohon, benih)
  let [x0, y0, x1, y1] = [UKURAN, UKURAN, 0, 0]
  p.forEach((baris, y) =>
    baris.forEach((c, x) => {
      if (c === '.') return
      x0 = Math.min(x0, x)
      y0 = Math.min(y0, y)
      x1 = Math.max(x1, x)
      y1 = Math.max(y1, y)
    }),
  )
  return { peta: p.map((b) => b.join('')), buah, kotak: [x0, y0, x1, y1] }
}
