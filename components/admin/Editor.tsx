'use client'
/* eslint-disable @next/next/no-img-element -- pratinjau gambar dari Supabase Storage */
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useActionState, useEffect, useRef, useState, useTransition } from 'react'
import { hapusBank, hapusGambar, hapusSoal, siapkanUnggah, simpanPengaturan, simpanSoal, tambahGambar, ubahStatus } from '@/lib/aksi-admin'
import { DETIK_BAWAAN } from '@/lib/endless'
import { duaDigit } from '@/lib/format'
import { adaRumus } from '@/lib/rumus'
import type { Bank } from '@/lib/percobaan'
import { hitungKosong, huruf, punyaKunci, TIPE, type Opsi, type Soal, type Tipe } from '@/lib/soal'
import { PesanGalat, pesanDari, tunggu, unggahLangsung } from '@/lib/unggah'
import { Kirim } from '../Form'
import { Ikon } from '../Ikon'
import { PapanSimbol } from '../PapanSimbol'
import { Teks } from '../Teks'
import { ChipStatus } from './DaftarBank'

type Simpan = 'menyimpan' | 'tersimpan' | 'gagal'

function IsianKunci({ jumlah, kunci, onUbah }: { jumlah: number; kunci: string[][]; onUbah: (k: string[][]) => void }) {
  // Teks mentah disimpan terpisah agar pemisah bisa diketik; kunci diurai dari teks ini.
  // Pemisahnya titik koma, karena koma dipakai di angka desimal (0,5).
  const [mentah, setMentah] = useState(() => Array.from({ length: jumlah }, (_, i) => (kunci[i] ?? []).join('; ')))
  return (
    <>
      <PapanSimbol>
        {mentah.map((m, i) => (
          <div key={i}>
            <label className="label" htmlFor={`kunci-isian-${i}`}>
              Jawaban bagian ({i + 1})
            </label>
            <input
              id={`kunci-isian-${i}`}
              className="input"
              value={m}
              placeholder="Contoh: 8; delapan"
              onChange={(e) => {
                const baru = mentah.map((x, k) => (k === i ? e.target.value : x))
                setMentah(baru)
                onUbah(
                  baru.map((x) =>
                    x
                      .split(';')
                      .map((y) => y.trim())
                      .filter(Boolean),
                  ),
                )
              }}
            />
          </div>
        ))}
      </PapanSimbol>
      <p className="bantuan" style={{ marginTop: 0 }}>
        Pisahkan beberapa jawaban yang diterima dengan titik koma (;). Huruf besar kecil dan spasi diabaikan saat menilai. Tulis jawaban seperti yang
        diketik peserta (misalnya 2x+1 atau √2), bukan LaTeX. Untuk angka desimal, cantumkan kedua bentuknya: 0,5; 0.5.
      </p>
    </>
  )
}

