export type Potongan = { teks: string } | { rumus: string; blok: boolean } | { kode: string; bahasa: string; blok: boolean }

// \$ = dolar biasa. Rumus di baris sendiri: $$...$$ atau \[...\]. Rumus dalam kalimat: $...$ atau \(...\).
const POLA = /(\\\$)|\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\$([^$\n]+?)\$|\\\(([\s\S]+?)\\\)/g

// Kode seperti Markdown: ```bahasa ... ``` di baris sendiri, atau `kode` di dalam kalimat. Isinya tidak diproses sebagai rumus.
const POLA_KODE = /```([\w+#.-]*)[^\S\n]*\n([\s\S]*?)\n?```|`([^`\n]+)`/g

function pecahLatex(isi: string, hasil: Potongan[]) {
  const teks = (t: string) => {
    const akhir = hasil.at(-1)
    if (akhir && 'teks' in akhir) akhir.teks += t
    else if (t) hasil.push({ teks: t })
  }
  let akhir = 0
  for (const m of isi.matchAll(POLA)) {
    teks(isi.slice(akhir, m.index))
    if (m[1]) teks('$')
    else hasil.push({ rumus: m[2] ?? m[3] ?? m[4] ?? m[5], blok: m[2] !== undefined || m[3] !== undefined })
    akhir = m.index + m[0].length
  }
  teks(isi.slice(akhir))
}

/** Pecah teks soal menjadi potongan teks biasa, rumus LaTeX, dan kode program. */
export function pecahRumus(isi: string): Potongan[] {
  const hasil: Potongan[] = []
  let akhir = 0
  for (const m of isi.matchAll(POLA_KODE)) {
    pecahLatex(isi.slice(akhir, m.index), hasil)
    hasil.push(m[3] !== undefined ? { kode: m[3], bahasa: '', blok: false } : { kode: m[2], bahasa: m[1].toLowerCase(), blok: true })
    akhir = m.index + m[0].length
  }
  pecahLatex(isi.slice(akhir), hasil)
  // Rumus dan kode blok sudah menempati barisnya sendiri; satu ganti baris di sekitarnya akan menjadi baris kosong.
  hasil.forEach((p, i) => {
    if (!('teks' in p)) return
    const sebelum = hasil[i - 1]
    const sesudah = hasil[i + 1]
    if (sebelum && 'blok' in sebelum && sebelum.blok) p.teks = p.teks.replace(/^\r?\n/, '')
    if (sesudah && 'blok' in sesudah && sesudah.blok) p.teks = p.teks.replace(/\r?\n$/, '')
  })
  return hasil.filter((p) => !('teks' in p) || p.teks)
}

/** Ada rumus atau kode yang perlu dipratinjau. */
export const adaRumus = (isi: string | null | undefined) => !!isi && pecahRumus(isi).some((p) => !('teks' in p))

export type Token = { jenis: 'komentar' | 'string' | 'angka' | 'kunci' | ''; teks: string }

const KATA_KUNCI = new Set(
  (
    'and as assert async await break case catch class const continue def default del do elif else except export extends false ' +
    'finally for from function global if import in is lambda let new none nonlocal not null or pass print raise return self static ' +
    'super switch this throw true try typeof var void while with yield int float double char bool boolean string str void public ' +
    'private protected include using namespace cout cin endl begin end then program procedure writeln readln integer real input range len'
  ).split(' '),
)

/**
 * Pewarnaan sintaks sederhana untuk potongan kode di soal (Python, C/C++, Java, JavaScript, Pascal, dan sejenisnya):
 * komentar, string, angka, dan kata kunci. Bukan parser lengkap, cukup untuk membantu membaca.
 */
export function sorotKode(kode: string, bahasa: string): Token[] {
  const pagar = ['python', 'py', 'sh', 'bash', 'ruby', 'r', ''].includes(bahasa) ? '#[^\\n]*|' : ''
  const pola = new RegExp(
    `(${pagar}\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/)|("(?:\\\\.|[^"\\\\\\n])*"|'(?:\\\\.|[^'\\\\\\n])*')|(\\b\\d+(?:\\.\\d+)?\\b)|([A-Za-z_]\\w*)`,
    'g',
  )
  const hasil: Token[] = []
  let akhir = 0
  for (const m of kode.matchAll(pola)) {
    if (m.index > akhir) hasil.push({ jenis: '', teks: kode.slice(akhir, m.index) })
    const jenis = m[1] ? 'komentar' : m[2] ? 'string' : m[3] ? 'angka' : KATA_KUNCI.has(m[4].toLowerCase()) ? 'kunci' : ''
    const lalu = hasil.at(-1)
    if (!jenis && lalu && !lalu.jenis) lalu.teks += m[0]
    else hasil.push({ jenis, teks: m[0] })
    akhir = m.index + m[0].length
  }
  if (akhir < kode.length) hasil.push({ jenis: '', teks: kode.slice(akhir) })
  return hasil
}
