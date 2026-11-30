import katex from 'katex'
import type { ReactNode } from 'react'
import { pecahRumus } from '@/lib/rumus'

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
  for (const p of pecahRumus(isi)) {
    if ('rumus' in p) {
      const html = katex.renderToString(p.rumus, {
        displayMode: p.blok,
        throwOnError: false,
      })
      bagian.push(<span key={k++} dangerouslySetInnerHTML={{ __html: html }} />)
    } else if (!nomorKosong) bagian.push(p.teks)
    else
      for (const t of p.teks.split(/(_{3,})/))
        bagian.push(
          /^_{3,}$/.test(t) ? (
            <span key={k++} className="kosong-isian" aria-label={`bagian kosong ${++kosong}`}>
              ({kosong})
            </span>
          ) : (
            t
          ),
        )
  }
  return <Tag className={`teks-soal ${className ?? ''}`}>{bagian}</Tag>
}
