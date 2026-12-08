import type { Metadata } from 'next'
import Link from 'next/link'
import { Sprite } from '@/components/Piksel'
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
            <Sprite n="daun" skala={4} className="biji-0" />
            <span>
              <b>Kebun</b>
              <span className="redup">
                Tanam biji, siram, lalu jawab soalnya. Benar: pohon tumbuh. Salah: tersambar petir. Jual kapan saja, beli biji yang lebih mahal.
              </span>
              <span className="kecil">
                {formatKoin(Number(kebun.koin))} koin
                {kebun.biji !== null ? ` · sedang menanam ${BIJI[kebun.biji].nama} setinggi ${kebun.batang.length} batang` : ''}
              </span>
            </span>
            <span className="btn btn-primer">Main</span>
          </Link>
          <Link href="/minigame/ular" className="kartu kartu-minigame">
            <Sprite n="apel" skala={5} />
            <span>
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
