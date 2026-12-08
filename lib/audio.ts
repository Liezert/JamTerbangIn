// Efek suara dan musik latar chiptune, disintesis langsung dengan Web Audio (tanpa berkas audio). Browser baru mengizinkan
// suara setelah pengguna menyentuh halaman, jadi musik mulai pada sentuhan atau tombol pertama.

export type Atur = { musik: boolean; efek: boolean }
const KUNCI = 'jt-suara'
const AWAL: Atur = { musik: true, efek: true }

let atur: Atur | null = null
const pendengar = new Set<() => void>()

/** Pengaturan suara tersimpan di perangkat ini. */
export function aturSuara(): Atur {
  if (atur) return atur
  if (typeof window === 'undefined') return AWAL
  try {
    atur = { ...AWAL, ...JSON.parse(localStorage.getItem(KUNCI) ?? '{}') }
  } catch {
    atur = AWAL
  }
  return atur!
}
export const aturAwal = () => AWAL
export function langgananSuara(f: () => void) {
  pendengar.add(f)
  return () => pendengar.delete(f)
}
export function ubahSuara(baru: Partial<Atur>) {
  atur = { ...aturSuara(), ...baru }
  try {
    localStorage.setItem(KUNCI, JSON.stringify(atur))
  } catch {}
  pendengar.forEach((f) => f())
  if (!atur.musik) hentikanMusik()
  else if (laguMinta) mulaiMusik(laguMinta)
}

let ctx: AudioContext | null = null
let gMusik: GainNode
let gEfek: GainNode
let desisan: AudioBuffer

function siap(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!C) return null
    ctx = new C()
    gMusik = ctx.createGain()
    gMusik.gain.value = 0
    gMusik.connect(ctx.destination)
    gEfek = ctx.createGain()
    gEfek.gain.value = 0.32
    gEfek.connect(ctx.destination)
    desisan = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const d = desisan.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
  return ctx
}

function nada(tujuan: AudioNode, hz: number, t: number, lama: number, jenis: OscillatorType, vol: number, hzAkhir?: number) {
  const c = ctx!
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = jenis
  o.frequency.setValueAtTime(hz, t)
  if (hzAkhir) o.frequency.exponentialRampToValueAtTime(hzAkhir, t + lama)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008)
  g.gain.exponentialRampToValueAtTime(0.0001, t + lama)
  o.connect(g).connect(tujuan)
  o.start(t)
  o.stop(t + lama + 0.02)
}

function desis(tujuan: AudioNode, t: number, lama: number, vol: number, jenis: BiquadFilterType, hz: number, hzAkhir?: number) {
  const c = ctx!
  const s = c.createBufferSource()
  const f = c.createBiquadFilter()
  const g = c.createGain()
  s.buffer = desisan
  f.type = jenis
  f.frequency.setValueAtTime(hz, t)
  if (hzAkhir) f.frequency.exponentialRampToValueAtTime(hzAkhir, t + lama)
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + lama)
  s.connect(f).connect(g).connect(tujuan)
  s.start(t, Math.random() * 0.5)
  s.stop(t + lama + 0.02)
}