export function Editor({ bank, soal: awal, urlDasar, soalAwal }: { bank: Bank; soal: Soal[]; urlDasar: string; soalAwal?: string }) {
  const router = useRouter()
  const [daftar, setDaftar] = useState(awal)
  // ?soal=<id> (dari halaman Laporan) membuka soal itu langsung.
  const [pilihId, setPilihId] = useState((awal.find((q) => q.id === soalAwal) ?? awal[0])?.id)
  const [cari, setCari] = useState('')
  const [saring, setSaring] = useState<'semua' | 'tanpa'>('semua')
  const [simpan, setSimpan] = useState<Record<string, Simpan>>({})
  const [buka, setBuka] = useState(false)
  const [galatStatus, setGalatStatus] = useState('')
  const [galatGambar, setGalatGambar] = useState('')
  const [galatOpsi, setGalatOpsi] = useState('')
  const [mengunggah, setMengunggah] = useState(false)
  const [sibuk, mulai] = useTransition()
  const [pengaturan, aksiPengaturan] = useActionState(simpanPengaturan.bind(null, bank.id), {})
  const antre = useRef(new Map<string, Soal>())
  const jalan = useRef(new Set<string>())
  const tunda = useRef(new Map<string, ReturnType<typeof setTimeout>>())
  const fileGambar = useRef<HTMLInputElement>(null)
  const gantiRef = useRef<string | undefined>(undefined)
  // Opsi yang sedang diberi gambar lewat tombol gambar di baris opsi.
  const opsiRef = useRef<string | undefined>(undefined)
  const dialogHapus = useRef<HTMLDialogElement>(null)
  const dialogHapusSoal = useRef<HTMLDialogElement>(null)
  const terhapus = useRef(new Set<string>())
  const [galatHapusSoal, setGalatHapusSoal] = useState('')

  const tanpaKunci = daftar.filter((q) => !punyaKunci(q)).length
  const kata = cari.trim().toLowerCase()
  const tampil = daftar.filter(
    (q) => (saring === 'semua' || !punyaKunci(q)) && (!kata || `${q.kode} ${q.pertanyaan} ${q.konteks ?? ''}`.toLowerCase().includes(kata)),
  )
  const q = daftar.find((x) => x.id === pilihId)
  const posisi = tampil.findIndex((x) => x.id === pilihId)
  // Nomor soal mengikuti posisi di bank, jadi tetap urut setelah ada soal yang dihapus.
  const nomor = new Map(daftar.map((x, i) => [x.id, i + 1]))

  async function kirim(id: string): Promise<void> {
    if (jalan.current.has(id) || terhapus.current.has(id)) return
    const data = antre.current.get(id)
    if (!data) return
    antre.current.delete(id)
    jalan.current.add(id)
    setSimpan((s) => ({ ...s, [id]: 'menyimpan' }))
    let ok = false
    try {
      const { tipe, konteks, pertanyaan, opsi, kunci, pembahasan, acak_opsi } = data
      ok = (await simpanSoal(id, { tipe, konteks, pertanyaan, opsi, kunci, pembahasan, acak_opsi })).ok
    } catch {}
    jalan.current.delete(id)
    if (ok) {
      if (antre.current.has(id)) return kirim(id)
      setSimpan((s) => ({ ...s, [id]: 'tersimpan' }))
      return
    }
    if (terhapus.current.has(id)) return
    if (!antre.current.has(id)) antre.current.set(id, data)
    setSimpan((s) => ({ ...s, [id]: 'gagal' }))
    setTimeout(() => kirim(id), 3000)
  }

  function ubah(id: string, ubahan: Partial<Soal>, jeda = 700) {
    const lama = daftar.find((x) => x.id === id)!
    const baru = { ...lama, ...ubahan }
    setDaftar(daftar.map((x) => (x.id === id ? baru : x)))
    setSimpan((s) => ({ ...s, [id]: 'menyimpan' }))
    antre.current.set(id, baru)
    clearTimeout(tunda.current.get(id))
    tunda.current.set(
      id,
      setTimeout(() => {
        tunda.current.delete(id)
        kirim(id)
      }, jeda),
    )
  }

  async function kirimSemua() {
    for (const [id, t] of tunda.current) {
      clearTimeout(t)
      kirim(id)
    }
    tunda.current.clear()
    await tunggu(() => !antre.current.size && !jalan.current.size, 8000)
  }

  // Peringatan jika menutup tab saat masih ada perubahan yang belum terkirim.
  useEffect(() => {
    const cegah = (e: BeforeUnloadEvent) => {
      if (antre.current.size || jalan.current.size) e.preventDefault()
    }
    window.addEventListener('beforeunload', cegah)
    return () => window.removeEventListener('beforeunload', cegah)
  }, [])

  function pilih(id: string) {
    void kirimSemua()
    setGalatGambar('')
    setGalatOpsi('')
    setPilihId(id)
  }

  function gantiTipe(tipe: Tipe) {
    if (!q || tipe === q.tipe) return
    if (tipe === 'isian') return ubah(q.id, { tipe, opsi: [], kunci: Array.from({ length: hitungKosong(q.pertanyaan) }, () => []) }, 0)
    if (q.tipe === 'isian')
      return ubah(
        q.id,
        {
          tipe,
          opsi: [
            { id: 'a', teks: '' },
            { id: 'b', teks: '' },
          ],
          kunci: [],
        },
        0,
      )
    ubah(q.id, { tipe, kunci: tipe === 'pilihan_ganda' && q.kunci.length > 1 ? [] : q.kunci }, 0)
  }

  function ubahPertanyaan(teks: string) {
    if (!q) return
    if (q.tipe !== 'isian') return ubah(q.id, { pertanyaan: teks })
    const n = hitungKosong(teks)
    const kunci = q.kunci as string[][]
    ubah(q.id, { pertanyaan: teks, kunci: kunci.length === n ? kunci : Array.from({ length: n }, (_, i) => kunci[i] ?? []) })
  }

  function ubahOpsi(opsi: Opsi[], kunci = q!.kunci) {
    const ids = new Set(opsi.map((o) => o.id))
    ubah(q!.id, { opsi, kunci: (kunci as string[]).filter((k) => ids.has(k)) })
  }

  function tandaiKunci(id: string) {
    if (!q) return
    const k = q.kunci as string[]
    const baru = q.tipe === 'pilihan_ganda' ? [id] : k.includes(id) ? k.filter((x) => x !== id) : [...k, id]
    ubah(q.id, { kunci: baru }, 0)
  }

  async function unggahGambar(f: File) {
    if (!q) return
    const opsiId = opsiRef.current
    const lapor = opsiId ? setGalatOpsi : setGalatGambar
    lapor('')
    if (!/\.(png|jpe?g|webp)$/i.test(f.name)) return lapor('Gambar harus PNG, JPG, atau WEBP.')
    if (f.size > 5 * 1024 * 1024) return lapor('Gambar lebih dari 5 MB. Kecilkan dulu, lalu unggah ulang.')
    setMengunggah(true)
    try {
      const siap = await siapkanUnggah('gambar', f.name, bank.id)
      if (!siap.ok) throw new PesanGalat(siap.galat)
      await unggahLangsung(siap.url, f)
      const h = await tambahGambar(q.id, siap.path, gantiRef.current, opsiId)
      if (!h.ok) throw new PesanGalat(h.galat)
      setDaftar((d) => d.map((x) => (x.id === q.id ? { ...x, gambar: h.gambar, gambar_hilang: h.gambar_hilang, opsi: h.opsi } : x)))
    } catch (e) {
      lapor(pesanDari(e, 'Gambar belum terunggah karena koneksi terputus. Coba lagi.'))
    } finally {
      setMengunggah(false)
    }
  }

  async function buangGambar(ref: string, lapor = setGalatGambar) {
    if (!q) return
    lapor('')
    try {
      const h = await hapusGambar(q.id, ref)
      if (!h.ok) throw new PesanGalat(h.galat)
      setDaftar((d) => d.map((x) => (x.id === q.id ? { ...x, gambar: h.gambar, gambar_hilang: h.gambar_hilang, opsi: h.opsi } : x)))
    } catch (e) {
      lapor(pesanDari(e, 'Gambar belum terhapus. Coba lagi.'))
    }
  }

  function hapusSoalIni() {
    if (!q) return
    const id = q.id
    mulai(async () => {
      setGalatHapusSoal('')
      const h = await hapusSoal(id).catch(() => ({ ok: false, galat: 'Soal belum terhapus karena koneksi terputus. Coba lagi.' }))
      if (!h.ok) return setGalatHapusSoal(h.galat ?? 'Soal belum terhapus. Coba lagi.')
      // Hentikan simpan otomatis untuk soal yang sudah tidak ada.
      terhapus.current.add(id)
      clearTimeout(tunda.current.get(id))
      tunda.current.delete(id)
      antre.current.delete(id)
      const i = daftar.findIndex((x) => x.id === id)
      const sisa = daftar.filter((x) => x.id !== id)
      setDaftar(sisa)
      setPilihId((sisa[i] ?? sisa[i - 1])?.id)
      dialogHapusSoal.current?.close()
      router.refresh()
    })
  }

  function gantiStatus(status: 'siap' | 'draf') {
    mulai(async () => {
      setGalatStatus('')
      await kirimSemua()
      const h = await ubahStatus(bank.id, status)
      if (h.galat) setGalatStatus(h.galat)
      router.refresh()
    })
  }

  const st = q ? simpan[q.id] : undefined
  const pg = q?.tipe === 'pilihan_ganda'
  const hilangOpsi = q ? q.gambar_hilang.filter((r) => !q.gambar.includes(r)) : []

  return (
    <>
      <nav className="remah" aria-label="Remah roti">
        <Link href="/admin">Bank soal</Link>
        <span aria-hidden="true">/</span>
        <span>{bank.judul}</span>
      </nav>
      <div className="kepala">
        <div>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            {bank.judul} <ChipStatus status={bank.status} tanpaKunci={tanpaKunci} />
          </h1>
          <p>
            {daftar.length} soal{bank.nama_file_sumber ? ` · diimpor dari ${bank.nama_file_sumber}` : ''} · tersimpan otomatis
          </p>
        </div>
        <div className="deret-tombol">
          <button type="button" className="btn btn-sekunder" aria-expanded={buka} aria-controls="pengaturan-bank" onClick={() => setBuka(!buka)}>
            Pengaturan
          </button>
          <details className="konfirmasi menu-ekspor">
            <summary className="btn btn-sekunder">
              <Ikon n="unduh" /> Ekspor
            </summary>
            <div className="kartu kartu-isi">
              <a
                href={`/admin/bank/${bank.id}/ekspor`}
                onClick={async (e) => {
                  e.preventDefault()
                  await kirimSemua()
                  window.open(`/admin/bank/${bank.id}/ekspor`, '_self')
                }}
              >
                <b>Data mentah (.json/.zip)</b>
                <span className="kecil redup">Format bank soal, untuk diimpor ulang atau dicadangkan.</span>
              </a>
              <a
                href={`/cetak/${bank.id}`}
                target="_blank"
                rel="noopener"
                onClick={async (e) => {
                  e.preventDefault()
                  await kirimSemua()
                  window.open(`/cetak/${bank.id}`, '_blank', 'noopener')
                }}
              >
                <b>PDF untuk dibaca atau dicetak</b>
                <span className="kecil redup">Konteks, soal, opsi, kunci jawaban, pembahasan, dan lampiran gambar.</span>
              </a>
            </div>
          </details>
          {bank.status === 'draf' ? (
            <button
              type="button"
              className="btn btn-primer"
              disabled={tanpaKunci > 0 || sibuk || !daftar.length}
              aria-describedby="alasan-siap"
              onClick={() => gantiStatus('siap')}
            >
              {sibuk ? 'Memproses…' : 'Tandai siap'}
            </button>
          ) : (
            <button type="button" className="btn btn-sekunder" disabled={sibuk} onClick={() => gantiStatus('draf')}>
              {sibuk ? 'Memproses…' : 'Kembalikan ke draf'}
            </button>
          )}
        </div>
      </div>
      {bank.status === 'draf' && tanpaKunci > 0 && (
        <p className="kecil redup" id="alasan-siap" style={{ marginTop: -16 }}>
          Tandai siap aktif setelah {tanpaKunci} soal tanpa kunci dilengkapi. Pilih saringan Tanpa kunci untuk melihatnya.
        </p>
      )}
      {bank.status === 'siap' && tanpaKunci > 0 && (
        <div className="pesan pesan-awas">
          <Ikon n="awas" /> {tanpaKunci} soal tidak punya kunci, jadi tidak ikut diundi untuk peserta.
        </div>
      )}
      {galatStatus && (
        <p className="pesan pesan-galat" role="alert">
          <Ikon n="awas" /> {galatStatus}
        </p>
      )}

      {buka && (
        <form id="pengaturan-bank" className="kartu pengaturan" action={aksiPengaturan}>
          <div>
            <label className="label" htmlFor="judul">
              Judul
            </label>
            <input id="judul" name="judul" className="input" defaultValue={bank.judul} required maxLength={120} />
          </div>
          <div>
            <label className="label" htmlFor="mapel">
              Mapel
            </label>
            <input id="mapel" name="mapel" className="input" defaultValue={bank.mapel} maxLength={80} />
          </div>
          <div>
            <label className="label" htmlFor="jumlah">
              Jumlah soal per tes
            </label>
            <input
              id="jumlah"
              name="jumlah_soal_per_tes"
              type="number"
              min={1}
              max={500}
              className="input mono"
              defaultValue={bank.jumlah_soal_per_tes}
              required
            />
          </div>
          <div>
            <label className="label" htmlFor="durasi">
              Durasi (menit)
            </label>
            <input id="durasi" name="durasi_menit" type="number" min={1} max={600} className="input mono" defaultValue={bank.durasi_menit} required />
          </div>
          <div>
            <label className="label" htmlFor="detik">
              Waktu per soal di mode Endless (detik)
            </label>
            <input
              id="detik"
              name="detik_per_soal"
              type="number"
              min={10}
              max={600}
              className="input mono"
              defaultValue={bank.detik_per_soal ?? DETIK_BAWAAN}
              required
              aria-describedby="bantuan-detik"
            />
            <p id="bantuan-detik" className="bantuan">
              10 sampai 600 detik. Berlaku untuk permainan Endless yang dimulai setelah disimpan.
            </p>
          </div>
          <label className="pilihan-saklar" style={{ gridColumn: '1 / -1' }}>
            <input type="checkbox" name="papan_simbol" defaultChecked={bank.papan_simbol} />
            <span>
              <b>Papan simbol di soal isian</b>
              <span className="kecil redup" style={{ display: 'block' }}>
                Tombol ² ³ √ π ≤ ≥ dan lainnya di bawah kotak jawaban. Nyalakan untuk mapel seperti matematika, fisika, atau kimia.
              </span>
            </span>
          </label>
          <div className="deret-tombol" style={{ gridColumn: '1 / -1' }}>
            <Kirim menunggu="Menyimpan…">Simpan pengaturan</Kirim>
            <button type="button" className="btn btn-teks-bahaya" onClick={() => dialogHapus.current?.showModal()}>
              <Ikon n="sampah" /> Hapus bank
            </button>
            <span role="status" className={pengaturan.galat ? 'galat-teks' : 'kecil redup'} style={{ marginTop: 0 }}>
              {pengaturan.galat ?? (pengaturan.ok ? 'Pengaturan tersimpan.' : '')}
            </span>
          </div>
          <p className="bantuan" style={{ gridColumn: '1 / -1', marginTop: 0 }}>
            Jika bank punya lebih sedikit soal berkunci dari jumlah ini, semua soal berkunci dipakai.
          </p>
        </form>
      )}

      <dialog ref={dialogHapusSoal} className="dialog" aria-labelledby="judul-hapus-soal" onClose={() => setGalatHapusSoal('')}>
        {q && (
          <>
            <h2 id="judul-hapus-soal">
              Hapus soal {duaDigit(nomor.get(q.id)!)} ({q.kode})?
            </h2>
            <p>
              Soal ini dihapus dari bank beserta gambarnya. Nilai try out yang sudah dikumpulkan tidak berubah, tetapi soal ini tidak tampil lagi di
              review peserta, dan laporan untuk soal ini ikut terhapus. Tindakan ini tidak bisa dibatalkan.
            </p>
            {galatHapusSoal && (
              <p className="galat-teks" role="alert">
                {galatHapusSoal}
              </p>
            )}
            <div className="dialog-aksi">
              <button type="button" className="btn btn-sekunder" autoFocus onClick={() => dialogHapusSoal.current?.close()} disabled={sibuk}>
                Batal
              </button>
              <button type="button" className="btn btn-bahaya" onClick={hapusSoalIni} disabled={sibuk}>
                {sibuk ? 'Menghapus…' : 'Hapus soal'}
              </button>
            </div>
          </>
        )}
      </dialog>

      <dialog ref={dialogHapus} className="dialog" aria-labelledby="judul-hapus-bank">
        <h2 id="judul-hapus-bank">Hapus {bank.judul}?</h2>
        <p>Bank soal, semua soal, gambar, dan riwayat percobaan peserta di bank ini ikut terhapus. Tindakan ini tidak bisa dibatalkan.</p>
        <form action={hapusBank.bind(null, bank.id)} className="dialog-aksi">
          <button type="button" className="btn btn-sekunder" autoFocus onClick={() => dialogHapus.current?.close()}>
            Batal
          </button>
          <Kirim className="btn btn-bahaya" menunggu="Menghapus…">
            Hapus bank
          </Kirim>
        </form>
      </dialog>

      {!daftar.length ? (
        <div className="kartu kosong">
          <h2>Bank ini belum punya soal</h2>
          <p>Impor ulang file bank soal dari halaman Bank soal.</p>
        </div>
      ) : (
        <div className="editor">
          <aside className="kartu daftar-soal" aria-label="Daftar soal">
            <div className="cari">
              <Ikon n="cari" ukuran={18} />
              <label className="sr-only" htmlFor="cari-soal">
                Cari soal
              </label>
              <input id="cari-soal" type="search" className="input" placeholder="Cari soal" value={cari} onChange={(e) => setCari(e.target.value)} />
            </div>
            <div className="segmen" role="group" aria-label="Saring soal">
              <button type="button" aria-pressed={saring === 'semua'} onClick={() => setSaring('semua')}>
                Semua {daftar.length}
              </button>
              <button type="button" aria-pressed={saring === 'tanpa'} onClick={() => setSaring('tanpa')}>
                Tanpa kunci {tanpaKunci}
              </button>
            </div>
            <ul>
              {tampil.map((x) => (
                <li key={x.id}>
                  <button type="button" className="item-soal" aria-current={x.id === pilihId} onClick={() => pilih(x.id)}>
                    <span className="no mono">{duaDigit(nomor.get(x.id)!)}</span>
                    <span style={{ minWidth: 0 }}>
                      <span className="ringkas">{x.pertanyaan || 'Pertanyaan kosong'}</span>
                      <span className="tanda">
                        {TIPE[x.tipe]}
                        {!punyaKunci(x) && <b>Tanpa kunci</b>}
                        {x.gambar_hilang.length > 0 && <b>Gambar belum ada</b>}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {tampil.length === 0 ? (
              <p className="kecil redup" style={{ padding: '0 12px 8px' }}>
                {saring === 'tanpa' && !kata ? 'Semua soal sudah punya kunci.' : 'Tidak ada soal yang cocok dengan pencarian.'}
              </p>
            ) : (
              saring === 'tanpa' && (
                <p className="kecil redup" style={{ padding: '0 12px 8px' }}>
                  {daftar.length - tanpaKunci} soal lain sudah lengkap. Pilih Semua untuk melihatnya.
                </p>
              )
            )}
          </aside>

          {q ? (
            <section className="kartu form-soal" aria-labelledby="judul-form-soal">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <h2 id="judul-form-soal">
                  Soal {duaDigit(nomor.get(q.id)!)} <span className="kecil redup mono">{q.kode}</span>
                </h2>
                <label className="sr-only" htmlFor="tipe-soal">
                  Tipe soal
                </label>
                <select id="tipe-soal" className="input" style={{ width: 'auto' }} value={q.tipe} onChange={(e) => gantiTipe(e.target.value as Tipe)}>
                  {Object.entries(TIPE).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
                <button type="button" className="btn btn-teks-bahaya" onClick={() => dialogHapusSoal.current?.showModal()}>
                  <Ikon n="sampah" /> Hapus soal
                </button>
              </div>

              <div>
                <label className="label" htmlFor="konteks">
                  Konteks <span className="redup">(opsional)</span>
                </label>
                <textarea id="konteks" className="input" rows={2} value={q.konteks ?? ''} onChange={(e) => ubah(q.id, { konteks: e.target.value })} />
              </div>

              <div>
                <label className="label" htmlFor="pertanyaan">
                  Pertanyaan
                </label>
                <textarea
                  id="pertanyaan"
                  className="input"
                  rows={3}
                  value={q.pertanyaan}
                  aria-describedby="bantuan-pertanyaan"
                  onChange={(e) => ubahPertanyaan(e.target.value)}
                />
                <p className="bantuan" id="bantuan-pertanyaan">
                  {q.tipe === 'isian' ? 'Tulis ___ (tiga garis bawah) untuk setiap bagian kosong. ' : ''}Rumus ditulis dengan LaTeX di antara tanda
                  $...$ atau \(...\); rumus di baris sendiri dengan $$...$$ atau \[...\]. Kode program ditulis di antara baris ```python dan ```, atau
                  `kode` di dalam kalimat.
                </p>
                {(adaRumus(q.pertanyaan) || adaRumus(q.konteks)) && (
                  <div className="pratinjau" style={{ marginTop: 8 }}>
                    <span className="kecil redup">Pratinjau</span>
                    {q.konteks && <Teks isi={q.konteks} />}
                    <Teks isi={q.pertanyaan} nomorKosong={q.tipe === 'isian'} />
                  </div>
                )}
              </div>

              <div className="tumpuk" style={{ gap: 10 }}>
                <span className="label" style={{ marginBottom: 0 }}>
                  Gambar soal
                </span>
                {(q.gambar.length > 0 || hilangOpsi.length > 0) && (
                  <div className="galeri">
                    {[...q.gambar, ...hilangOpsi].map((ref) => {
                      const hilang = q.gambar_hilang.includes(ref)
                      return (
                        <figure key={ref}>
                          {hilang ? (
                            <div className="belum">
                              {q.gambar.includes(ref) ? 'Belum ada' : 'Gambar opsi belum ada'}: {ref}
                            </div>
                          ) : (
                            <img src={urlDasar + ref} alt={`Gambar soal ${duaDigit(nomor.get(q.id)!)}`} />
                          )}
                          <figcaption>
                            {hilang && (
                              <button
                                type="button"
                                className="btn btn-hantu"
                                disabled={mengunggah}
                                onClick={() => {
                                  gantiRef.current = ref
                                  opsiRef.current = undefined
                                  fileGambar.current?.click()
                                }}
                              >
                                Unggah
                              </button>
                            )}
                            <button type="button" className="btn btn-teks-bahaya" onClick={() => buangGambar(ref)} aria-label={`Hapus gambar ${ref}`}>
                              Hapus
                            </button>
                          </figcaption>
                        </figure>
                      )
                    })}
                  </div>
                )}
                <div className="deret-tombol">
                  <button
                    type="button"
                    className="btn btn-sekunder"
                    style={{ borderStyle: 'dashed' }}
                    disabled={mengunggah}
                    onClick={() => {
                      gantiRef.current = undefined
                      opsiRef.current = undefined
                      fileGambar.current?.click()
                    }}
                  >
                    <Ikon n="gambar" /> {mengunggah ? 'Mengunggah…' : 'Tambah gambar soal'}
                  </button>
                  <span className="kecil redup">PNG, JPG, atau WEBP, maksimal 5 MB, opsional</span>
                </div>
                <input
                  ref={fileGambar}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  hidden
                  aria-label="Pilih gambar soal"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    e.target.value = ''
                    if (f) unggahGambar(f)
                  }}
                />
                {galatGambar && (
                  <p className="galat-teks" role="alert" style={{ marginTop: 0 }}>
                    {galatGambar}
                  </p>
                )}
              </div>

              {q.tipe === 'isian' ? (
                <div className="tumpuk" style={{ gap: 10 }}>
                  <span className="label" style={{ marginBottom: 0 }}>
                    Kunci isian
                  </span>
                  {!punyaKunci(q) && (
                    <div className="pesan pesan-awas">
                      <Ikon n="awas" />
                      {hitungKosong(q.pertanyaan) === 0
                        ? 'Tambahkan ___ di pertanyaan untuk membuat bagian kosong.'
                        : 'Isi jawaban untuk setiap bagian kosong. Soal ini tidak ikut diundi sampai kuncinya lengkap.'}
                    </div>
                  )}
                  {hitungKosong(q.pertanyaan) > 0 && (
                    <IsianKunci
                      key={`${q.id}-${hitungKosong(q.pertanyaan)}`}
                      jumlah={hitungKosong(q.pertanyaan)}
                      kunci={q.kunci as string[][]}
                      onUbah={(kunci) => ubah(q.id, { kunci })}
                    />
                  )}
                </div>
              ) : (
                <div className="tumpuk" style={{ gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                    <span className="label" style={{ marginBottom: 0 }}>
                      Opsi jawaban
                    </span>
                    <span className="kecil redup">{pg ? 'Pilih lingkaran untuk menandai kunci' : 'Centang semua opsi yang benar'}</span>
                  </div>
                  {!punyaKunci(q) && (
                    <div className="pesan pesan-awas">
                      <Ikon n="awas" /> Belum ada kunci. Soal ini tidak ikut diundi sampai kuncinya dipilih.
                    </div>
                  )}
                  {q.opsi.map((o, k) => {
                    const h = huruf(k)
                    const tukar = (j: number) => {
                      const baru = [...q.opsi]
                      ;[baru[k], baru[j]] = [baru[j], baru[k]]
                      ubahOpsi(baru)
                    }
                    return (
                      <div className="baris-opsi" key={o.id}>
                        <div className="urut-opsi">
                          <button
                            type="button"
                            className="btn btn-ikon"
                            aria-label={`Naikkan opsi ${h}`}
                            disabled={k === 0}
                            onClick={() => tukar(k - 1)}
                          >
                            <Ikon n="atas" ukuran={16} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-ikon"
                            aria-label={`Turunkan opsi ${h}`}
                            disabled={k === q.opsi.length - 1}
                            onClick={() => tukar(k + 1)}
                          >
                            <Ikon n="bawah" ukuran={16} />
                          </button>
                        </div>
                        <label className="penanda-kunci">
                          <input
                            type={pg ? 'radio' : 'checkbox'}
                            name={`kunci-${q.id}`}
                            checked={(q.kunci as string[]).includes(o.id)}
                            onChange={() => tandaiKunci(o.id)}
                            aria-label={`Tandai opsi ${h} sebagai kunci`}
                          />
                        </label>
                        <span className="huruf" aria-hidden="true">
                          {h}
                        </span>
                        <input
                          className="input"
                          value={o.teks}
                          aria-label={`Teks opsi ${h}`}
                          onChange={(e) => ubahOpsi(q.opsi.map((x) => (x.id === o.id ? { ...x, teks: e.target.value } : x)))}
                        />
                        {o.gambar && !q.gambar_hilang.includes(o.gambar) && (
                          <img src={urlDasar + o.gambar} alt={`Gambar opsi ${h}`} style={{ height: 44, borderRadius: 6 }} />
                        )}
                        <button
                          type="button"
                          className="btn btn-ikon"
                          aria-label={o.gambar ? `Ganti gambar opsi ${h}` : `Tambah gambar opsi ${h}`}
                          title={o.gambar ? 'Ganti gambar opsi' : 'Tambah gambar opsi'}
                          disabled={mengunggah}
                          onClick={() => {
                            gantiRef.current = undefined
                            opsiRef.current = o.id
                            fileGambar.current?.click()
                          }}
                        >
                          <Ikon n="gambar" />
                        </button>
                        {o.gambar && (
                          <button
                            type="button"
                            className="btn btn-ikon"
                            aria-label={`Hapus gambar opsi ${h}`}
                            title="Hapus gambar opsi"
                            onClick={() => buangGambar(o.gambar!, setGalatOpsi)}
                          >
                            <Ikon n="tutup" />
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-ikon"
                          aria-label={`Hapus opsi ${h}`}
                          disabled={q.opsi.length <= 2}
                          onClick={() => ubahOpsi(q.opsi.filter((x) => x.id !== o.id))}
                        >
                          <Ikon n="sampah" />
                        </button>
                      </div>
                    )
                  })}
                  <button
                    type="button"
                    className="btn btn-hantu"
                    style={{ alignSelf: 'flex-start' }}
                    disabled={q.opsi.length >= 5}
                    onClick={() => {
                      const id = 'abcdefghij'.split('').find((c) => !q.opsi.some((o) => o.id === c))!
                      ubahOpsi([...q.opsi, { id, teks: '' }])
                    }}
                  >
                    <Ikon n="tambah" /> {q.opsi.length >= 5 ? 'Maksimal 5 opsi' : 'Tambah opsi'}
                  </button>
                  {galatOpsi && (
                    <p className="galat-teks" role="alert" style={{ marginTop: 0 }}>
                      {galatOpsi}
                    </p>
                  )}
                  <p className="bantuan" style={{ marginTop: 0 }}>
                    Opsi boleh berupa gambar saja, misalnya tulisan tangan atau gambar wayang: kosongkan teksnya lalu tekan tombol gambar di barisnya.
                    Aksara Jawa yang bisa diketik sebagai Unicode (ꦲꦏ꧀ꦱꦫ) cukup ditulis sebagai teks dan tampil dengan font aksara Jawa.
                  </p>
                  {q.opsi.some((o) => adaRumus(o.teks)) && (
                    <div className="pratinjau">
                      <span className="kecil redup">Pratinjau opsi</span>
                      {q.opsi.map((o, k) => (
                        <div key={o.id} style={{ display: 'flex', gap: 8 }}>
                          <b>{huruf(k)}.</b>
                          <Teks isi={o.teks} />
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="kotak-saklar">
                    <label htmlFor="acak-opsi">
                      <b>Acak urutan opsi</b>
                      <span>Matikan jika opsi berbunyi seperti &quot;A dan B benar&quot;.</span>
                    </label>
                    <input
                      id="acak-opsi"
                      type="checkbox"
                      role="switch"
                      className="saklar"
                      checked={q.acak_opsi}
                      onChange={(e) => ubah(q.id, { acak_opsi: e.target.checked }, 0)}
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="label" htmlFor="pembahasan">
                  Pembahasan
                </label>
                <textarea
                  id="pembahasan"
                  className="input"
                  rows={3}
                  placeholder="Opsional. Biarkan kosong jika tidak ada di file sumber."
                  value={q.pembahasan ?? ''}
                  onChange={(e) => ubah(q.id, { pembahasan: e.target.value })}
                />
                {adaRumus(q.pembahasan) && (
                  <div className="pratinjau" style={{ marginTop: 8 }}>
                    <span className="kecil redup">Pratinjau</span>
                    <Teks isi={q.pembahasan!} />
                  </div>
                )}
              </div>

              <div className="soal-bawah" style={{ borderTop: '1px solid var(--line)', paddingTop: 16 }}>
                <span className={`status-simpan ${st === 'gagal' ? 'gagal' : ''}`} role="status" style={{ justifyContent: 'flex-start' }}>
                  {st === 'gagal' ? (
                    'Belum tersimpan, mencoba lagi'
                  ) : st === 'menyimpan' ? (
                    'Menyimpan…'
                  ) : (
                    <>
                      <Ikon n="centang" ukuran={16} /> Tersimpan
                    </>
                  )}
                </span>
                <button type="button" className="btn btn-sekunder" disabled={posisi <= 0} onClick={() => pilih(tampil[posisi - 1].id)}>
                  Soal sebelumnya
                </button>
                <button
                  type="button"
                  className="btn btn-primer"
                  disabled={posisi === -1 || posisi >= tampil.length - 1}
                  onClick={() => pilih(tampil[posisi + 1].id)}
                >
                  Soal berikutnya
                </button>
              </div>
            </section>
          ) : (
            <div className="kartu kosong">
              <p>Pilih soal di daftar untuk mengubahnya.</p>
            </div>
          )}
        </div>
      )}
    </>
  )
}
