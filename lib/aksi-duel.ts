'use server'
import { redirect } from 'next/navigation'
import { db, pasti } from './db'
import { batasSoal, BOT_SETELAH_MS, ELO_AWAL, jawab, JEDA_SORAKAN_MS, susul, type Duel, type KeadaanDuel, type PemainDuel } from './duel'
import { buatDuelBot, duelAktif, duelSatu, muatKeadaan, urutanDuel } from './duel-server'
import { DETIK_BAWAAN } from './endless'
import { normalBerjalan, soalSatu } from './endless-server'
import { POLA_UUID } from './percobaan'
import { aksiUntuk, ambilSesi } from './sesi'
import { jawabanSah, nilaiJawaban } from './soal'

export type StatusDuel = { galat?: string }

const BELUM = 'Mode Duel sedang disiapkan. Coba lagi nanti.'
const DIKUNCI = 'Selesaikan dulu try out Normal yang sedang berjalan di bank ini.'

type BankDuel = { id: string; status: string; detik_per_soal: number | null }

async function bankSiap(bankId: string) {
  if (!POLA_UUID.test(bankId)) return null
  const b = pasti<BankDuel | null>(await db().from('banks').select('id,status,detik_per_soal').eq('id', bankId).maybeSingle())
  return b?.status === 'siap' ? b : null
}

async function eloSaya(userId: string) {
  const u = pasti<{ elo?: number } | null>(await db().from('users').select('*').eq('id', userId).maybeSingle())
  return u?.elo ?? ELO_AWAL
}

/** Cek bersama sebelum mencari lawan atau menantang: tabel ada, tidak sedang duel, bank siap, tidak sedang try out. */
async function bolehMulai(userId: string, bankId: string): Promise<{ galat: string } | { bank: BankDuel }> {
  const aktif = await duelAktif(userId)
  if (aktif === undefined) return { galat: BELUM }
  if (aktif) redirect(`/duel/${aktif}`)
  const bank = await bankSiap(bankId)
  if (!bank) return { galat: 'Pilih bank soal yang sudah siap.' }
  if (await normalBerjalan(userId, bankId)) return { galat: DIKUNCI }
  return { bank }
}

/** Masuk antrean lawan acak di bank ini. Halaman pencarian lalu bertanya ke /api/duel/antrean sampai dapat lawan. */
export async function cariLawan(_: StatusDuel, form: FormData): Promise<StatusDuel> {
  const s = await aksiUntuk('peserta')
  const bankId = String(form.get('bankId') ?? '')
  const cek = await bolehMulai(s.id, bankId)
  if ('galat' in cek) return cek
  const { error } = await db()
    .from('duel_antrean')
    .upsert({
      user_id: s.id,
      bank_id: bankId,
      elo: await eloSaya(s.id),
      masuk_at: new Date().toISOString(),
      terlihat_at: new Date().toISOString(),
      duel_id: null,
    })
  if (error) return { galat: 'Antrean belum bisa dimasuki. Coba lagi.' }
  redirect('/duel?cari=1')
}

export async function batalCari() {
  const s = await aksiUntuk('peserta')
  await db().from('duel_antrean').delete().eq('user_id', s.id).is('duel_id', null)
  redirect('/duel')
}

/** Setelah 30 detik mencari tanpa lawan, pemain boleh melawan bot di bank yang sama. */
export async function lawanBot(): Promise<StatusDuel> {
  const s = await aksiUntuk('peserta')
  const a = pasti<{ bank_id: string; masuk_at: string; duel_id: string | null } | null>(
    await db().from('duel_antrean').select('bank_id,masuk_at,duel_id').eq('user_id', s.id).maybeSingle(),
  )
  if (!a) return { galat: 'Kamu tidak sedang mencari lawan.' }
  if (a.duel_id) redirect(`/duel/${a.duel_id}`)
  if (Date.now() - Date.parse(a.masuk_at) < BOT_SETELAH_MS - 2000) return { galat: 'Tunggu 30 detik dulu, siapa tahu ada lawan.' }
  // Hapus dari antrean dulu supaya tidak dipasangkan dengan orang lain sambil membuat duel bot.
  const { data } = await db().from('duel_antrean').delete().eq('user_id', s.id).is('duel_id', null).select('user_id')
  if (!data?.length) return { galat: 'Lawan baru saja ditemukan. Muat ulang halaman.' }
  const bank = await bankSiap(a.bank_id)
  if (!bank) return { galat: 'Bank soal ini sudah tidak siap.' }
  const id = await buatDuelBot(s, bank.id, bank.detik_per_soal ?? DETIK_BAWAAN, await eloSaya(s.id))
  if (!id) return { galat: 'Bank soal ini belum punya soal berkunci.' }
  redirect(`/duel/${id}`)
}

