import { expect, test, type Page, type Route } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { contohBank } from '../tests/contoh'

// Butuh .env.local yang sama dengan aplikasi. Data uji dihapus lagi di akhir.
const admin = { u: process.env.ADMIN_USERNAME ?? '', p: process.env.ADMIN_PASSWORD ?? '' }
const tanda = Date.now().toString(36)
const judul = `Uji E2E ${tanda}`
const peserta = { u: `e2e.${tanda}`, p: 'sandi-uji-e2e-123' }

test.describe.configure({ mode: 'serial' })

test.afterAll(async () => {
  const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
  const { data } = await db.from('banks').select('id').eq('judul', judul)
  for (const b of data ?? []) {
    const { data: berkas } = await db.storage.from('gambar').list(b.id)
    if (berkas?.length) await db.storage.from('gambar').remove(berkas.map((f) => `${b.id}/${f.name}`))
    await db.from('banks').delete().eq('id', b.id)
  }
  await db.from('users').delete().eq('username', peserta.u)
})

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

  await page.getByRole('button', { name: 'Keluar' }).first().click()
  await expect(page).toHaveURL(/\/$/)
})

test('peserta daftar, masuk, mengerjakan, mengumpulkan, lalu melihat hasil', async ({ page }) => {
  await page.goto('/daftar')
  await page.getByLabel('Nama pengguna').fill(peserta.u)
  await page.getByLabel('Kata sandi', { exact: true }).fill(peserta.p)
  await page.getByLabel('Ulangi kata sandi').fill(peserta.p)
  await page.getByRole('button', { name: 'Buat akun' }).click()
  await expect(page.getByText('Akun dibuat. Silakan masuk.')).toBeVisible()

  await masuk(page, peserta.u, peserta.p)
  await expect(page).toHaveURL(/\/beranda$/)

  // Peserta tidak bisa membuka halaman admin.
  await page.goto('/admin')
  await expect(page).toHaveURL(/\/beranda$/)

  await page.locator('.baris', { hasText: judul }).getByRole('button', { name: 'Mulai tes' }).click()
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

  // Mundur ke Beranda lalu maju lagi: jawaban dan posisi soal tetap, tidak mulai dari nol.
  await page.goBack()
  await expect(page).toHaveURL(/\/beranda$/)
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
  await expect(page.locator('.profil-kepala')).toContainText('Kadet')
  await expect(page.getByRole('heading', { name: 'Rekap per ujian' })).toBeVisible()
})

test('admin melihat laporan soal lalu menerapkan saran jawaban', async ({ page }) => {
  await masuk(page, admin.u, admin.p)
  await expect(page).toHaveURL(/\/admin$/)
  await page.getByRole('link', { name: /Laporan/ }).first().click()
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
