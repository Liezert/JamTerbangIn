import katex from 'katex'
import type { ReactNode } from 'react'
import { pecahRumus, sorotKode } from '@/lib/rumus'

/** Rangkaian aksara Jawa (blok Unicode U+A980 sampai U+A9DF), boleh berisi spasi di tengahnya. */
const POLA_JAWA = /([ꦀ-꧟](?:[ꦀ-꧟\s]*[ꦀ-꧟])?)/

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
    if ('kode' in p) {
      const isiKode = sorotKode(p.kode, p.bahasa).map((t, i) =>
        t.jenis ? (
          <span key={i} className={`sk-${t.jenis}`}>
            {t.teks}
          </span>
        ) : (
          t.teks
        ),
      )
      if (!p.blok)
        bagian.push(
          <code key={k++} className="kode-sebaris">
            {isiKode}
          </code>,
        )
      else {
        // Di dalam tombol opsi (as="span") tidak boleh ada <pre>, jadi blok kode memakai span bergaya blok.
        const Blok = Tag === 'span' ? 'span' : 'pre'
        bagian.push(
          <Blok key={k++} className="kode-blok" data-bahasa={p.bahasa || undefined} translate="no">
            <code>{isiKode}</code>
          </Blok>,
        )
      }
    } else if ('rumus' in p) {
      const html = katex.renderToString(p.rumus, {
        displayMode: p.blok,
        throwOnError: false,
      })
      bagian.push(<span key={k++} dangerouslySetInnerHTML={{ __html: html }} />)
    } else if (!nomorKosong) bagian.push(...aksara(p.teks))
    else
      for (const t of p.teks.split(/(_{3,})/))
        if (/^_{3,}$/.test(t))
          bagian.push(
            <span key={k++} className="kosong-isian" aria-label={`bagian kosong ${++kosong}`}>
              ({kosong})
            </span>,
          )
        else bagian.push(...aksara(t))
  }
  // Aksara Jawa diberi tanda bahasa untuk pembaca layar dan ukuran sedikit lebih besar karena sandhangan bertumpuk.
  function aksara(t: string) {
    return t.split(POLA_JAWA).map((x, i) =>
      i % 2 ? (
        <span key={k++} className="aksara-jawa" lang="jv-Java">
          {x}
        </span>
      ) : (
        x
      ),
    )
  }
  return <Tag className={`teks-soal ${className ?? ''}`}>{bagian}</Tag>
}
