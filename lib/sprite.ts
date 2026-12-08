// Sprite piksel JamTerbangIn. Tiap sprite berisi satu atau dua bingkai; tiap huruf satu piksel, titik = kosong.

export const WARNA: Record<string, string> = {
  '#': '#191a3a',
  w: '#ffffff',
  a: '#c9d4ec',
  k: '#ffd23f',
  K: '#e8a317',
  o: '#ff8c42',
  O: '#c8641f',
  b: '#5aa4ff',
  B: '#2752c6',
  r: '#e5484d',
  R: '#a8323a',
  g: '#b6bfcd',
  c: '#8a5a3c',
  u: '#8b7bd8',
  U: '#5a4aa8',
  y: '#fff3a0',
  h: '#6bd16b',
  H: '#2f8f46',
  // Warna slime penjaga ujian diatur per ujian lewat CSS.
  t: 'var(--s1)',
  s: 'var(--s2)',
  S: 'var(--s3)',
}

export const SPRITE = {
  // Maskot: Pipit, burung pilot berkacamata terbang dan bersyal merah.
  pipit: [
    [
      '.....######.....',
      '....#cccccc#....',
      '...#cccccccc#...',
      '..#ggbwgggbwg#..',
      '..#kkkkkkkkkk#..',
      '.#kkkkkkkkw#kk#.',
      '.#kkkkkkkkkkkoo#',
      '.#kkkkkkkkkkko#.',
      'r#rrrrrrrrrrr#..',
      'rR#kKKkkkkkkk#..',
      '.r#KKKKkkkkkk#..',
      '...#KKKKKKKK#...',
      '....#o##o###....',
    ],
    [
      '.....######.....',
      '....#cccccc#....',
      '...#cccccccc#...',
      '..#ggbwgggbwg#..',
      '#K#kkkkkkkkkk#..',
      '#KK#kkkkkkw#kk#.',
      '.#KKKkkkkkkkkoo#',
      '.#KKkkkkkkkkko#.',
      'r#rrrrrrrrrrr#..',
      'rR#kkkkkkkkkk#..',
      '.r#kkkkkkkkkk#..',
      '...#KKKKKKKK#...',
      '....#o##o###....',
    ],
  ],
  // Monster awan badai: soal sulit yang bisa "dikalahkan" dengan diklik.
  badai: [
    [
      '......####........',
      '....##uuuu##.###..',
      '...#uuuuuuuu#uuu#.',
      '.##uuuuuuuuuuuuuu#',
      '#uuuu##uu##uuuuuU#',
      '#uuuuw#uu#wuuuuUU#',
      '#uuuuuuuuuuuuuuUU#',
      '#uuuuu#u#u#uuuuUU#',
      '.#UUuuuuuuuuuuUU#.',
      '..##UUU####UUU##..',
      '....###....###....',
      '..................',
    ],
    [
      '......####........',
      '....##uuuu##.###..',
      '...#uuuuuuuu#uuu#.',
      '.##uuuuuuuuuuuuuu#',
      '#uuuu##uu##uuuuuU#',
      '#uuuuw#uu#wuuuuUU#',
      '#uuuuuuuuuuuuuuUU#',
      '#uuuuu#u#u#uuuuUU#',
      '.#UUuuuuuuuuuuUU#.',
      '..##UUU####UUU##..',
      '....###.yy.###....',
      '.......yy.........',
    ],
  ],
  // Slime penjaga tiap ujian.
  slime: [
    [
      '....####....',
      '..##tttt##..',
      '.#ttssssss#.',
      '.#tssssssS#.',
      '#tsw#ssw#sS#',
      '#ssw#ssw#sS#',
      '#sssssssssS#',
      '#ssss##sssS#',
      '#sSSSSSSSSS#',
      '.##########.',
    ],
    [
      '............',
      '...######...',
      '.##tttttt##.',
      '#ttssssssSS#',
      '#tsw#ssw#sS#',
      '#ssw#ssw#sS#',
      '#sssssssssS#',
      '#ssss##sssS#',
      '#sSSSSSSSSS#',
      '############',
    ],
  ],
  awan: [['......wwww......', '..www.wwwwww....', '.wwwwwwwwwwwwww.', 'wwwwwwwwwwwwwwww', 'aaaaaaaaaaaaaaaa']],
  burung: [
    ['#.....#', '.##.##.', '...#...'],
    ['.......', '###.###', '...#...'],
  ],
  kelelawar: [
    ['u...u.u...u', 'uu..uuu..uu', '.uuuyuyuuu.', '..u.uuu.u..', '...........'],
    ['....u.u....', '.uu.uuu.uu.', 'uuuuyuyuuuu', 'u.u.uuu.u.u', '....u.u....'],
  ],
  // Ubin bukit untuk tanah di adegan langit, diulang mendatar.
  bukit: [
    [
      '..........hhhh..................',
      '.......hhhhhhhhhh.........hhh...',
      '....hhhhhhhhhhhhhhhh....hhhhhhh.',
      '..hhhhhhhhhhhhhhhhhhhhhhhhhhhhhh',
      'hhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhh',
      'HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHH',
    ],
  ],
  // Slime tidur untuk keadaan kosong.
  slimeTidur: [
    [
      '.........gggg.',
      '...........g..',
      '..........g...',
      '.........gggg.',
      '....####......',
      '..##tttt##....',
      '.#ttssssss#...',
      '.#tssssssS#...',
      '#tss##s##sS#..',
      '#sssssssssS#..',
      '#sssss#sssS#..',
      '#sSSSSSSSSS#..',
      '.##########...',
    ],
  ],
  bintang: [['.y.', 'yyy', '.y.']],
  bulan: [['...yyy..', '.yyyy...', '.yyy....', 'yyy.....', 'yyy.....', '.yyy....', '.yyyy...', '...yyy..']],
  matahari: [['....k....', '.k.....k.', '...kkk...', '..kkkkk..', 'k.kkkkk.k', '..kkkkk..', '...kkk...', '.k.....k.', '....k....']],
  pesawat: [['#.............', '#B#...........', '#BB#########..', '#bbbbbbbbbww#.', '.#bbbBBBbbbbb#', '..###BBB#####.', '.....###......']],
  // Kucing oranye yang tidur di sidebar; bangun saat diklik.
  kucing: [
    ['.#.#..........', '#o#o#.........', '#ooooo#######.', '#OoOoooooooOo#', '#ooooooooooOo#', '.#oooooooooo#o', '..##########o.'],
    ['.#.#..........', '#o#o#.........', '#ooooo#######.', '#y#y#ooooooOo#', '#ooooooooooOo#', '.#oooooooooo#o', '..##########o.'],
  ],
  mahkota: [['k..k..k', 'kk.k.kk', 'kkkkkkk', 'krkbkrk', 'KKKKKKK']],
  // Minigame Kebun dan Ular.
  pot: [
    ['############', '#OOOOOOOOOO#', '############', '.#cccccccc#.', '.#cOccccOc#.', '.#cccccccc#.', '..#cccccc#..', '..#cOcccc#..', '...######...'],
  ],
  siram: [
    [
      '...#####.......',
      '..#.....#....##',
      '.#########..#b#',
      '.#bbbbbbb#.#b#.',
      '.#bwbbbbbb#b#..',
      '.#bwbbbbbbbb#..',
      '.#bbbbbbbB#....',
      '.#BBBBBBBB#....',
      '..########.....',
    ],
  ],
  petir: [['...####', '..#kkk#', '..#kk#.', '.#kk#..', '.#kkkk#', '#kkkkk#', '###kk#.', '..#k#..', '..#k#..', '.#k#...', '.##....']],
  apel: [['....##...', '....#h#..', '.###H###.', '#rrrrwrr#', '#rrrrrwr#', '#rrrrrrr#', '#Rrrrrrr#', '.#RRrrR#.', '..#####..']],
  // Mahkota daun pohon Kebun; warnanya diatur per biji lewat CSS (--s1 sampai --s3).
  daun: [
    [
      '.....######.....',
      '...##tttttt##...',
      '..#ttttssttttt#.',
      '.#ttssttttsstts#',
      '#tttttttsstttss#',
      '#sttsstttttssts#',
      '#ssttttssttttsS#',
      '.#SsssSSssssSS#.',
      '..##SSS##SSS##..',
      '....##....##....',
    ],
  ],
} satisfies Record<string, string[][]>

export type NamaSprite = keyof typeof SPRITE

/** Satu path per warna: deret piksel sewarna dalam satu baris digabung jadi satu persegi panjang. */
export function jalur(peta: string[]): { huruf: string; d: string }[] {
  const per = new Map<string, string>()
  peta.forEach((baris, y) => {
    for (let x = 0; x < baris.length; x++) {
      const c = baris[x]
      if (c === '.') continue
      let n = 1
      while (baris[x + n] === c) n++
      per.set(c, (per.get(c) ?? '') + `M${x} ${y}h${n}v1h${-n}z`)
      x += n - 1
    }
  })
  return [...per].map(([huruf, d]) => ({ huruf, d }))
}

/** SVG utuh satu bingkai, untuk latar CSS (data URI). */
export function svgSprite(peta: string[], warna: Record<string, string> = WARNA): string {
  const isi = jalur(peta)
    .map((j) => `<path fill="${warna[j.huruf]}" d="${j.d}"/>`)
    .join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${peta[0].length} ${peta.length}" shape-rendering="crispEdges">${isi}</svg>`
}
