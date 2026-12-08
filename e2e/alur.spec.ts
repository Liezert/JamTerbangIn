import { expect, test, type Page, type Route } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import bcrypt from 'bcryptjs'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { deflateSync } from 'node:zlib'
import { tahunWrapped } from '../lib/wrapped'
import { contohBank } from '../tests/contoh'

// Butuh .env.local yang sama dengan aplikasi. Data uji dihapus lagi di akhir.
const admin = { u: process.env.ADMIN_USERNAME ?? '', p: process.env.ADMIN_PASSWORD ?? '' }
const tanda = Date.now().toString(36)
const judul = `Uji E2E ${tanda}`
const peserta = { u: `e2e.${tanda}`, p: 'sandi-uji-e2e-123' }
// Akun lama dari sebelum whitelist: belum punya nama asli dan belum disetujui.
const lama = { u: `e2e.lama.${tanda}`, p: 'sandi-uji-e2e-456' }
// Akun untuk tes penguncian login, terpisah supaya peserta utama tidak ikut terkunci 15 menit.
const kunci = { u: `e2e.kunci.${tanda}`, p: 'sandi-uji-e2e-789' }
const segera = `Segera E2E ${tanda}`
const mulaiTes = new Date().toISOString()

test.describe.configure({ mode: 'serial' })

test.afterAll(async () => {
  const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
  const { data } = await db.from('banks').select('id').eq('judul', judul)
  for (const b of data ?? []) {
    const { data: berkas } = await db.storage.from('gambar').list(b.id)
    if (berkas?.length) await db.storage.from('gambar').remove(berkas.map((f) => `${b.id}/${f.name}`))
    await db.from('banks').delete().eq('id', b.id)
  }
  // Mata pelajaran segera hadir buatan tes, beserta berkas kirimannya.
  const { data: rencana } = await db.from('rencana').select('id').eq('judul', segera)
  for (const r of rencana ?? []) {
    const { data: berkas } = await db.storage.from('kiriman').list(r.id)
    if (berkas?.length) await db.storage.from('kiriman').remove(berkas.map((f) => `${r.id}/${f.name}`))
    await db.from('rencana').delete().eq('id', r.id)
  }
  const { data: akun } = await db.from('users').select('id').eq('username', peserta.u).maybeSingle()
  if (akun) {
    const { data: foto } = await db.storage.from('gambar').list(`foto/${akun.id}`)
    if (foto?.length) await db.storage.from('gambar').remove(foto.map((f) => `foto/${akun.id}/${f.name}`))
  }
  await db.from('users').delete().in('username', [peserta.u, lama.u, kunci.u])
  await db.from('login_gagal').delete().like('kunci', `%:${kunci.u}`)
  // Setiap konteks browser uji mendapat penanda perangkat baru; catatan perangkat admin dari tes ini ikut dihapus.
  const { data: adm } = await db.from('users').select('id').eq('username', admin.u).maybeSingle()
  if (adm) await db.from('perangkat').delete().eq('user_id', adm.id).ilike('agen', '%HeadlessChrome%').gte('terlihat_at', mulaiTes)
})

// PNG 40x40 berwarna untuk foto profil, dibuat di sini supaya tidak perlu berkas contoh.
function buatPng(w: number, h: number, rgb: number[]) {
  const crc = (buf: Buffer) => {
    let c = ~0
    for (const x of buf) {
      c ^= x
      for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1))
    }
    return ~c >>> 0
  }
  const potong = (t: string, d: Buffer) => {
    const td = Buffer.concat([Buffer.from(t), d])
    const l = Buffer.alloc(4)
    l.writeUInt32BE(d.length)
    const c = Buffer.alloc(4)
    c.writeUInt32BE(crc(td))
    return Buffer.concat([l, td, c])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8
  ihdr[9] = 2
  const baris = Buffer.concat([Buffer.from([0]), Buffer.from(Array(w).fill(rgb).flat())])
  const isi = deflateSync(Buffer.concat(Array(h).fill(baris)))
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), potong('IHDR', ihdr), potong('IDAT', isi), potong('IEND', Buffer.alloc(0))])
}
const PNG = buatPng(40, 40, [47, 91, 234])

async function masuk(page: Page, u: string, p: string) {
  await page.goto('/')
  await page.getByLabel('Nama pengguna').fill(u)
  await page.getByLabel('Kata sandi', { exact: true }).fill(p)
  await page.getByRole('button', { name: 'Masuk' }).click()
}