const NADA: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
/** 'C#5', 'Bb4' ke Hz. */
function hz(n: string) {
  const m = /^([A-G])([#b]?)(\d)$/.exec(n)
  if (!m) return 0
  return 440 * 2 ** ((NADA[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12 - 69) / 12)
}
const ARPEGIO = (dasar: string, langkah: number[], jeda: number) => langkah.map((s, i) => [hz(dasar) * 2 ** (s / 12), i * jeda] as const)

export type NamaBunyi = 'klik' | 'benar' | 'salah' | 'koin' | 'siram' | 'tumbuh' | 'petir' | 'mutasi' | 'makan' | 'tabrak' | 'hitung' | 'mulai'

/** Mainkan efek suara. tingkat: kelangkaan mutasi 0 (umum) sampai 4 (mitos). */
export function bunyi(n: NamaBunyi, tingkat = 0) {
  if (!aturSuara().efek) return
  const c = siap()
  if (!c) return
  const t = c.currentTime + 0.01
  const e = gEfek
  switch (n) {
    case 'klik':
      return nada(e, 1320, t, 0.035, 'square', 0.12)
    case 'hitung':
      return nada(e, 660, t, 0.09, 'square', 0.2)
    case 'mulai':
      return nada(e, 990, t, 0.22, 'square', 0.22)
    case 'benar':
      for (const [f, d] of ARPEGIO('C6', [0, 7, 12], 0.07)) nada(e, f, t + d, 0.14, 'square', 0.2)
      return
    case 'salah':
      nada(e, 220, t, 0.18, 'square', 0.22, 160)
      return nada(e, 160, t + 0.16, 0.26, 'square', 0.22, 90)
    case 'koin':
      nada(e, hz('B5'), t, 0.07, 'square', 0.2)
      return nada(e, hz('E6'), t + 0.07, 0.3, 'square', 0.2)
    case 'makan':
      return nada(e, 520, t, 0.09, 'square', 0.2, 1040)
    case 'siram':
      return desis(e, t, 0.7, 0.5, 'bandpass', 2400, 700)
    case 'tumbuh':
      nada(e, 300, t, 0.25, 'triangle', 0.35, 900)
      return nada(e, hz('E6'), t + 0.22, 0.12, 'square', 0.12)
    case 'petir':
      desis(e, t, 0.25, 0.9, 'highpass', 1200)
      desis(e, t + 0.05, 1.2, 0.8, 'lowpass', 900, 80)
      return nada(e, 70, t, 1, 'sawtooth', 0.25, 35)
    case 'tabrak':
      desis(e, t, 0.35, 0.7, 'lowpass', 1800, 200)
      return nada(e, 330, t, 0.45, 'square', 0.2, 55)
    case 'mutasi': {
      // Makin langka, makin panjang dan tinggi arpeggionya.
      const langkah = [0, 4, 7, 12, 16, 19, 24].slice(0, 3 + tingkat)
      for (const [f, d] of ARPEGIO(tingkat >= 3 ? 'C6' : 'G5', langkah, 0.06)) nada(e, f, t + d, 0.16, 'square', 0.18)
      if (tingkat >= 2) for (let i = 0; i < 4 + tingkat * 2; i++) nada(e, 2000 + Math.random() * 2000, t + 0.25 + i * 0.05, 0.06, 'triangle', 0.08)
      return
    }
  }
}

// ---------- Musik ----------
// Lagu ditulis per ketukan seperenam belas (16 langkah per birama). Akor menentukan bas dan arpeggio; melodi per birama
// berisi 16 token: nada (misalnya 'E5'), '.' tahan nada sebelumnya, '_' diam.
type Lagu = {
  bpm: number
  akor: string[]
  melodi?: string[]
  /** x akar, o akar oktaf atas, 5 kuint, '.' diam. */
  bas: string
  /** 1-3 nada akor, 4 akar oktaf atas. */
  arp: string
  drum?: { k?: string; s?: string; h?: string }
  vol: number
}

export const LAGU = {
  beranda: {
    bpm: 100,
    akor: ['C', 'Am', 'F', 'G'],
    melodi: [
      'E5 . G5 . C6 . . . B5 . G5 . E5 . . .',
      'A5 . . . G5 . E5 . C5 . . . D5 . E5 .',
      'F5 . A5 . C6 . A5 . G5 . F5 . E5 . . .',
      'D5 . . . G5 . . . B4 . D5 . G5 . _ .',
    ],
    bas: 'x.......5...x...',
    arp: '1.2.3.2.1.2.3.4.',
    drum: { k: 'x.......x.......', h: '....h.......h...' },
    vol: 0.16,
  },
  ujian: {
    bpm: 72,
    akor: ['Am', 'F', 'C', 'G'],
    bas: 'x...............',
    arp: '1...2...3...2...',
    vol: 0.09,
  },
  duel: {
    bpm: 140,
    akor: ['Dm', 'Bb', 'C', 'A'],
    melodi: [
      'D5 . F5 . A5 . D6 . C6 . A5 . F5 . A5 .',
      'Bb5 . . . A5 . F5 . D5 . F5 . Bb5 . . .',
      'C6 . . . G5 . E5 . C5 . E5 . G5 . C6 .',
      'C#6 . . . A5 . E5 . C#5 . E5 . A5 . _ .',
    ],
    bas: 'x.x.o.x.x.x.o.x.',
    arp: '1.3.1.3.1.3.1.3.',
    drum: { k: 'x...x...x...x...', s: '....s.......s...', h: 'h.h.h.h.h.h.h.h.' },
    vol: 0.15,
  },
  kebun: {
    bpm: 108,
    akor: ['G', 'Em', 'C', 'D'],
    melodi: [
      'B4 . D5 . G5 . . . F#5 . G5 . A5 . . .',
      'G5 . E5 . . . B4 . E5 . F#5 . G5 . . .',
      'E5 . G5 . C6 . . . B5 . A5 . G5 . . .',
      'F#5 . . . A5 . . . D5 . E5 . F#5 . _ .',
    ],
    bas: 'x...5...x...5...',
    arp: '1.3.2.3.1.3.2.3.',
    drum: { k: 'x.......x.......', h: '..h...h...h...h.' },
    vol: 0.15,
  },
  ular: {
    bpm: 150,
    akor: ['Am', 'G', 'F', 'E'],
    melodi: [
      'A4 . C5 . E5 . A5 . G5 . E5 . C5 . E5 .',
      'B4 . D5 . G5 . B5 . A5 . G5 . D5 . G5 .',
      'A4 . C5 . F5 . A5 . G5 . F5 . C5 . F5 .',
      'G#4 . B4 . E5 . G#5 . . . E5 . _ . . .',
    ],
    bas: 'x.o.x.o.x.o.x.o.',
    arp: '................',
    drum: { k: 'x...x...x...x...', s: '....s.......s...', h: 'h.h.h.h.h.h.h.h.' },
    vol: 0.14,
  },
  peringkat: {
    bpm: 118,
    akor: ['F', 'Dm', 'Bb', 'C'],
    melodi: [
      'C5 . F5 . A5 . . . C6 . . . A5 . . .',
      'D5 . F5 . A5 . . . D6 . C6 . A5 . . .',
      'Bb4 . D5 . F5 . . . Bb5 . A5 . F5 . . .',
      'C5 . E5 . G5 . . . C6 . . . _ . . .',
    ],
    bas: 'x.......x...5...',
    arp: '1.2.3.4.3.2.1.2.',
    drum: { k: 'x.......x.......', s: '........s.......', h: '..h...h...h...h.' },
    vol: 0.15,
  },
} satisfies Record<string, Lagu>
export type NamaLagu = keyof typeof LAGU

/** Lagu untuk tiap halaman. */
export function laguHalaman(path: string): NamaLagu {
  if (path.startsWith('/minigame/kebun')) return 'kebun'
  if (path.startsWith('/minigame/ular')) return 'ular'
  if (path.startsWith('/duel')) return 'duel'
  if (/^\/(tes|latihan|endless|ujian)\//.test(path)) return 'ujian'
  if (/^\/(peringkat|profil|wrapped|sertifikat|hasil)/.test(path)) return 'peringkat'
  return 'beranda'
}

/** Nada akor (Hz) pada oktaf tertentu: 'Am' = A C E, 'Bb' = Bb D F. */
function nadaAkor(akor: string, oktaf: number) {
  const m = /^([A-G][#b]?)(m?)$/.exec(akor)!
  const akar = hz(m[1] + oktaf)
  return [0, m[2] ? 3 : 4, 7].map((s) => akar * 2 ** (s / 12))
}

let laguMinta: NamaLagu | null = null
let laguMain: NamaLagu | null = null
let langkah = 0
let waktu = 0
let jam: ReturnType<typeof setInterval> | null = null

function mainLangkah(l: Lagu, i: number, t: number, dt: number) {
  const m = gMusik
  const s = i % 16
  const birama = Math.floor(i / 16)
  const akor = nadaAkor(l.akor[birama % l.akor.length], 3)
  const b = l.bas[s]
  if (b !== '.') nada(m, b === 'o' ? akor[0] : b === '5' ? akor[2] / 2 : akor[0] / 2, t, dt * 1.8, 'triangle', 0.5)
  const a = l.arp[s]
  if (a !== '.') nada(m, a === '4' ? akor[0] * 4 : akor[Number(a) - 1] * 2, t, dt * 0.9, 'square', 0.07)
  const token = l.melodi?.[birama % l.melodi.length].split(' ')
  if (token && token[s] !== '.' && token[s] !== '_') {
    let n = 1
    while (token[s + n] === '.') n++
    nada(m, hz(token[s]), t, dt * n * 0.92, 'square', 0.16)
  }
  if (l.drum?.k?.[s] === 'x') nada(m, 150, t, 0.12, 'sine', 0.8, 45)
  if (l.drum?.s?.[s] === 's') desis(m, t, 0.12, 0.35, 'bandpass', 1800)
  if (l.drum?.h?.[s] === 'h') desis(m, t, 0.04, 0.2, 'highpass', 7000)
}

function jadwal() {
  const c = ctx
  if (!c || !laguMain) return
  const l: Lagu = LAGU[laguMain]
  const dt = 60 / l.bpm / 4
  if (waktu < c.currentTime) waktu = c.currentTime + 0.05
  while (waktu < c.currentTime + 0.15) {
    mainLangkah(l, langkah++, waktu, dt)
    waktu += dt
  }
}

/** Ganti lagu latar (dengan pudar singkat). Belum berbunyi sampai pengguna menyentuh halaman. */
export function mulaiMusik(n: NamaLagu) {
  laguMinta = n
  if (!aturSuara().musik || !ctx) return
  const c = ctx
  if (laguMain === n && jam) return
  const t = c.currentTime
  gMusik.gain.cancelScheduledValues(t)
  gMusik.gain.setValueAtTime(gMusik.gain.value, t)
  gMusik.gain.linearRampToValueAtTime(0, t + 0.25)
  setTimeout(() => {
    if (laguMinta !== n || !aturSuara().musik) return
    laguMain = n
    langkah = 0
    waktu = c.currentTime + 0.05
    gMusik.gain.cancelScheduledValues(c.currentTime)
    gMusik.gain.setValueAtTime(0, c.currentTime)
    gMusik.gain.linearRampToValueAtTime(LAGU[n].vol, c.currentTime + 1.2)
    if (!jam) jam = setInterval(jadwal, 30)
  }, 260)
}

export function hentikanMusik() {
  if (jam) clearInterval(jam)
  jam = null
  laguMain = null
  if (ctx) gMusik.gain.setValueAtTime(0, ctx.currentTime)
}

/** Pasang sekali: buka audio pada sentuhan pertama, dan diam saat tab disembunyikan. */
export function pasangAudio() {
  const buka = () => {
    if (!siap()) return
    window.removeEventListener('pointerdown', buka)
    window.removeEventListener('keydown', buka)
    if (laguMinta) mulaiMusik(laguMinta)
  }
  window.addEventListener('pointerdown', buka)
  window.addEventListener('keydown', buka)
  const lihat = () => {
    if (!ctx) return
    if (document.hidden) void ctx.suspend().catch(() => {})
    else void ctx.resume().catch(() => {})
  }
  document.addEventListener('visibilitychange', lihat)
  return () => {
    window.removeEventListener('pointerdown', buka)
    window.removeEventListener('keydown', buka)
    document.removeEventListener('visibilitychange', lihat)
  }
}
