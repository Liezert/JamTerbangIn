import Link from 'next/link'
import type { BarisEndless } from '@/lib/peringkat'
import { Avatar } from './Avatar'

/** Daftar peringkat satu papan minigame. */
export function PapanMinigame(p: {
  daftar: BarisEndless[]
  satuan: string
  userId: string
  foto: Map<string, string>
  kosong: string
  label: string
}) {
  if (!p.daftar.length)
    return (
      <div className="kartu kosong">
        <h2>Belum ada peringkat</h2>
        <p>{p.kosong}</p>
      </div>
    )
  const saya = p.daftar.find((r) => r.user_id === p.userId)
  return (
    <section className="kartu" aria-label={p.label}>
      <h2 className="daftar-judul">
        {p.daftar.length} peserta{saya ? ` · kamu #${saya.peringkat}` : ''}
      </h2>
      <ol className="daftar-peringkat">
        {p.daftar.map((r) => (
          <li key={r.user_id} className={r.user_id === p.userId ? 'saya' : undefined}>
            <span className={`no-peringkat mono ${r.peringkat <= 3 ? `atas juara-${r.peringkat}` : ''}`} aria-label={`Peringkat ${r.peringkat}`}>
              {r.peringkat}
            </span>
            <Avatar nama={r.username} foto={p.foto.get(r.user_id)} />
            <span className="nama-peringkat">
              <Link href={`/profil/${r.username}`}>{r.username}</Link>
              {r.user_id === p.userId && <span className="kecil redup">kamu</span>}
            </span>
            <span className="angka-peringkat">
              <b className="mono">{r.skor.toLocaleString('id-ID')}</b>
              <span className="kecil redup">{p.satuan}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}
