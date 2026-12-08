import { expect, test, type Locator, type Page } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import bcrypt from 'bcryptjs'

// Minigame Kebun dan Ular dengan peserta uji yang dibuat langsung di database lalu dihapus lagi (kebun dan permainan
// Ularnya ikut terhapus). Soal diambil acak dari semua bank siap, jadi jawaban bisa benar atau salah; tes memeriksa
// bahwa layar dan database sepakat untuk keduanya.
const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
const peserta = { u: `e2e.mg.${Date.now().toString(36)}`, p: 'sandi-uji-e2e-123' }
let userId = ''

test.beforeAll(async () => {
  const { data, error } = await db
    .from('users')
    .insert({
      username: peserta.u,
      nama_asli: 'Uji Minigame',
      password_hash: await bcrypt.hash(peserta.p, 10),
      role: 'peserta',
      disetujui_at: new Date().toISOString(),
    })
    .select('id')
    .single()
  if (error) throw error
  userId = data.id
})

test.afterAll(async () => {
  await db.from('users').delete().eq('id', userId)
})

async function masuk(page: Page) {
  await page.goto('/')
  await page.getByLabel('Nama pengguna').fill(peserta.u)
  await page.getByLabel('Kata sandi', { exact: true }).fill(peserta.p)
  await page.getByRole('button', { name: 'Masuk' }).click()
  await page.waitForURL(/\/beranda/)
}

/** Jawab soal di kartu dengan opsi pertama (isian: "x"). */
async function jawab(kartu: Locator) {
  await expect(kartu.getByRole('button', { name: 'Jawab' })).toBeVisible()
  if (await kartu.locator('input.input').count()) await kartu.locator('input.input').first().fill('x')
  else await kartu.locator('button.opsi').first().click()
  await kartu.getByRole('button', { name: 'Jawab' }).click()
}

test('kebun: tanam biji gratis, siram, jawab soal, lalu jual', async ({ page }) => {
  await masuk(page)
  await page.getByRole('link', { name: 'Minigame' }).first().click()
  await page.getByRole('link', { name: /Kebun/ }).click()
  await expect(page.getByRole('heading', { name: 'Pot kosong' })).toBeVisible()

  await page.getByRole('button', { name: 'Gratis' }).click()
  await expect(page.getByRole('heading', { name: 'Kacang', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: '100', exact: true })).toBeDisabled()

  await page.getByRole('button', { name: 'Siram' }).click()
  const kartu = page.locator('form.kartu-soal')
  await expect(kartu).toContainText('Soal siraman')
  expect(await page.content()).not.toContain('"kunci"')
  await jawab(kartu)
  const hasil = page.locator('.hasil-siram')
  await expect(hasil).toBeVisible()
  const tumbuh = (await hasil.getAttribute('class'))!.includes('tumbuh')
  const { data: k } = await db.from('kebun').select('batang,soal_id,koin').eq('user_id', userId).single()
  expect(k!.soal_id).toBeNull()
  expect(k!.batang.length).toBe(tumbuh ? 1 : 0)

  await page.getByRole('button', { name: 'Kembali ke kebun' }).click()
  await page.getByRole('button', { name: tumbuh ? /^Jual \d+$/ : 'Cabut' }).click()
  await expect(page.getByRole('heading', { name: 'Pot kosong' })).toBeVisible()
  const { data: akhir } = await db.from('kebun').select('koin,koin_total,biji').eq('user_id', userId).single()
  expect(akhir!.biji).toBeNull()
  expect(Number(akhir!.koin)).toBe(tumbuh ? 2 : 0)
  expect(Number(akhir!.koin_total)).toBe(Number(akhir!.koin))
  await expect(page.locator('.kebun-angka dd').first()).toHaveText(String(akhir!.koin))

  // Papan pohon Kacang mencatat rekor walau pohonnya sudah dijual.
  await page.getByRole('link', { name: 'Kacang', exact: true }).click()
  if (tumbuh) await expect(page.locator('.daftar-peringkat li.saya')).toBeVisible()
})

test('ular: mulai, makan apel atau menabrak, skor tersimpan', async ({ page }) => {
  await masuk(page)
  await page.goto('/minigame/ular')
  await page.getByRole('button', { name: 'Mulai' }).click()
  // Ular bergerak ke kanan sendiri. Jika apel ada di jalurnya, soal muncul dulu; setelah itu ular menabrak tembok.
  const kartu = page.locator('form.kartu-soal')
  const kalah = page.locator('.judul-kalah')
  for (let i = 0; i < 4 && !(await kalah.isVisible()); i++) {
    await expect(kartu.or(kalah)).toBeVisible({ timeout: 15_000 })
    if (await kalah.isVisible()) break
    await jawab(kartu)
    // Setelah dijawab, permainan kembali sendiri lewat hitung mundur; tombol ini mempercepatnya.
    await page.getByRole('button', { name: 'Lanjut main' }).click()
  }
  await expect(kalah).toBeVisible({ timeout: 15_000 })
  const skor = Number(await page.locator('.skor-ular').innerText())
  await expect
    .poll(async () => (await db.from('ular').select('skor,selesai_at').eq('user_id', userId).single()).data)
    .toMatchObject({ skor, selesai_at: expect.any(String) })

  // Main lagi membuat permainan baru; yang lama tetap tersimpan.
  await page.getByRole('button', { name: 'Main lagi' }).click()
  await expect(page.getByRole('img', { name: /Papan ular/ })).toBeVisible()
  await expect.poll(async () => (await db.from('ular').select('id').eq('user_id', userId)).data?.length).toBe(2)
})
