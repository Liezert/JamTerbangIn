import { beforeAll, describe, expect, it } from 'vitest'
import type { PercobaanSelesai } from '../lib/peringkat'
import { bacaSertifikat, kodeSertifikat, tandatanganiSertifikat, type Sertifikat } from '../lib/sertifikat'
import { periksaToken, tandaTangan } from '../lib/token'
import { julukan, rekorBeruntun, susunWrapped, tahunWrapped } from '../lib/wrapped'

beforeAll(() => {
  process.env.SESSION_SECRET ??= 'rahasia-uji-yang-panjangnya-lebih-dari-32-karakter'
})

const pangkat: Sertifikat = { j: 'pangkat', u: 'pipit', p: 'Gold', n: 17, r: 4, dari: 31, t: '2026-12-08T00:00:00.000Z' }

describe('e-sertifikat', () => {
  it('ditandatangani lalu dibaca kembali utuh', async () => {
    const token = await tandatanganiSertifikat(pangkat)
    expect(await bacaSertifikat(token)).toMatchObject(pangkat)
    expect(kodeSertifikat(token)).toMatch(/^[A-Z0-9]{8}$/)
  })

  it('menolak isi yang diubah, token rusak, dan token sesi', async () => {
    const token = await tandatanganiSertifikat(pangkat)
    const [h, , t] = token.split('.')
    const palsu = Buffer.from(JSON.stringify({ ...pangkat, p: 'Mythical', aud: 'sertifikat', iat: 1 })).toString('base64url')
    expect(await bacaSertifikat(`${h}.${palsu}.${t}`)).toBeNull()
    expect(await bacaSertifikat('bukan.token.sah')).toBeNull()
    expect(await bacaSertifikat(await tandaTangan('id-pengguna', 'peserta', true))).toBeNull()
  })

  it('token sertifikat tidak pernah sah sebagai sesi masuk', async () => {
    expect(await periksaToken(await tandatanganiSertifikat(pangkat))).toBeNull()
  })

  it('menolak nilai di luar 0 sampai 100', async () => {
    const token = await tandatanganiSertifikat({ j: 'nilai', u: 'pipit', b: 'ASAS', m: '', v: 101, k: 1, t: 'x' })
    expect(await bacaSertifikat(token)).toBeNull()
  })
})

const tes = (selesai: string, nilai: number, bank = 'b1', benar = 8, salah = 2, kosong = 0): PercobaanSelesai => ({
  id: selesai,
  user_id: 'u1',
  bank_id: bank,
  nomor_percobaan: 1,
  mulai_at: new Date(Date.parse(selesai) - 20 * 60_000).toISOString(),
  selesai_at: selesai,
  nilai,
  benar,
  salah,
  kosong,
})

describe('wrapped', () => {
  it('terbuka 1 Desember sampai 15 Januari (WIB)', () => {
    expect(tahunWrapped(new Date('2026-12-01T00:00:00+07:00'))).toBe(2026)
    expect(tahunWrapped(new Date('2027-01-15T23:00:00+07:00'))).toBe(2026)
    expect(tahunWrapped(new Date('2027-01-16T00:30:00+07:00'))).toBeNull()
    expect(tahunWrapped(new Date('2026-11-30T23:59:00+07:00'))).toBeNull()
    // 30 November 17.30 UTC sudah 1 Desember di WIB.
    expect(tahunWrapped(new Date('2026-11-30T17:30:00Z'))).toBe(2026)
  })

  it('rekor beruntun dan julukan jam', () => {
    expect(rekorBeruntun(['2026-03-01', '2026-03-02', '2026-03-02', '2026-03-03', '2026-03-05', '2026-12-31'])).toBe(3)
    expect(rekorBeruntun([])).toBe(0)
    expect(julukan(20).nama).toBe('Burung Malam')
    expect(julukan(2).nama).toBe('Burung Hantu')
    expect(julukan(7).nama).toBe('Burung Pagi')
  })

  it('merangkum hanya try out yang dihitung di tahun itu, dengan jam WIB', () => {
    const d = susunWrapped({
      tahun: 2026,
      username: 'pipit',
      userId: 'u1',
      percobaan: [
        tes('2026-03-01T13:00:00Z', 60), // 20.00 WIB
        tes('2026-03-02T13:30:00Z', 85), // 20.30 WIB, hari berikutnya
        tes('2026-03-03T02:00:00Z', 70, 'b2'), // 09.00 WIB
        tes('2026-03-04T13:00:00Z', 99, 'b1', 1, 0, 9), // kosong lebih dari separuh: tidak dihitung
        tes('2025-12-31T18:00:00Z', 100), // 1 Januari 2026 01.00 WIB: masuk 2026
        tes('2025-12-31T16:00:00Z', 100), // 31 Desember 2025 WIB: tidak masuk
      ],
      judul: new Map([
        ['b1', 'ASAS KIK XI'],
        ['b2', 'Bahasa Inggris'],
      ]),
      semuaMilik: 16,
      peringkat: { r: 3, dari: 41 },
      endless: 0,
      duel: { main: 0, menang: 0 },
    })!
    expect(d.jumlah).toBe(4)
    expect(d.ujian).toEqual([
      { judul: 'ASAS KIK XI', jumlah: 3 },
      { judul: 'Bahasa Inggris', jumlah: 1 },
    ])
    expect(d.terbaik).toMatchObject({ nilai: 100, judul: 'ASAS KIK XI', naik: 0 })
    expect(d.jamFavorit).toBe(20)
    expect(d.rekor).toBe(3)
    expect(d.dijawab).toBe(40)
    expect(d.akurasi).toBe(80)
    expect(d.pangkat).toBe('Gold')
    expect(d.peringkat).toEqual({ r: 3, dari: 41, persen: 8 })
  })

  it('kosong jika tahun itu belum ada try out yang dihitung', () => {
    const d = susunWrapped({
      tahun: 2026,
      username: 'pipit',
      userId: 'u1',
      percobaan: [tes('2025-06-01T10:00:00Z', 80)],
      judul: new Map(),
      semuaMilik: 1,
      peringkat: null,
      endless: 0,
      duel: { main: 0, menang: 0 },
    })
    expect(d).toBeNull()
  })
})
