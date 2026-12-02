import 'server-only'
import { db, pasti, semua, urlGambar } from './db'
import {
  batasSoal,
  HITUNG_MUNDUR_MS,
  keadaanBot,
  pemenang,
  PENONTON_AKTIF_MS,
  rencanaBot,
  rngDari,
  SOAL_DUEL,
  susul,
  ubahElo,
  UNDANGAN_MS,
  type BahanBot,
  type Bot,
  type Duel,
  type Jejak,
  type KeadaanDuel,
  type PemainDuel,
  type SisiDuel,
  type Sorakan,
} from './duel'
import { idBerkunci } from './endless-server'
import { petaFoto } from './foto'
import { KOLOM_SOAL } from './percobaan'
import type { Sesi } from './peran'
import { soalPublik, type Soal } from './soal'
import { acak } from './undian'

/** Tabel atau fungsi duel belum ada (migrasi 20261203000000 belum dijalankan). */
export const belumDimigrasi = (e: { code?: string } | null) => ['PGRST205', '42P01', 'PGRST202', '42883', '42703'].includes(e?.code ?? '')

export const NAMA_BOT = ['Bot Pipit', 'Bot Elang', 'Bot Camar', 'Bot Merpati', 'Bot Walet']

export async function duelSatu(id: string) {
  return pasti(await db().from('duel').select('*').eq('id', id).maybeSingle<Duel>())
}

const pemainDari = async (id: string) => pasti<PemainDuel[]>(await db().from('duel_pemain').select('*').eq('duel_id', id).order('urut'))

/** Duel milik peserta yang masih menunggu lawan atau berjalan. Undefined jika tabelnya belum ada. */
export async function duelAktif(userId: string): Promise<string | null | undefined> {
  const r = await db()
    .from('duel_pemain')
    .select('duel_id,duel!inner(status)')
    .eq('user_id', userId)
    .in('duel.status', ['menunggu', 'berjalan'])
    .limit(1)
  if (belumDimigrasi(r.error)) return undefined
  return pasti<{ duel_id: string }[]>(r)[0]?.duel_id ?? null
}

/** Soal duel untuk pemain. Urutan opsi tetap per pemain per soal, supaya tidak berubah saat keadaan diambil ulang. */
export function soalDuel(q: Soal, duelId: string, userId: string) {
  const ids = q.opsi.map((o) => o.id)
  return soalPublik(q, q.acak_opsi ? acak(ids, rngDari(`${duelId}:${userId}:${q.id}`)) : ids, urlGambar)
}

/**
 * Bahan rencana bot: tingkat benar peserta di try out untuk tiap soal dan lama peserta menjawab di duel sebelumnya.
 * ponytail: lama menjawab diambil dari 500 pemain duel terakhir; pindahkan ke tabel per soal jika duel sudah ribuan.
 */
export async function bahanBot(urutan: string[]): Promise<BahanBot[]> {
  const [soal, jawaban, lalu] = await Promise.all([
    pasti<Pick<Soal, 'id' | 'tipe' | 'konteks' | 'pertanyaan' | 'opsi'>[]>(
      await db().from('questions').select('id,tipe,konteks,pertanyaan,opsi').in('id', urutan),
    ),
    semua<{ question_id: string; hasil: string }>((a, b) =>
      db().from('answers').select('question_id,hasil').in('question_id', urutan).not('hasil', 'is', null).order('attempt_id').range(a, b),
    ),
    pasti<{ jejak: Jejak[] }[]>(await db().from('duel_pemain').select('jejak').order('duel_id', { ascending: false }).limit(500)),
  ])
  const peta = new Map(soal.map((q) => [q.id, q]))
  return urutan.map((id) => {
    const q = peta.get(id)
    const milik = jawaban.filter((j) => j.question_id === id)
    const ms = lalu.flatMap((p) => p.jejak.filter((j) => j.q === id && j.h !== 'habis').map((j) => j.ms))
    const panjang = q ? (q.konteks?.length ?? 0) + q.pertanyaan.length + q.opsi.reduce((t, o) => t + o.teks.length, 0) : 200
    return { benar: milik.filter((j) => j.hasil === 'benar').length, total: milik.length, ms, panjang, tipe: q?.tipe ?? 'pilihan_ganda' }
  })
}

/** Soal acak untuk duel baru (paling banyak 10 soal berkunci di bank). */
export const urutanDuel = async (bankId: string) => acak(await idBerkunci(bankId)).slice(0, SOAL_DUEL)