test('admin mengimpor contoh, melengkapi kunci, lalu menandai Siap', async ({ page }) => {
  await masuk(page, admin.u, 'kata-sandi-salah')
  await expect(page.locator('.pesan-galat')).toHaveText('Nama pengguna atau kata sandi salah.')

  await masuk(page, admin.u, admin.p)
  await expect(page).toHaveURL(/\/admin$/)

  const data = contohBank()
  data.judul = judul
  const file = join(mkdtempSync(join(tmpdir(), 'jt-')), 'contoh-bank.json')
  writeFileSync(file, JSON.stringify(data))

  // File rusak ditolak seluruhnya dengan daftar kesalahan per soal.
  const rusak = join(mkdtempSync(join(tmpdir(), 'jt-')), 'rusak.json')
  writeFileSync(rusak, JSON.stringify({ ...data, soal: [{ ...data.soal[0], kunci: ['e', 'z'] }] }))
  await page.locator('input[type=file]').setInputFiles(rusak)
  await expect(page.locator('.pesan-galat')).toContainText('q001: kunci "z" tidak cocok dengan opsi mana pun')

  await page.locator('input[type=file]').setInputFiles(file)
  await expect(page).toHaveURL(/\/admin\/bank\/[0-9a-f-]{36}$/, { timeout: 60_000 })
  await expect(page.getByRole('heading', { level: 1 })).toContainText(judul)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Draf, 1 tanpa kunci')
  await expect(page.getByRole('button', { name: 'Tandai siap' })).toBeDisabled()

  await page.getByRole('button', { name: 'Tanpa kunci 1' }).click()
  await page.locator('.item-soal').first().click()
  await page.getByLabel('Tandai opsi A sebagai kunci').check()
  await expect(page.getByRole('button', { name: 'Tandai siap' })).toBeEnabled()

  // Hapus satu soal (q003, isian): bank tinggal 5 soal, nomor tetap urut, dan tetap terhapus setelah dimuat ulang.
  await page.getByRole('button', { name: 'Semua 6' }).click()
  await page.locator('.item-soal', { hasText: 'Satu byte terdiri dari' }).click()
  await page.getByRole('button', { name: 'Hapus soal' }).click()
  const hapus = page.getByRole('dialog')
  await expect(hapus).toContainText('Hapus soal 03 (q003)?')
  await hapus.getByRole('button', { name: 'Hapus soal' }).click()
  await expect(page.locator('.item-soal')).toHaveCount(5)
  await expect(page.getByRole('heading', { level: 2, name: /^Soal 03/ })).toBeVisible()
  await page.reload()
  await expect(page.locator('.item-soal')).toHaveCount(5)
  await expect(page.locator('.item-soal', { hasText: 'Satu byte terdiri dari' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Tandai siap' })).toBeEnabled()
  await page.getByRole('button', { name: 'Tandai siap' }).click()
  await expect(page.getByRole('button', { name: 'Kembalikan ke draf' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Siap')

  // Waktu per soal mode Endless diatur per bank; tes Endless di bawah memakai 10 detik.
  await page.getByRole('button', { name: 'Pengaturan' }).click()
  await page.getByLabel('Waktu per soal di mode Endless (detik)').fill('10')
  await page.getByRole('button', { name: 'Simpan pengaturan' }).click()
  await expect(page.getByText('Pengaturan tersimpan.')).toBeVisible()

  // Ekspor punya dua pilihan; versi PDF adalah halaman cetak berisi soal, opsi, dan kunci.
  await page.getByText('Ekspor', { exact: true }).click()
  await expect(page.getByRole('link', { name: /Data mentah/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /PDF untuk dibaca atau dicetak/ })).toBeVisible()
  const bankId = page.url().split('/').pop()
  await page.goto(`/cetak/${bankId}`)
  await expect(page.getByRole('heading', { level: 1, name: judul })).toBeVisible()
  await expect(page.locator('.soal-cetak')).toHaveCount(5)
  await expect(page.locator('.tanda-kunci').first()).toBeVisible()
  await expect(page.getByText('Gambar belum diunggah: gambar/q005.png')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Simpan sebagai PDF' })).toBeVisible()
  await page.goBack()

  await page.getByRole('button', { name: 'Keluar' }).first().click()
  await expect(page).toHaveURL(/\/$/)
})

test('akun lama tanpa nama asli diminta mengirim nama asli saat masuk', async ({ page }) => {
  const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
  const { error } = await db.from('users').insert({ username: lama.u, password_hash: await bcrypt.hash(lama.p, 10), role: 'peserta' })
  expect(error).toBeNull()
  await masuk(page, lama.u, lama.p)
  await expect(page.getByRole('heading', { name: 'Satu langkah lagi' })).toBeVisible()
  await page.getByLabel('Nama asli').fill('bot123')
  await page.getByRole('button', { name: 'Kirim ke admin' }).click()
  await expect(page.locator('.pesan-galat')).toContainText('Tulis nama aslimu')
  await page.getByLabel('Nama asli').fill('Akun Lama Uji')
  await page.getByRole('button', { name: 'Kirim ke admin' }).click()
  await expect(page.getByRole('heading', { name: 'Menunggu persetujuan' })).toBeVisible()
  const { data } = await db.from('users').select('nama_asli,disetujui_at').eq('username', lama.u).single()
  expect(data).toEqual({ nama_asli: 'Akun Lama Uji', disetujui_at: null })
  // Masuk lagi sebelum disetujui langsung menampilkan status menunggu.
  await page.getByRole('button', { name: 'Kembali ke Masuk' }).click()
  await masuk(page, lama.u, lama.p)
  await expect(page.getByRole('heading', { name: 'Menunggu persetujuan' })).toBeVisible()
})

test('salah sandi berulang dari perangkat lain tidak mengunci pemilik akun di perangkatnya sendiri', async ({ page, browser }) => {
  const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
  const { error } = await db.from('users').insert({
    username: kunci.u,
    password_hash: await bcrypt.hash(kunci.p, 10),
    role: 'peserta',
    nama_asli: 'Uji Kunci',
    disetujui_at: new Date().toISOString(),
  })
  expect(error).toBeNull()
  // Pemilik pernah masuk dari perangkat ini, lalu sesinya berakhir.
  await masuk(page, kunci.u, kunci.p)
  await expect(page).toHaveURL(/\/beranda$/)
  await page.context().clearCookies({ name: 'jt_sesi' })

  // Orang lain menebak dari perangkat asing sampai terkunci, walau akhirnya memakai sandi yang benar.
  const lain = await browser.newContext()
  const tebak = await lain.newPage()
  for (let i = 0; i < 5; i++) {
    await masuk(tebak, kunci.u, `tebakan-${i}`)
    await expect(tebak.locator('.pesan-galat')).toHaveText('Nama pengguna atau kata sandi salah.')
  }
  await masuk(tebak, kunci.u, kunci.p)
  await expect(tebak.locator('.pesan-galat')).toContainText('Terlalu banyak percobaan masuk')
  await lain.close()

  // Pemilik tetap bisa masuk dari perangkatnya sendiri.
  await masuk(page, kunci.u, kunci.p)
  await expect(page).toHaveURL(/\/beranda$/)
})

test('peserta daftar, masuk, mengerjakan, mengumpulkan, lalu melihat hasil', async ({ page, browser }) => {
  await page.goto('/daftar')
  await page.getByLabel('Nama asli').fill('Peserta Uji')
  await page.getByLabel('Nama pengguna').fill(peserta.u)
  await page.getByLabel('Kata sandi', { exact: true }).fill(peserta.p)
  await page.getByLabel('Ulangi kata sandi').fill(peserta.p)
  await page.getByRole('button', { name: 'Buat akun' }).click()
  await expect(page.getByText('Akun dibuat dan menunggu persetujuan admin.')).toBeVisible()

  // Whitelist: belum bisa masuk sebelum admin menyetujui.
  await masuk(page, peserta.u, peserta.p)
  await expect(page.getByRole('heading', { name: 'Menunggu persetujuan' })).toBeVisible()

  const konteks = await browser.newContext()
  const adm = await konteks.newPage()
  await masuk(adm, admin.u, admin.p)
  await expect(adm).toHaveURL(/\/admin$/)
  await adm.goto('/admin/peserta')
  const antre = adm.locator('#judul-menunggu').locator('..').locator('li', { hasText: peserta.u })
  await expect(antre).toContainText('Peserta Uji')
  await antre.getByRole('button', { name: 'Setujui' }).click()
  await expect(adm.locator('#judul-menunggu').locator('..').locator('li', { hasText: peserta.u })).toHaveCount(0)
  await konteks.close()

  await masuk(page, peserta.u, peserta.p)
  await expect(page).toHaveURL(/\/beranda$/)

  // Peserta tidak bisa membuka halaman admin.
  await page.goto('/admin')
  await expect(page).toHaveURL(/\/beranda$/)

  // Mulai tes lewat halaman pratinjau ujian.
  await page.locator('.ubin-ujian', { hasText: judul }).getByRole('link', { name: 'Mulai tes' }).click()
  await expect(page).toHaveURL(/\/ujian\/[0-9a-f-]{36}$/)
  await expect(page.getByRole('heading', { level: 1, name: judul })).toBeVisible()
  await expect(page.getByRole('radio', { name: /Normal/ })).toBeChecked()
  await page.getByRole('button', { name: 'Mulai tes' }).click()
  await expect(page).toHaveURL(/\/tes\/[0-9a-f-]{36}$/, { timeout: 30_000 })

  // Kunci dan pembahasan tidak ikut terkirim sebelum dikumpulkan.
  const html = await page.content()
  expect(html).not.toContain('"kunci"')
  expect(html).not.toContain('Bilangan prima hanya habis dibagi')
  expect(html).not.toContain('Bandung dan Surabaya.')

  const kartu = page.locator('.kartu-soal')
  const jumlah = Number((await page.locator('.tes-judul.hanya-desktop span').innerText()).match(/(\d+) soal acak/)![1])
  expect(jumlah).toBe(5)
  const judulSoal = kartu.getByRole('heading', { level: 1 })
  const putus = (r: Route) => (r.request().method() === 'POST' ? r.abort() : r.continue())
  for (let i = 0; i < jumlah; i++) {
    await expect(judulSoal).toContainText(`Soal ${i + 1}`)
    const terakhir = i === jumlah - 1
    // Soal terakhir dijawab saat koneksi ke server putus.
    if (terakhir) await page.route('**/tes/**', putus)
    const isian = kartu.locator('input[id^="isian-"]')
    if (await isian.count()) for (const el of await isian.all()) await el.fill('Bandung')
    else await kartu.locator('button.opsi').first().click()
    await expect(kartu.getByRole('status')).toHaveText(terakhir ? /Belum tersimpan/ : /Jawaban tersimpan/)
    if (i === 0) await kartu.getByRole('button', { name: 'Tandai ragu-ragu' }).click()
    if (i < jumlah - 1) await kartu.getByRole('button', { name: 'Berikutnya' }).click()
  }

  // Halaman dimuat ulang (misalnya Wi-Fi putus lalu refresh): jawaban yang belum terkirim dan posisi soal dipulihkan.
  await page.unroute('**/tes/**', putus)
  await page.reload()
  await expect(judulSoal).toContainText(`Soal ${jumlah}`)
  await expect(kartu.getByRole('status')).toHaveText(/Jawaban tersimpan/)
  await expect(page.locator('.kemajuan-teks')).toHaveText(`${jumlah} dari ${jumlah} dijawab`)

  // Mundur ke halaman sebelumnya (pratinjau ujian) lalu maju lagi: jawaban dan posisi soal tetap, tidak mulai dari nol.
  await page.goBack()
  await expect(page).toHaveURL(/\/ujian\/[0-9a-f-]{36}$/)
  await page.goForward()
  await expect(page).toHaveURL(/\/tes\/[0-9a-f-]{36}$/)
  await expect(page.locator('.kemajuan-teks')).toHaveText(`${jumlah} dari ${jumlah} dijawab`)
  await expect(judulSoal).toContainText(`Soal ${jumlah}`)

  await kartu.getByRole('button', { name: 'Kumpulkan' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('Masih ada 0 soal kosong dan 1 soal ragu-ragu.')
  await dialog.getByRole('button', { name: 'Kumpulkan' }).click()
  await expect(page).toHaveURL(/\/hasil\/[0-9a-f-]{36}$/, { timeout: 30_000 })
  await expect(page.locator('.skor-besar')).toContainText('/ 100')
  await expect(page.getByText('Percobaan pertamamu di bank soal ini.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Pembahasan' })).toBeVisible()
  await expect(page.locator('article')).toHaveCount(jumlah)
  await page.getByRole('button', { name: /^Ragu-ragu 1$/ }).click()
  await expect(page.locator('article')).toHaveCount(1)

  // Laporkan soal yang dianggap keliru dari halaman review, dengan saran jawaban yang berbeda dari kunci.
  const kunciHuruf = await page.locator('article .opsi.benar .huruf').allInnerTexts()
  await page.locator('article').getByRole('button', { name: 'Laporkan soal' }).click()
  const lapor = page.getByRole('dialog')
  await lapor.getByLabel('Kunci jawaban salah').check()
  const saranIsian = lapor.locator('input.input[name="saran"]')
  if (await saranIsian.count()) for (const el of await saranIsian.all()) await el.fill('Bogor')
  else {
    const pilihan = lapor.locator('label', { has: page.locator('input[name="saran"]:not([value=""])') })
    for (let k = 0; k < (await pilihan.count()); k++) {
      const teks = (await pilihan.nth(k).innerText()).trim()
      if (!kunciHuruf.some((h) => teks.startsWith(`${h}.`))) {
        await pilihan.nth(k).locator('input').check()
        break
      }
    }
  }
  await lapor.getByLabel('Catatan').fill('Laporan uji e2e.')
  await lapor.getByRole('button', { name: 'Kirim laporan' }).click()
  await expect(page.locator('article').getByText('Laporan terkirim ke admin.')).toBeVisible()
  await expect(page.locator('article').getByRole('button', { name: 'Ubah laporan' })).toBeVisible()

  await page.getByRole('link', { name: 'Riwayat' }).first().click()
  await expect(page.getByRole('heading', { name: judul })).toBeVisible()

  // Peringkat dan profil: peserta ini kini punya 1 try out yang dihitung.
  await page.getByRole('link', { name: 'Peringkat' }).first().click()
  await expect(page.locator('.posisi-saya')).toContainText('1 try out')
  await page.locator('.daftar-peringkat li.saya').click()
  await expect(page).toHaveURL(new RegExp(`/profil/${peserta.u.replace('.', '\\.')}$`))
  await expect(page.locator('.profil-kepala')).toContainText('Bronze')
  await expect(page.getByRole('heading', { name: 'Rekap per ujian' })).toBeVisible()

  // Foto profil dipasang dari profil sendiri, lalu tampil sebagai gambar di profil dan sidebar.
  const [pilihFoto] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Pasang foto' }).click()])
  await pilihFoto.setFiles({ name: 'foto.png', mimeType: 'image/png', buffer: PNG })
  // Foto diatur dulu di dialog (geser dan perbesar), lalu disimpan.
  const aturFoto = page.getByRole('dialog', { name: 'Atur foto profil' })
  await expect(aturFoto.locator('.pratinjau-profil img')).toBeVisible()
  await aturFoto.getByRole('button', { name: 'Simpan foto' }).click()
  await expect(aturFoto).toBeHidden({ timeout: 30_000 })
  await expect(page.locator('.profil-identitas img.avatar')).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('.akun img.avatar')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ganti foto' })).toBeVisible()

  // E-sertifikat pangkat dari profil: halaman publik bisa dibuka tanpa akun, gambarnya PNG.
  await page.getByRole('button', { name: 'E-sertifikat pangkat' }).click()
  await expect(page).toHaveURL(/\/sertifikat\/[\w-]+\.[\w-]+\.[\w-]+$/, { timeout: 30_000 })
  await expect(page.getByRole('heading', { level: 1 })).toContainText(`${peserta.u} meraih pangkat Bronze`)
  const tamu = await browser.newPage()
  await tamu.goto(page.url())
  await expect(tamu.getByText('Sertifikat asli.')).toBeVisible()
  const png = await tamu.request.get(`${page.url()}/gambar`)
  expect(png.headers()['content-type']).toBe('image/png')
  await tamu.close()

  // Wrapped tahunan (Desember sampai pertengahan Januari): kartu di Beranda, cerita layar penuh, kartu ringkasan PNG.
  if (tahunWrapped(new Date())) {
    await page.goto('/beranda')
    await page.getByRole('link', { name: /Buka JamTerbangIn Wrapped/ }).click()
    await expect(page.getByRole('heading', { name: /Wrapped \d{4}/ })).toBeVisible()
    const ringkasan = page.getByRole('heading', { name: 'Rekap terbangmu' })
    for (let k = 0; k < 12 && !(await ringkasan.isVisible()); k++) await page.getByRole('button', { name: 'Slide berikutnya' }).click()
    await expect(ringkasan).toBeVisible()
    await expect(page.locator('.wr-kartu-ringkas')).toContainText('1')
    const kartu = await page.request.get('/wrapped/gambar')
    expect(kartu.headers()['content-type']).toBe('image/png')
  }
})

test('admin melihat laporan soal lalu menerapkan saran jawaban', async ({ page }) => {
  await masuk(page, admin.u, admin.p)
  await expect(page).toHaveURL(/\/admin$/)
  await page
    .getByRole('link', { name: /Laporan/ })
    .first()
    .click()
  const kartu = page.locator('.daftar-laporan li', { hasText: judul })
  await expect(kartu).toContainText('Kunci jawaban salah')
  await expect(kartu).toContainText('Laporan uji e2e.')
  await expect(kartu).toContainText('Kunci sekarang')
  await expect(kartu).toContainText('Saran peserta')
  await kartu.getByRole('link', { name: 'Buka di editor' }).click()
  await expect(page).toHaveURL(/\/admin\/bank\/[0-9a-f-]{36}\?soal=[0-9a-f-]{36}$/)
  await page.goBack()
  // Terapkan saran: kunci soal diperbarui dan laporan pindah ke Selesai.
  await page.locator('.daftar-laporan li', { hasText: judul }).getByRole('button', { name: 'Terapkan saran' }).click()
  await expect(page.locator('.daftar-laporan li', { hasText: judul })).toHaveCount(0)
  await page.getByRole('link', { name: 'Selesai', exact: true }).click()
  const selesai = page.locator('.daftar-laporan li', { hasText: judul })
  await expect(selesai).toContainText('sudah sama dengan kunci')
  await expect(selesai.getByRole('button', { name: 'Buka lagi' })).toBeVisible()
})

test('peserta berlatih di mode Praktis lalu bermain Endless', async ({ page }) => {
  await masuk(page, peserta.u, peserta.p)
  await page.locator('.ubin-ujian', { hasText: judul }).getByRole('link').click()
  await expect(page).toHaveURL(/\/ujian\/[0-9a-f-]{36}$/)

  // Pratinjau memuat rekap percobaan dan peringkat ujian ini.
  const rekap = page.locator('section', { has: page.getByRole('heading', { name: 'Rekapmu di ujian ini' }) })
  await expect(rekap.locator('tbody tr')).toHaveCount(1)
  await expect(rekap.locator('tbody tr')).toContainText('ke-1')
  await expect(rekap.getByRole('link', { name: 'Review' })).toBeVisible()
  await expect(page.locator('.papan-mini li.saya').first()).toContainText('kamu')

  // Praktis: kunci dan pembahasan terlihat setelah tiap soal, tanpa nilai.
  await page.locator('label.kartu-mode', { hasText: 'Praktis' }).click()
  await expect(page).toHaveURL(/mode=praktis$/)
  await page.getByRole('link', { name: 'Mulai Praktis' }).click()
  await expect(page).toHaveURL(/\/latihan\/[0-9a-f-]{36}$/)
  expect(await page.content()).not.toContain('"kunci"')
  const kartu = page.locator('form.kartu-soal')
  await kartu.getByRole('button', { name: 'Lihat jawaban' }).click()
  await expect(kartu.locator('.chip')).toHaveText('Dilewati')
  // Soal pertama diacak: pilihan ganda menandai opsi "Jawaban benar", isian menulis "Jawaban benar: ...".
  await expect(kartu.getByText(/Jawaban benar/).first()).toBeVisible()
  await page.getByRole('button', { name: 'Soal berikutnya' }).click()
  await expect(kartu.getByRole('button', { name: 'Periksa jawaban' })).toBeDisabled()
  await page.getByRole('link', { name: 'Selesai' }).click()

  // Endless: waktu per soal 10 detik (diatur admin di tes pertama). Soal yang waktunya habis tidak dihitung.
  await expect(page).toHaveURL(/mode=praktis$/)
  const endless = page.locator('label.kartu-mode', { hasText: 'Endless' })
  await endless.click()
  await expect(endless).toContainText('10 detik per soal')
  await page.getByRole('button', { name: 'Mulai Endless' }).click()
  await expect(page).toHaveURL(/\/endless\/[0-9a-f-]{36}$/, { timeout: 30_000 })
  expect(await page.content()).not.toContain('"kunci"')
  await expect(kartu.locator('.chip')).toHaveText('Waktu habis', { timeout: 20_000 })
  await expect(page.getByText('0 benar dari 0 soal dijawab')).toBeVisible()

  // Jawab tiga soal dengan opsi pertama (isian: "x"), lalu akhiri sesi. Tidak ada nyawa, jadi salah tidak mengakhiri sesi.
  let benar = 0
  for (let i = 0; i < 3; i++) {
    await page.getByRole('button', { name: 'Soal berikutnya' }).click()
    await expect(kartu.getByRole('button', { name: 'Jawab' })).toBeVisible()
    if (await kartu.locator('input.input').count()) await kartu.locator('input.input').first().fill('x')
    else await kartu.locator('button.opsi').first().click()
    await kartu.getByRole('button', { name: 'Jawab' }).click()
    await expect(kartu.locator('.chip')).toBeVisible()
    if ((await kartu.locator('.chip').innerText()) === 'Benar') benar++
    await expect(page.getByText(`${benar} benar dari ${i + 1} soal dijawab`)).toBeVisible()
  }
  await kartu.getByRole('button', { name: 'Akhiri sesi' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Akhiri' }).click()
  await expect(page.getByRole('heading', { name: 'Sesi selesai' })).toBeVisible()
  await expect(page.locator('.skor-besar')).toHaveText(new RegExp(`^${benar}\\s*benar dari 3 soal`))

  // Peringkat Endless bank ini: masuk jika ada jawaban benar.
  await page.getByRole('link', { name: 'Peringkat Endless' }).click()
  await expect(page).toHaveURL(/mode=endless&bank=/)
  if (benar) await expect(page.locator('.daftar-peringkat li.saya')).toContainText(String(benar))
  else await expect(page.locator('.posisi-saya')).toContainText('belum masuk peringkat Endless')
})

test('peserta mencari lawan, melawan bot setelah 30 detik, lalu melihat hasil dan poin duel', async ({ page }) => {
  test.setTimeout(240_000)
  await masuk(page, peserta.u, peserta.p)
  await page.waitForURL(/beranda/)
  await page.goto('/duel')
  const disiapkan = page.getByRole('heading', { name: 'Mode Duel sedang disiapkan' })
  await expect(disiapkan.or(page.locator('.elo-angka'))).toBeVisible()
  test.skip(await disiapkan.isVisible(), 'Migrasi 20261203000000 belum dijalankan')
  await expect(page.locator('.elo-angka')).toHaveText('1000')
  await page.getByLabel('Bank soal').selectOption({ label: judul })
  await page.getByRole('button', { name: 'Cari lawan' }).click()
  await expect(page.getByRole('heading', { name: 'Mencari lawan…' })).toBeVisible()
  await page.getByRole('button', { name: 'Lawan bot' }).click({ timeout: 45_000 })
  await expect(page).toHaveURL(/\/duel\/[0-9a-f-]{36}$/, { timeout: 30_000 })
  await expect(page.locator('.sisi-1')).toContainText('Bot')

  // Bank uji punya 10 detik per soal. Hitung mundur 5 detik dimulai saat layar duel terbuka, jadi soal 1 selalu terlihat.
  const kartu = page.locator('form.kartu-soal')
  await expect(kartu.locator('#judul-soal')).toContainText('Soal 1 dari', { timeout: 30_000 })
  expect(await page.content()).not.toContain('"kunci"')
  // Jawab soal mana pun yang sedang terbuka sampai hasil keluar. Soal 10 detik bisa habis lebih dulu saat server lambat,
  // jadi tes tidak menunggu nomor soal tertentu.
  const hasil = page.getByRole('heading', { name: /Kamu menang!|Kamu kalah|Seri!/ })
  const batas = Date.now() + 150_000
  while (!(await hasil.isVisible()) && Date.now() < batas) {
    try {
      if (await kartu.locator('input.input').count()) await kartu.locator('input.input').first().fill('x', { timeout: 2000 })
      else await kartu.locator('button.opsi').first().click({ timeout: 2000 })
      await kartu.getByRole('button', { name: 'Jawab' }).click({ timeout: 2000 })
    } catch {
      // Soal berganti atau duel selesai di tengah langkah: ulangi dengan soal yang terbuka sekarang.
    }
  }
  await expect(hasil).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('.ubah-elo')).toContainText('Poin duel 1000 →')
  await page.getByRole('link', { name: 'Duel lagi' }).click()
  await expect(page.locator('.riwayat-duel li')).toHaveCount(1)
})

test('relawan mengirim bahan soal, admin menerima dan menerbitkan, nama relawan tampil di pratinjau ujian', async ({ browser }) => {
  const admin1 = await (await browser.newContext()).newPage()
  await masuk(admin1, admin.u, admin.p)
  await expect(admin1).toHaveURL(/\/admin$/)
  await admin1
    .getByRole('link', { name: /Segera hadir/ })
    .first()
    .click()
  await admin1.getByLabel('Nama mata pelajaran').fill(segera)
  await admin1.getByRole('button', { name: 'Tambah' }).click()
  await expect(admin1.locator('.daftar-segera li', { hasText: segera })).toBeVisible()

  // Peserta mengirim satu screenshot dari bagian Segera hadir di Beranda.
  const p = await (await browser.newContext()).newPage()
  await masuk(p, peserta.u, peserta.p)
  await expect(p).toHaveURL(/\/beranda$/)
  await p.locator('.daftar-segera li', { hasText: segera }).getByRole('link', { name: 'Bantu kirim soal' }).click()
  const gambar = join(mkdtempSync(join(tmpdir(), 'jt-')), 'soal-latihan.png')
  writeFileSync(gambar, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC', 'base64'))
  // Pilih dua berkas: satu screenshot dan satu berkas yang salah. Intip pratinjaunya, hapus yang salah, baru kirim.
  const salah = join(mkdtempSync(join(tmpdir(), 'jt-')), 'catatan.txt')
  writeFileSync(salah, 'bukan bahan soal')
  await p.getByLabel('Pilih berkas bahan soal').setInputFiles([gambar, salah])
  const pilihan = p.getByRole('list', { name: 'Berkas yang akan dikirim' })
  await expect(pilihan.getByRole('img', { name: 'Pratinjau soal-latihan.png' })).toBeVisible()
  await expect(pilihan.locator('li', { hasText: 'catatan.txt' })).toContainText('hanya PDF')
  await expect(p.getByRole('button', { name: 'Kirim 1 berkas' })).toBeEnabled()
  await p.getByRole('button', { name: 'Hapus catatan.txt dari daftar' }).click()
  await expect(pilihan.locator('li')).toHaveCount(1)
  await p.getByLabel('Catatan untuk admin').fill('Kiriman uji e2e.')
  await p.getByRole('button', { name: 'Kirim 1 berkas' }).click()
  await expect(p.getByText('1 berkas terkirim.')).toBeVisible({ timeout: 30_000 })
  await expect(p.locator('.daftar-kiriman li', { hasText: 'soal-latihan.png' })).toContainText('Menunggu ditinjau')

  // Admin menerima kiriman dan menerbitkannya dengan bank soal uji.
  await admin1.locator('.daftar-segera li', { hasText: segera }).getByRole('link', { name: 'Kelola' }).click()
  const baris = admin1.locator('.daftar-kiriman li', { hasText: 'soal-latihan.png' })
  await expect(baris).toContainText(peserta.u)
  await baris.getByRole('button', { name: 'Terima' }).click()
  await expect(admin1.locator('.daftar-kiriman li', { hasText: 'soal-latihan.png' })).toContainText('Diterima')
  await admin1.getByLabel('Bank soal').selectOption({ label: judul })
  await admin1.getByRole('button', { name: 'Terbitkan' }).click()
  await expect(admin1.getByRole('heading', { level: 1 })).toContainText('Sudah terbit')

  // Pratinjau ujian kini mencantumkan peserta sebagai relawan.
  await p.goto('/beranda')
  await p.locator('.ubin-ujian', { hasText: judul }).getByRole('link').click()
  await expect(p).toHaveURL(/\/ujian\/[0-9a-f-]{36}$/)
  await expect(p.getByRole('heading', { name: 'Relawan penyusun soal' })).toBeVisible()
  await expect(p.locator('.relawan')).toContainText(peserta.u)
})
