export type Potongan = { teks: string } | { rumus: string; blok: boolean }

// \$ = dolar biasa. Rumus di baris sendiri: $$...$$ atau \[...\]. Rumus dalam kalimat: $...$ atau \(...\).
const POLA = /(\\\$)|\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\$([^$\n]+?)\$|\\\(([\s\S]+?)\\\)/g

/** Pecah teks soal menjadi potongan teks biasa dan rumus LaTeX. */
export function pecahRumus(isi: string): Potongan[] {
  const hasil: Potongan[] = []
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
  // Rumus blok sudah menempati barisnya sendiri; satu ganti baris di sekitarnya akan menjadi baris kosong.
  hasil.forEach((p, i) => {
    if (!('teks' in p)) return
    const sebelum = hasil[i - 1]
    const sesudah = hasil[i + 1]
    if (sebelum && 'blok' in sebelum && sebelum.blok) p.teks = p.teks.replace(/^\r?\n/, '')
    if (sesudah && 'blok' in sesudah && sesudah.blok) p.teks = p.teks.replace(/\r?\n$/, '')
  })
  return hasil.filter((p) => !('teks' in p) || p.teks)
}

export const adaRumus = (isi: string | null | undefined) => !!isi && pecahRumus(isi).some((p) => 'rumus' in p)
