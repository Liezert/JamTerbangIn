import Link from 'next/link'
import type { DuelLangsung } from '@/lib/duel-server'
import { Avatar } from './Avatar'
import { Ikon } from './Ikon'
import { Sprite } from './Piksel'

/** Daftar duel yang sedang berjalan dengan tombol Tonton. Dipakai di Beranda dan halaman Duel. */
export function DaftarDuelLangsung({ duel }: { duel: DuelLangsung[] }) {
  if (!duel.length)
    return (
      <div className="kosong-kecil">
        <Sprite n="slime" skala={3} />
        <p className="redup">Belum ada duel yang berlangsung. Mulai duel, dan duelmu tampil di sini untuk ditonton peserta lain.</p>
      </div>
    )
  return (
    <ul className="daftar-langsung">
      {duel.map((d) => (
        <li key={d.id}>
          <div className="langsung-pemain">
            {d.sisi.map((s, i) => (
              <span key={i} className={`langsung-sisi langsung-${i}`}>
                {s.bot ? (
                  <span className="avatar avatar-bot" aria-hidden="true">
                    <Sprite n="pipit" skala={2} bingkai={0} />
                  </span>
                ) : (
                  <Avatar nama={s.nama} foto={s.foto} />
                )}
                <span>
                  <b>{s.nama}</b>
                  <span className="kecil redup">
                    {s.poin} poin · soal {Math.min(s.posisi + 1, d.n)}/{d.n}
                  </span>
                </span>
              </span>
            ))}
            <span className="langsung-vs" aria-hidden="true">
              VS
            </span>
          </div>
          <span className="kecil redup langsung-info">
            {d.bank} · <Ikon n="mata" ukuran={14} /> {d.penonton} menonton
          </span>
          <Link href={`/duel/${d.id}`} className="btn btn-sekunder" aria-label={`Tonton duel ${d.sisi[0].nama} melawan ${d.sisi[1].nama}`}>
            Tonton
          </Link>
        </li>
      ))}
    </ul>
  )
}