/** Buat duel melawan bot dengan poin yang sama dengan pemain (peluang menang sekitar separuh). */
export async function buatDuelBot(s: Sesi, bankId: string, detik: number, elo: number) {
  const urutan = await urutanDuel(bankId)
  if (!urutan.length) return null
  const bot: Bot = { nama: NAMA_BOT[Math.floor(Math.random() * NAMA_BOT.length)], elo, rencana: rencanaBot(await bahanBot(urutan), elo, detik) }
  // Waktu mulai diisi saat pemain membuka layar duel (lihat muatKeadaan).
  const d = pasti<{ id: string }>(
    await db()
      .from('duel')
      .insert({ bank_id: bankId, jenis: 'bot', status: 'berjalan', detik_per_soal: detik, urutan, pembuat: s.id, bot })
      .select('id')
      .single(),
  )
  pasti(await db().from('duel_pemain').insert({ duel_id: d.id, user_id: s.id, urut: 0, elo_awal: elo }))
  return d.id
}

/** Bagian bot di duel pada waktu ini, dalam bentuk yang sama dengan pemain. */
const pemainBot = (d: Duel, kini: number) => (d.bot && d.mulai_at ? keadaanBot(d.bot, d.urutan, d.mulai_at, d.detik_per_soal, kini) : null)

const selesaiMain = (p: { posisi: number; menyerah?: boolean }, n: number) => p.posisi >= n || !!p.menyerah

/**
 * Catat soal yang waktunya habis untuk pemain yang diam, lalu tutup duel jika semua sudah selesai atau ada yang menyerah.
 * Poin duel dihitung sekali (fungsi SQL duel_selesai menolak penutupan kedua).
 */
async function rapikan(d: Duel, pemain: PemainDuel[], kini: number): Promise<{ d: Duel; pemain: PemainDuel[] }> {
  if (d.status !== 'berjalan') return { d, pemain }
  let ubah = false
  for (const p of pemain) {
    const s = susul(p, d.urutan, d.detik_per_soal, kini)
    if (!s) continue
    await db().from('duel_pemain').update(s).eq('duel_id', d.id).eq('user_id', p.user_id).eq('posisi', p.posisi)
    ubah = true
  }
  if (ubah) pemain = await pemainDari(d.id)
  const bot = pemainBot(d, kini)
  const sisi = [
    ...pemain.map((p) => ({ poin: p.poin, menyerah: p.menyerah, posisi: p.posisi })),
    ...(bot ? [{ poin: bot.poin, menyerah: false, posisi: bot.posisi }] : []),
  ]
  const n = d.urutan.length
  if (sisi.length < 2 || !(sisi.some((x) => x.menyerah) || sisi.every((x) => selesaiMain(x, n)))) return { d, pemain }

  const menang = pemenang(sisi[0], sisi[1])
  const akun = pasti<{ id: string; duel_jumlah: number }[]>(
    await db()
      .from('users')
      .select('id,duel_jumlah')
      .in(
        'id',
        pemain.map((p) => p.user_id),
      ),
  )
  const jumlah = new Map(akun.map((u) => [u.id, u.duel_jumlah]))
  const daftarUbah = pemain.map((p) => {
    const lawan = d.bot ? d.bot.elo : pemain.find((x) => x.user_id !== p.user_id)!.elo_awal
    const skor = menang === null ? 0.5 : menang === p.urut ? 1 : 0
    return { user_id: p.user_id, ubah: ubahElo({ elo: p.elo_awal, jumlah: jumlah.get(p.user_id) ?? 0 }, lawan, skor, d.bot ? 0.5 : 1) }
  })
  pasti(await db().rpc('duel_selesai', { p_duel: d.id, p_pemenang: menang, p_ubah: daftarUbah }))
  return { d: (await duelSatu(d.id)) ?? d, pemain: await pemainDari(d.id) }
}

