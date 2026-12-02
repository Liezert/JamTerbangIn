'use client'
import { useRouter } from 'next/navigation'
import { useActionState, useEffect, useState, useTransition } from 'react'
import { ajakTeman, batalCari, cariLawan, lawanBot, type StatusDuel } from '@/lib/aksi-duel'
import { BOT_SETELAH_MS } from '@/lib/duel'
import { Kirim } from './Form'
import { Sprite } from './Piksel'

type Bank = { id: string; judul: string }

/** Pilih bank soal, lalu cari lawan acak (matchmaking menurut poin duel) atau buat tantangan untuk teman. */
export function MulaiDuel({ bank }: { bank: Bank[] }) {
  const [pilih, setPilih] = useState(bank[0]?.id ?? '')
  const [cari, aksiCari] = useActionState(cariLawan, {} as StatusDuel)
  const [ajak, aksiAjak] = useActionState(ajakTeman, {} as StatusDuel)
  if (!bank.length) return <p className="redup">Belum ada bank soal yang siap. Duel bisa dimulai setelah admin menandai bank soal sebagai Siap.</p>
  const galat = cari.galat ?? ajak.galat
  return (
    <div className="tumpuk">
      <div>
        <label className="label" htmlFor="bank-duel">
          Bank soal
        </label>
        <select id="bank-duel" className="input" value={pilih} onChange={(e) => setPilih(e.target.value)}>
          {bank.map((b) => (
            <option key={b.id} value={b.id}>
              {b.judul}
            </option>
          ))}
        </select>
      </div>
      <div className="deret-tombol">
        <form action={aksiCari}>
          <input type="hidden" name="bankId" value={pilih} />
          <Kirim className="btn btn-primer" menunggu="Masuk antrean…">
            Cari lawan
          </Kirim>
        </form>
        <form action={aksiAjak}>
          <input type="hidden" name="bankId" value={pilih} />
          <Kirim className="btn btn-sekunder" menunggu="Membuat tantangan…">
            Ajak teman
          </Kirim>
        </form>
      </div>
      {galat && (
        <p className="galat-teks" role="alert">
          {galat}
        </p>
      )}
    </div>
  )
}

/**
 * Sedang mencari lawan: bertanya ke server setiap 2 detik. Jendela poin lawan melebar selama menunggu.
 * Setelah 30 detik tanpa lawan, tombol Lawan bot muncul.
 */
export function CariLawan({ bank, masuk }: { bank: string; masuk: number }) {
  const router = useRouter()
  const [info, setInfo] = useState({ menunggu: 0, jendela: 100 })
  const [mulaiLokal] = useState(() => Date.now())
  const [detik, setDetik] = useState(Math.floor(masuk / 1000))
  const [galat, setGalat] = useState('')
  const [proses, mulai] = useTransition()

  useEffect(() => {
    let hidup = true
    async function tanya() {
      if (document.hidden) return
      try {
        const r = await fetch('/api/duel/antrean', { cache: 'no-store' })
        const x: { duel?: string | null; keluar?: boolean; menunggu?: number; jendela?: number } = await r.json()
        if (!hidup) return
        if (x.duel) router.push(`/duel/${x.duel}`)
        else if (x.keluar) router.refresh()
        else setInfo({ menunggu: x.menunggu ?? 0, jendela: x.jendela ?? 100 })
      } catch {}
    }
    tanya()
    const t = setInterval(tanya, 2000)
    const j = setInterval(() => setDetik(Math.floor((masuk + Date.now() - mulaiLokal) / 1000)), 500)
    return () => {
      hidup = false
      clearInterval(t)
      clearInterval(j)
    }
  }, [router, masuk, mulaiLokal])

  const bolehBot = detik * 1000 >= BOT_SETELAH_MS
  return (
    <section className="kartu kartu-isi cari-lawan" aria-labelledby="judul-cari" aria-live="polite">
      <div className="radar" aria-hidden="true">
        <Sprite n="pesawat" skala={3} />
      </div>
      <h2 id="judul-cari">Mencari lawan…</h2>
      <p className="redup">
        {bank} · <span className="mono">{detik}</span> detik · lawan dengan selisih poin sampai <span className="mono">{info.jendela}</span>
      </p>
      {bolehBot ? (
        <div className="pesan">
          Belum ada lawan yang cocok. Tunggu lagi, atau lawan bot yang menjawab secepat dan setepat peserta pada umumnya. Lawan bot tetap mengubah
          poin duel, setengah dari duel biasa.
        </div>
      ) : (
        <p className="kecil redup">Pilihan lawan bot muncul setelah 30 detik.</p>
      )}
      <div className="deret-tombol">
        {bolehBot && (
          <button
            type="button"
            className="btn btn-primer"
            disabled={proses}
            onClick={() =>
              mulai(async () => {
                const r = await lawanBot()
                if (r?.galat) setGalat(r.galat)
              })
            }
          >
            {proses ? 'Menyiapkan bot…' : 'Lawan bot'}
          </button>
        )}
        <form action={batalCari}>
          <button type="submit" className="btn btn-hantu">
            Batal mencari
          </button>
        </form>
      </div>
      {galat && (
        <p className="galat-teks" role="alert">
          {galat}
        </p>
      )}
    </section>
  )
}
