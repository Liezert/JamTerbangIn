import katex from 'katex'
import type { ReactNode } from 'react'

// \$ = dolar biasa, $$...$$ = rumus di baris sendiri, $...$ = rumus dalam kalimat.
const POLA = /(\\\$)|\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g

/** Teks soal dengan rumus LaTeX. `nomorKosong` mengganti ___ dengan penanda bernomor untuk soal isian. */
export function Teks({
  isi,
  className,
  as: Tag = 'div',
  nomorKosong = false,
}: {
  isi: string
  className?: string
  as?: 'div' | 'span' | 'p'
  nomorKosong?: boolean
}) {
  const bagian: ReactNode[] = []
  let k = 0
  let kosong = 0
  const biasa = (t: string) => {
    if (!nomorKosong) return bagian.push(t)
    t.split(/(_{3,})/).forEach((p) =>
      bagian.push(
        /^_{3,}$/.test(p) ? (
          <span key={k++} className="kosong-isian" aria-label={`bagian kosong ${++kosong}`}>
            ({kosong})
          </span>
        ) : (
          p
        ),
      ),
    )
  }
  let akhir = 0
  for (const m of isi.matchAll(POLA)) {
    if (m.index > akhir) biasa(isi.slice(akhir, m.index))
    if (m[1]) bagian.push('$')
    else {
      const html = katex.renderToString(m[2] ?? m[3], { displayMode: m[2] !== undefined, throwOnError: false })
      bagian.push(<span key={k++} dangerouslySetInnerHTML={{ __html: html }} />)
    }
    akhir = m.index + m[0].length
  }
  if (akhir < isi.length) biasa(isi.slice(akhir))
  return <Tag className={`teks-soal ${className ?? ''}`}>{bagian}</Tag>
}
