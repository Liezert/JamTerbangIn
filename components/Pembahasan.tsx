'use client'
import { useRef, useState, useTransition } from 'react'
import { laporkanSoal } from '@/lib/aksi-peserta'
import { duaDigit } from '@/lib/format'
import { ALASAN } from '@/lib/laporan'
import type { GambarPublik, Hasil, Tipe } from '@/lib/soal'
import { GambarSoal } from './GambarSoal'
import { Ikon } from './Ikon'
import { Teks } from './Teks'

export type ItemPembahasan = {
  id: string
  nomor: number
  tipe: Tipe
  konteks: string | null
  pertanyaan: string
  gambar: GambarPublik[]
  opsi: { id: string; huruf: string; teks: string; gambar: GambarPublik | null; dipilih: boolean; kunci: boolean }[]
  isian: { jawaban: string; diterima: string[]; cocok: boolean }[]
  hasil: Hasil
  ragu: boolean
  pembahasan: string | null
}

const SARING = [
  ['semua', 'Semua'],
  ['salah', 'Salah'],
  ['kosong', 'Kosong'],
  ['ragu', 'Ragu-ragu'],
] as const
type Saring = (typeof SARING)[number][0]

const CHIP: Record<Hasil, [string, string]> = {
  benar: ['chip chip-titik chip-siap', 'Benar'],
  salah: ['chip chip-salah', 'Salah'],
  kosong: ['chip chip-netral', 'Kosong'],
}