/** Keadaan duel untuk pemain atau penonton. Penonton yang bertanya dicatat supaya jumlah penonton terlihat. */
export async function muatKeadaan(id: string, s: Sesi, opsi: { soal?: number; sejak?: number } = {}): Promise<KeadaanDuel | null> {
  const awal = await duelSatu(id)
  if (!awal) return null
  const kini = Date.now()
  let d = awal
  let pemain = await pemainDari(id)
  // Duel bot baru menghitung mundur saat pemainnya membuka layar duel, supaya waktu memuat halaman tidak memakan soal pertama.
  if (d.jenis === 'bot' && d.status === 'berjalan' && !d.mulai_at && pemain.some((p) => p.user_id === s.id)) {
    const mulai = new Date(kini + HITUNG_MUNDUR_MS).toISOString()
    const r = await db().from('duel').update({ mulai_at: mulai }).eq('id', id).is('mulai_at', null).select('id')
    if (r.data?.length) await db().from('duel_pemain').update({ soal_mulai_at: mulai }).eq('duel_id', id).eq('user_id', s.id)
    d = (await duelSatu(id)) ?? d
    pemain = await pemainDari(id)
  }
  if (d.status === 'menunggu' && kini - Date.parse(d.dibuat_at) > UNDANGAN_MS) {
    await db().from('duel').update({ status: 'batal' }).eq('id', id).eq('status', 'menunggu')
    d = { ...d, status: 'batal' }
  }
  ;({ d, pemain } = await rapikan(d, pemain, kini))

  const milikku = pemain.find((p) => p.user_id === s.id)
  const saya = milikku ? (milikku.urut as 0 | 1) : null
  if (saya === null && d.status === 'berjalan')
    await db()
      .from('duel_penonton')
      .upsert({ duel_id: id, user_id: s.id, terlihat_at: new Date(kini).toISOString() }, { onConflict: 'duel_id,user_id' })

  const sejak = opsi.sejak ?? -1
  const [akun, foto, penonton, sorak] = await Promise.all([
    pasti<{ id: string; username: string }[]>(
      await db()
        .from('users')
        .select('id,username')
        .in(
          'id',
          pemain.map((p) => p.user_id),
        ),
    ),
    petaFoto(),
    db()
      .from('duel_penonton')
      .select('user_id', { count: 'exact', head: true })
      .eq('duel_id', id)
      .gt('terlihat_at', new Date(kini - PENONTON_AKTIF_MS).toISOString()),
    db()
      .from('sorakan')
      .select('id,suara_id,untuk,user_id')
      .eq('duel_id', id)
      .gt('id', Math.max(0, sejak))
      .order('id', { ascending: sejak < 0 ? false : true })
      .limit(sejak < 0 ? 1 : 12),
  ])
  const nama = new Map(akun.map((u) => [u.id, u.username]))
  const barisSorak = pasti<{ id: number; suara_id: string; untuk: number; user_id: string }[]>(sorak)
  const pengirim = barisSorak.length
    ? new Map(
        pasti<{ id: string; username: string }[]>(
          await db()
            .from('users')
            .select('id,username')
            .in('id', [...new Set(barisSorak.map((x) => x.user_id))]),
        ).map((u) => [u.id, u.username]),
      )
    : new Map<string, string>()
  const sorakan: Sorakan[] =
    sejak < 0 ? [] : barisSorak.map((x) => ({ id: x.id, suara: x.suara_id, untuk: x.untuk, dari: pengirim.get(x.user_id) ?? 'Penonton' }))

  const n = d.urutan.length
  const sisi: [SisiDuel | null, SisiDuel | null] = [null, null]
  for (const p of pemain)
    sisi[p.urut] = {
      nama: nama.get(p.user_id) ?? 'Akun terhapus',
      foto: foto.get(p.user_id) ?? null,
      elo: p.elo_awal,
      bot: false,
      posisi: p.posisi,
      poin: p.poin,
      benar: p.benar,
      jejak: p.jejak.map((j) => j.h),
      batas: p.soal_mulai_at && d.status === 'berjalan' ? batasSoal(p.soal_mulai_at, d.detik_per_soal) : null,
      selesai: selesaiMain(p, n),
      menyerah: p.menyerah,
      eloUbah: p.elo_ubah,
    }
  const bot = pemainBot(d, d.selesai_at ? Date.parse(d.selesai_at) : kini)
  if (d.bot && bot)
    sisi[1] = {
      nama: d.bot.nama,
      foto: null,
      elo: d.bot.elo,
      bot: true,
      posisi: bot.posisi,
      poin: bot.poin,
      benar: bot.benar,
      jejak: bot.jejak.map((j) => j.h),
      batas: bot.soal_mulai_at && d.status === 'berjalan' ? batasSoal(bot.soal_mulai_at, d.detik_per_soal) : null,
      selesai: bot.posisi >= n,
      menyerah: false,
      eloUbah: null,
    }

  const keadaan: KeadaanDuel = {
    id,
    status: d.status,
    jenis: d.jenis,
    n,
    detik: d.detik_per_soal,
    mulai: d.mulai_at ? Date.parse(d.mulai_at) : null,
    kini,
    sisi,
    saya,
    pemenang: d.status === 'selesai' ? ((d.pemenang_urut ?? null) as 0 | 1 | null) : null,
    penonton: penonton.count ?? 0,
    sorakan,
    kursor: barisSorak.length ? Math.max(sejak, ...barisSorak.map((x) => x.id)) : Math.max(0, sejak),
  }
  // Soal hanya dikirim ke pemainnya sendiri, setelah hitung mundur, dan hanya jika browser belum memegang soal itu.
  if (milikku && opsi.soal !== undefined && opsi.soal !== milikku.posisi && d.status === 'berjalan' && milikku.posisi < n && kini >= keadaan.mulai!) {
    const q = pasti<Soal | null>(await db().from('questions').select(KOLOM_SOAL).eq('id', d.urutan[milikku.posisi]).maybeSingle())
    keadaan.soal = q ? soalDuel(q, id, s.id) : null
  }
  return keadaan
}