/** Buat tantangan untuk teman. Tautannya dibagikan; siapa pun yang membukanya lebih dulu bisa menerima. */
export async function ajakTeman(_: StatusDuel, form: FormData): Promise<StatusDuel> {
  const s = await aksiUntuk('peserta')
  const bankId = String(form.get('bankId') ?? '')
  const cek = await bolehMulai(s.id, bankId)
  if ('galat' in cek) return cek
  const urutan = await urutanDuel(bankId)
  if (!urutan.length) return { galat: 'Bank soal ini belum punya soal berkunci.' }
  const { data, error } = await db()
    .from('duel')
    .insert({ bank_id: bankId, jenis: 'teman', detik_per_soal: cek.bank.detik_per_soal ?? DETIK_BAWAAN, urutan, pembuat: s.id })
    .select('id')
    .single<{ id: string }>()
  if (error || !data) return { galat: 'Tantangan belum bisa dibuat. Coba lagi.' }
  pasti(
    await db()
      .from('duel_pemain')
      .insert({ duel_id: data.id, user_id: s.id, urut: 0, elo_awal: await eloSaya(s.id) }),
  )
  await db().from('duel_antrean').delete().eq('user_id', s.id)
  redirect(`/duel/${data.id}`)
}

export async function terimaDuel(id: string): Promise<StatusDuel> {
  const s = await aksiUntuk('peserta')
  if (!POLA_UUID.test(id)) return { galat: 'Tantangan tidak ditemukan.' }
  const aktif = await duelAktif(s.id)
  if (aktif && aktif !== id) return { galat: 'Selesaikan dulu duelmu yang sedang berjalan.' }
  const d = await duelSatu(id)
  if (!d) return { galat: 'Tantangan tidak ditemukan.' }
  if (await normalBerjalan(s.id, d.bank_id)) return { galat: DIKUNCI }
  const ok = pasti<boolean>(await db().rpc('duel_terima', { p_duel: id, p_user: s.id }))
  if (!ok) return { galat: 'Tantangan ini sudah diterima orang lain, dibatalkan, atau kedaluwarsa.' }
  await db().from('duel_antrean').delete().eq('user_id', s.id)
  return {}
}

export async function batalkanTantangan(id: string) {
  const s = await aksiUntuk('peserta')
  if (POLA_UUID.test(id)) await db().from('duel').update({ status: 'batal' }).eq('id', id).eq('pembuat', s.id).eq('status', 'menunggu')
  redirect('/duel')
}

async function pemainSaya(id: string, userId: string) {
  if (!POLA_UUID.test(id)) return null
  const [d, p] = await Promise.all([
    duelSatu(id),
    db()
      .from('duel_pemain')
      .select('*')
      .eq('duel_id', id)
      .eq('user_id', userId)
      .maybeSingle<PemainDuel>()
      .then((r) => pasti<PemainDuel | null>(r)),
  ])
  return d && p ? { d, p } : null
}

export type HasilJawab = { hasil?: 'benar' | 'salah' | 'habis'; poin?: number; keadaan?: KeadaanDuel; galat?: string }

/**
 * Jawab soal duel yang sedang terbuka. Soal berikutnya langsung terbuka dan ikut dikirim.
 * Jawaban kosong (Lewati) dihitung salah tanpa poin. Kunci tidak dikirim selama duel berjalan.
 */
