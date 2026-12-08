import type { Metadata } from 'next'
import Link from 'next/link'
import { Sprite } from '@/components/Piksel'
import { PohonPiksel } from '@/components/Pohon'
import { BIJI, formatKoin } from '@/lib/kebun'
import { kebunMilik, papanUlar } from '@/lib/minigame-server'
import { halamanUntuk } from '@/lib/sesi'

export const metadata: Metadata = { title: 'Minigame' }

export default async function Minigame() {
  const s = await halamanUntuk('peserta')
  const [kebun, ular] = await Promise.all([kebunMilik(s.id), papanUlar()])
  const sayaUlar = ular?.find((r) => r.user_id === s.id)
  return (
    <>
      <div className="kepala">
        <div>
          <h1>Minigame</h1>
          <p>Main sambil latihan. Soalnya diambil acak dari semua bank soal yang siap dikerjakan, termasuk bank baru.</p>
        </div>
      </div>
      {kebun === undefined || ular === null ? (
        <div className="kartu kosong">
          <h2>Minigame sedang disiapkan</h2>
          <p>Coba lagi nanti.</p>
        </div>
      ) : (
        <div className="kisi-minigame">
          <Link href="/minigame/kebun" className="kartu kartu-minigame">
            <span className="minigame-gambar gambar-kebun">
              <PohonPiksel
                biji={kebun.biji ?? 3}
                batang={kebun.biji === null ? '' : kebun.batang}
                tinggi={kebun.biji === null ? 30 : undefined}
                ikon
              />
              <Sprite n="pot" skala={4} />
            </span>
            <span className="minigame-isi">
              <b>Kebun</b>
              <span className="redup">Tanam biji, siram, lalu jawab soalnya. Benar: pohon tumbuh dan bisa bermutasi. Salah: tersambar petir.</span>
              <span className="kecil">
                {formatKoin(Number(kebun.koin))} koin
                {kebun.biji !== null ? ` · ${BIJI[kebun.biji].nama} setinggi ${kebun.batang.length} batang` : ''}
              </span>
            </span>
            <span className="btn btn-primer">Main</span>
          </Link>
          <Link href="/minigame/ular" className="kartu kartu-minigame">
            <span className="minigame-gambar gambar-ular">
              <UlarMini />
            </span>
            <span className="minigame-isi">
              <b>Ular</b>
              <span className="redup">Arahkan ular ke apel tanpa menabrak tembok atau tubuhnya sendiri. Tiap apel membuka satu soal.</span>
              <span className="kecil">{sayaUlar ? `Terbaikmu ${sayaUlar.skor} poin · peringkat ${sayaUlar.peringkat}` : 'Belum ada skor'}</span>
            </span>
            <span className="btn btn-primer">Main</span>
          </Link>
        </div>
      )}
    </>
  )
}

/** Gambar ular kecil di papan petak untuk kartu Ular. */
function UlarMini() {
  const tubuh = [
    [1, 7],
    [2, 7],
    [3, 7],
    [4, 7],
    [4, 6],
    [4, 5],
    [5, 5],
    [6, 5],
    [7, 5],
    [8, 5],
    [8, 4],
    [8, 3],
    [9, 3],
    [10, 3],
  ]
  return (
    <svg viewBox="0 0 16 10" shapeRendering="crispEdges" aria-hidden="true">
      {tubuh.map(([x, y], i) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={i === tubuh.length - 1 ? '#6bd16b' : i % 2 ? '#2f8f46' : '#4cb94c'} />
      ))}
      <rect x={10.55} y={3.2} width={0.3} height={0.3} fill="#191a3a" />
      <rect x={13} y={3} width={1} height={1} fill="#e5484d" />
      <rect x={13.5} y={2.6} width={0.3} height={0.4} fill="#2f8f46" />
    </svg>
  )
}