/** Efek suara soundboard. Kosong jika tabelnya belum ada. */
export async function daftarSuara() {
  const r = await db().from('suara').select('id,nama,path').order('dibuat_at')
  if (r.error) return []
  return pasti<{ id: string; nama: string; path: string }[]>(r).map((x) => ({ id: x.id, nama: x.nama, url: urlGambar(x.path) }))
}

export type DuelLangsung = {
  id: string
  bank: string
  jenis: Duel['jenis']
  n: number
  penonton: number
  sisi: { nama: string; foto: string | null; poin: number; posisi: number; bot: boolean }[]
}

/**
 * Duel yang sedang berjalan, untuk kartu di Beranda dan halaman Duel. Duel yang sudah melewati waktu maksimalnya
 * (ditinggal kedua pemain) tidak ditampilkan. Poin adalah keadaan saat halaman dibuka.
 */
export async function duelLangsung(batas = 6): Promise<DuelLangsung[]> {
  const r = await db().from('duel').select('*').eq('status', 'berjalan').order('mulai_at', { ascending: false }).limit(20)
  if (r.error) return []
  const kini = Date.now()
  const duel = pasti<Duel[]>(r)
    .filter((d) => d.mulai_at && Date.parse(d.mulai_at) + d.urutan.length * d.detik_per_soal * 1000 + 15_000 > kini)
    .slice(0, batas)
  if (!duel.length) return []
  const ids = duel.map((d) => d.id)
  const [pemain, bank, penonton, foto] = await Promise.all([
    pasti<PemainDuel[]>(await db().from('duel_pemain').select('*').in('duel_id', ids)),
    pasti<{ id: string; judul: string }[]>(
      await db()
        .from('banks')
        .select('id,judul')
        .in('id', [...new Set(duel.map((d) => d.bank_id))]),
    ),
    pasti<{ duel_id: string }[]>(
      await db()
        .from('duel_penonton')
        .select('duel_id')
        .in('duel_id', ids)
        .gt('terlihat_at', new Date(kini - PENONTON_AKTIF_MS).toISOString()),
    ),
    petaFoto(),
  ])
  const akun = pasti<{ id: string; username: string }[]>(
    await db()
      .from('users')
      .select('id,username')
      .in('id', [...new Set(pemain.map((p) => p.user_id))]),
  )
  const nama = new Map(akun.map((u) => [u.id, u.username]))
  const judul = new Map(bank.map((b) => [b.id, b.judul]))
  return duel
    .map((d) => {
      const sisi = pemain
        .filter((p) => p.duel_id === d.id)
        .sort((a, b) => a.urut - b.urut)
        .map((p) => ({ nama: nama.get(p.user_id) ?? 'Akun terhapus', foto: foto.get(p.user_id) ?? null, poin: p.poin, posisi: p.posisi, bot: false }))
      const bot = pemainBot(d, kini)
      if (d.bot && bot) sisi.push({ nama: d.bot.nama, foto: null, poin: bot.poin, posisi: bot.posisi, bot: true })
      return {
        id: d.id,
        bank: judul.get(d.bank_id) ?? '',
        jenis: d.jenis,
        n: d.urutan.length,
        penonton: penonton.filter((x) => x.duel_id === d.id).length,
        sisi,
      }
    })
    .filter((d) => d.sisi.length === 2)
}