export function Pembahasan({
  item,
  labelJawaban = 'Jawabanmu',
  lapor,
}: {
  item: ItemPembahasan[]
  labelJawaban?: string
  /** Hanya untuk peserta: percobaan ini dan soal yang laporannya masih terbuka. */
  lapor?: { attemptId: string; sudah: string[] }
}) {
  const [saring, setSaring] = useState<Saring>('semua')
  const [dilaporkan, setDilaporkan] = useState(() => new Set(lapor?.sudah ?? []))
  const [target, setTarget] = useState<ItemPembahasan | null>(null)
  const [galat, setGalat] = useState('')
  const [mengirim, mulaiKirim] = useTransition()
  const dialog = useRef<HTMLDialogElement>(null)

  function bukaLaporan(i: ItemPembahasan) {
    setTarget(i)
    setGalat('')
    dialog.current?.showModal()
  }

  function kirimLaporan(form: FormData) {
    if (!lapor || !target) return
    mulaiKirim(async () => {
      const isi = form.getAll('saran').map(String)
      const saran = target.tipe === 'isian' ? isi : isi.filter(Boolean)
      const h = await laporkanSoal(
        lapor.attemptId,
        target.id,
        String(form.get('alasan') ?? ''),
        String(form.get('catatan') ?? ''),
        saran.some(Boolean) ? saran : null,
      ).catch(() => ({
        galat: 'Laporan belum terkirim karena koneksi terputus. Coba lagi.',
      }))
      if (h.galat) return setGalat(h.galat)
      setDilaporkan((d) => new Set(d).add(target.id))
      dialog.current?.close()
    })
  }

  const cocok = (i: ItemPembahasan, s: Saring) => s === 'semua' || (s === 'ragu' ? i.ragu : i.hasil === s)
  const tampil = item.filter((i) => cocok(i, saring))
  return (
    <section aria-labelledby="judul-pembahasan" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="pembahasan-kepala">
        <h2 id="judul-pembahasan">Pembahasan</h2>
        <div className="segmen" role="group" aria-label="Saring pembahasan">
          {SARING.map(([k, label]) => (
            <button key={k} type="button" aria-pressed={saring === k} onClick={() => setSaring(k)}>
              {label} {item.filter((i) => cocok(i, k)).length}
            </button>
          ))}
        </div>
      </div>
      {tampil.length === 0 && (
        <div className="kartu kosong">
          <p>Tidak ada soal dengan status ini di percobaan ini. Pilih saringan lain untuk melihat soal lainnya.</p>
        </div>
      )}
      {tampil.map((i) => (
        <article key={i.id} className="kartu kartu-isi" aria-label={`Soal ${i.nomor}`}>
          <div className="soal-atas">
            <span className="nomor">
              Soal <span className="mono">{duaDigit(i.nomor)}</span>
              {i.ragu && (
                <span className="chip chip-titik chip-draf" style={{ marginLeft: 10 }}>
                  Ragu-ragu
                </span>
              )}
            </span>
            <span className={CHIP[i.hasil][0]}>{CHIP[i.hasil][1]}</span>
          </div>
          {i.konteks && <Teks isi={i.konteks} className="konteks" />}
          <Teks isi={i.pertanyaan} className="pertanyaan" nomorKosong={i.tipe === 'isian'} />
          <GambarSoal gambar={i.gambar} />
          {i.tipe === 'isian' ? (
            <div className="isian-hasil">
              {i.isian.map((b, k) => (
                <div key={k} className={`opsi ${b.cocok ? 'benar' : b.jawaban ? 'salah' : ''}`}>
                  <span className="huruf mono">{k + 1}</span>
                  <span className="isi">
                    <b>{b.jawaban || 'Tidak diisi'}</b>
                    <br />
                    <span className="kecil">Jawaban benar: {b.diterima.join('; ')}</span>
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="opsi-daftar">
              {i.opsi.map((o) => (
                <div key={o.id} className={`opsi ${o.kunci ? 'benar' : o.dipilih ? 'salah' : ''}`}>
                  <span className="huruf">{o.huruf}</span>
                  <span className="isi">
                    <Teks isi={o.teks} as="span" />
                    {o.gambar && <GambarSoal gambar={[o.gambar]} kecil label={`Gambar opsi ${o.huruf}`} />}
                  </span>
                  {(o.dipilih || o.kunci) && (
                    <span className="kecil tanda-jawaban">{[o.dipilih && labelJawaban, o.kunci && 'Jawaban benar'].filter(Boolean).join(', ')}</span>
                  )}
                </div>
              ))}
            </div>
          )}
          {i.pembahasan && (
            <div className="kotak-pembahasan">
              <b>Pembahasan</b>
              <Teks isi={i.pembahasan} />
            </div>
          )}
          {lapor && (
            <div className="lapor-baris">
              {dilaporkan.has(i.id) && (
                <span className="kecil redup" role="status">
                  Laporan terkirim ke admin.
                </span>
              )}
              <button type="button" className="btn btn-hantu" onClick={() => bukaLaporan(i)}>
                <Ikon n="bendera" /> {dilaporkan.has(i.id) ? 'Ubah laporan' : 'Laporkan soal'}
              </button>
            </div>
          )}
        </article>
      ))}

      {lapor && (
        <dialog ref={dialog} className="dialog" aria-labelledby="judul-lapor" onClose={() => setTarget(null)}>
          {target && (
            <form action={kirimLaporan} className="tumpuk">
              <div>
                <h2 id="judul-lapor">Laporkan soal {duaDigit(target.nomor)}</h2>
                <p className="redup" style={{ marginTop: 6 }}>
                  Laporan diteruskan ke admin untuk diperiksa. Nilaimu tidak berubah karena laporan ini.
                </p>
              </div>
              <fieldset className="pilihan-alasan">
                <legend className="label">Apa yang keliru?</legend>
                {Object.entries(ALASAN).map(([k, teks], n) => (
                  <label key={k}>
                    <input type="radio" name="alasan" value={k} required defaultChecked={n === 0} /> {teks}
                  </label>
                ))}
              </fieldset>
              <fieldset className="pilihan-alasan">
                <legend className="label">
                  Jawaban yang menurutmu benar <span className="redup">(opsional)</span>
                </legend>
                {target.tipe === 'isian' ? (
                  target.isian.map((_, k) => (
                    <div key={k}>
                      <label className="kecil redup" htmlFor={`saran-${k}`} style={{ minHeight: 0 }}>
                        Bagian ({k + 1})
                      </label>
                      <input id={`saran-${k}`} name="saran" className="input" maxLength={100} autoComplete="off" />
                    </div>
                  ))
                ) : (
                  <>
                    {target.tipe === 'pilihan_ganda' && (
                      <label>
                        <input type="radio" name="saran" value="" defaultChecked /> Tidak tahu
                      </label>
                    )}
                    {target.opsi.map((o) => (
                      <label key={o.id}>
                        <input type={target.tipe === 'pilihan_ganda' ? 'radio' : 'checkbox'} name="saran" value={o.id} />
                        <span style={{ minWidth: 0 }}>
                          <b>{o.huruf}.</b> <Teks isi={o.teks} as="span" />
                        </span>
                      </label>
                    ))}
                  </>
                )}
              </fieldset>
              <div>
                <label className="label" htmlFor="catatan-lapor">
                  Catatan <span className="redup">(opsional)</span>
                </label>
                <textarea
                  id="catatan-lapor"
                  name="catatan"
                  className="input"
                  rows={3}
                  maxLength={500}
                  placeholder="Contoh: menurut buku paket, jawaban yang benar adalah C."
                />
              </div>
              {galat && (
                <p className="galat-teks" role="alert">
                  {galat}
                </p>
              )}
              <div className="dialog-aksi">
                <button type="button" className="btn btn-sekunder" onClick={() => dialog.current?.close()} disabled={mengirim}>
                  Batal
                </button>
                <button type="submit" className="btn btn-primer" disabled={mengirim}>
                  {mengirim ? 'Mengirim…' : 'Kirim laporan'}
                </button>
              </div>
            </form>
          )}
        </dialog>
      )}
    </section>
  )
}