export async function jawabDuel(id: string, nomor: number, jawaban: unknown): Promise<HasilJawab> {
  const s = await aksiUntuk('peserta')
  const m = await pemainSaya(id, s.id)
  if (!m) return { galat: 'Duel tidak ditemukan.' }
  const { d, p } = m
  const kini = Date.now()
  const segar = async () => ({ keadaan: (await muatKeadaan(id, s, { soal: nomor })) ?? undefined })
  if (d.status !== 'berjalan' || p.menyerah || p.posisi !== nomor || !p.soal_mulai_at || kini < Date.parse(d.mulai_at!)) return segar()
  if (susul(p, d.urutan, d.detik_per_soal, kini)) return { hasil: 'habis', ...(await segar()) }
  if (await normalBerjalan(s.id, d.bank_id)) return { galat: DIKUNCI }
  const q = await soalSatu(d.urutan[p.posisi])
  if (q && !jawabanSah(q, jawaban)) return { galat: 'Bentuk jawaban tidak sesuai soal.' }
  // Soal yang dihapus atau diubah admin di tengah duel dihitung salah untuk siapa pun, supaya adil.
  const benar = !!q?.punya_kunci && nilaiJawaban(q, jawaban as Parameters<typeof nilaiJawaban>[1]) === 'benar'
  // Jawaban kosong yang terkirim otomatis saat waktu habis dicatat habis, bukan salah.
  const h = benar ? 'benar' : jawaban == null && kini >= batasSoal(p.soal_mulai_at, d.detik_per_soal) ? 'habis' : 'salah'
  const baru = jawab(p, d.urutan, h, d.detik_per_soal, kini)
  const { data } = await db().from('duel_pemain').update(baru).eq('duel_id', id).eq('user_id', s.id).eq('posisi', p.posisi).select('posisi')
  if (!data?.length) return segar()
  return { hasil: h, poin: baru.poin - p.poin, keadaan: (await muatKeadaan(id, s, { soal: nomor })) ?? undefined }
}

/** Menyerah: duel langsung berakhir dan lawan menang. */
export async function menyerahDuel(id: string) {
  const s = await aksiUntuk('peserta')
  const m = await pemainSaya(id, s.id)
  if (m && m.d.status === 'berjalan')
    await db().from('duel_pemain').update({ menyerah: true, soal_mulai_at: null }).eq('duel_id', id).eq('user_id', s.id).eq('menyerah', false)
  if (m) await muatKeadaan(id, s)
  redirect(`/duel/${id}`)
}

/** Sorakan penonton untuk salah satu pemain. Satu sorakan per penonton setiap 2,5 detik. */
export async function soraki(id: string, suaraId: string, untuk: number): Promise<{ id?: number; galat?: string }> {
  const s = await ambilSesi()
  if (!s) return { galat: 'Masuk dulu untuk menyoraki.' }
  if (!POLA_UUID.test(id) || !POLA_UUID.test(suaraId) || (untuk !== 0 && untuk !== 1)) return { galat: 'Sorakan tidak dikenal.' }
  const d = pasti<Pick<Duel, 'status'> | null>(await db().from('duel').select('status').eq('id', id).maybeSingle())
  if (d?.status !== 'berjalan') return { galat: 'Duel ini sudah selesai.' }
  const main = pasti<{ user_id: string }[]>(await db().from('duel_pemain').select('user_id').eq('duel_id', id).eq('user_id', s.id))
  if (main.length) return { galat: 'Pemain tidak bisa menyoraki duelnya sendiri.' }
  const lalu = pasti<{ dibuat_at: string }[]>(
    await db().from('sorakan').select('dibuat_at').eq('duel_id', id).eq('user_id', s.id).order('id', { ascending: false }).limit(1),
  )
  if (lalu[0] && Date.now() - Date.parse(lalu[0].dibuat_at) < JEDA_SORAKAN_MS) return { galat: 'Sabar sebentar sebelum menyoraki lagi.' }
  const { data, error } = await db()
    .from('sorakan')
    .insert({ duel_id: id, user_id: s.id, suara_id: suaraId, untuk })
    .select('id')
    .single<{ id: number }>()
  return error || !data ? { galat: 'Sorakan belum terkirim. Coba lagi.' } : { id: data.id }
}
