import type { Metadata } from 'next'
import Link from 'next/link'
import { PapanMinigame } from '@/components/PapanMinigame'
import { Ular } from '@/components/Ular'
import { petaFoto } from '@/lib/foto'
import { papanUlar } from '@/lib/minigame-server'
import { halamanUntuk } from '@/lib/sesi'

export const metadata: Metadata = { title: 'Ular' }

export default async function HalamanUlar() {
  const s = await halamanUntuk('peserta')
  const [papan, foto] = await Promise.all([papanUlar(), petaFoto()])
  if (!papan)
    return (
      <div className="kartu kosong">
        <h2>Ular sedang disiapkan</h2>
        <p>Coba lagi nanti.</p>
      </div>
    )
  const saya = papan.find((r) => r.user_id === s.id)
  return (
    <>
      <div className="kepala">
        <div>
          <p className="kecil">
            <Link href="/minigame">Minigame</Link> /
          </p>
          <h1>Ular</h1>
          <p>Makin banyak apel, makin panjang dan cepat ularmu. Kalah jika menabrak tembok atau tubuhnya sendiri.</p>
        </div>
      </div>
      <Ular userId={s.id} papan={papan} terbaik={saya?.skor ?? null} />
      <h2 className="judul-bagian">Peringkat Ular</h2>
      <PapanMinigame
        daftar={papan}
        satuan="poin"
        userId={s.id}
        foto={foto}
        label="Peringkat Ular"
        kosong="Jawab benar satu soal apel untuk masuk papan ini."
      />
      <p className="catatan">Skor terbaik dalam satu permainan. Skor sama diurutkan menurut siapa yang lebih dulu mencapainya.</p>
    </>
  )
}
