import { expect, test, type Page } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import bcrypt from 'bcryptjs'
import { SignJWT } from 'jose'

// Penjaga tata letak tombol di halaman utama, di lebar desktop dan ponsel: tombol tidak boleh tertutup elemen lain,
// terpotong, bertumpuk, keluar layar, atau lebih kecil dari 28 px, dan isi menu tarik-turun harus tampil paling atas.
// Dibuat setelah menu Ekspor di editor bank pernah terselip di balik form soal. Hanya membaca halaman; peserta uji
// dibuat langsung di database lalu dihapus lagi.
const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
const admin = { u: process.env.ADMIN_USERNAME ?? '', p: process.env.ADMIN_PASSWORD ?? '' }
const peserta = { u: `e2e.tl.${Date.now().toString(36)}`, p: 'sandi-uji-e2e-123' }
const mulaiTes = new Date().toISOString()
let bankId = ''
let pesertaLain: { id: string; username: string } | null = null

test.beforeAll(async () => {
  const { data: bank } = await db.from('banks').select('id').eq('status', 'siap').limit(1).maybeSingle()
  bankId = bank?.id ?? ''
  const { data: lain } = await db.from('users').select('id,username').eq('role', 'peserta').not('disetujui_at', 'is', null).limit(1).maybeSingle()
  pesertaLain = lain
  const { error } = await db.from('users').insert({
    username: peserta.u,
    nama_asli: 'Uji Tata Letak',
    password_hash: await bcrypt.hash(peserta.p, 10),
    role: 'peserta',
    disetujui_at: new Date().toISOString(),
  })
  if (error) throw error
})

test.afterAll(async () => {
  await db.from('users').delete().eq('username', peserta.u)
  const { data: adm } = await db.from('users').select('id').eq('username', admin.u).maybeSingle()
  if (adm) await db.from('perangkat').delete().eq('user_id', adm.id).ilike('agen', '%HeadlessChrome%').gte('terlihat_at', mulaiTes)
})

/** Temuan di layar yang sedang tampak. Bagian tombol yang dipotong wadah bergulir atau bilah tetap tidak dihitung. */
function periksaLayar(page: Page) {
  return page.evaluate(() => {
    const masalah: string[] = []
    const nama = (el: Element) =>
      ((el.getAttribute('aria-label') || (el as HTMLElement).innerText || el.className) + '').replace(/\s+/g, ' ').trim().slice(0, 40)
    const tampak = (el: Element) => {
      const r = el.getBoundingClientRect()
      const c = getComputedStyle(el)
      if (!r.width || !r.height || c.visibility === 'hidden' || el.closest('dialog:not([open]), [hidden], .sr-only')) return null
      let [l, t, ka, ba] = [r.left, r.top, r.right, r.bottom]
      for (let a = el.parentElement; a; a = a.parentElement) {
        const s = getComputedStyle(a)
        if (/(auto|scroll|hidden|clip)/.test(s.overflow + s.overflowX + s.overflowY)) {
          const q = a.getBoundingClientRect()
          ;[l, t, ka, ba] = [Math.max(l, q.left), Math.max(t, q.top), Math.min(ka, q.right), Math.min(ba, q.bottom)]
        }
      }
      for (const f of document.querySelectorAll('.mobile-atas, .tes-atas')) {
        const pos = getComputedStyle(f).position
        if (pos !== 'fixed' && pos !== 'sticky') continue
        const q = f.getBoundingClientRect()
        if (q.top <= 1 && q.bottom > t) t = Math.max(t, q.bottom)
        if (q.bottom >= innerHeight - 1 && q.top < ba) ba = Math.min(ba, q.top)
      }
      return ka - l > 4 && ba - t > 4 ? { l, t, ka, ba } : null
    }
    const dalamGulirSamping = (el: Element) => {
      for (let a = el.parentElement; a; a = a.parentElement)
        if (/(auto|scroll)/.test(getComputedStyle(a).overflowX) && a.scrollWidth > a.clientWidth) return true
      return false
    }
    const tombol = [...document.querySelectorAll('button, a.btn, summary.btn, [role="button"]')]
      .filter((el) => !el.closest('details:not([open])') || el.matches('details > summary'))
      .map((el) => ({ el, v: tampak(el) }))
      .filter((x): x is { el: Element; v: NonNullable<ReturnType<typeof tampak>> } => !!x.v)
    for (const { el, v } of tombol) {
      const r = el.getBoundingClientRect()
      if ((r.left < -1 || r.right > innerWidth + 1) && !dalamGulirSamping(el)) masalah.push(`keluar layar: ${nama(el)}`)
      if (el.scrollWidth > el.clientWidth + 2) masalah.push(`teks terpotong: ${nama(el)}`)
      if (r.height < 28 && !el.closest('.teks-soal')) masalah.push(`terlalu kecil (${Math.round(r.height)} px): ${nama(el)}`)
      const y = (v.t + v.ba) / 2
      const atas = document.elementFromPoint(Math.min(Math.max((v.l + v.ka) / 2, 0), innerWidth - 1), y)
      // Tombol menu melayang (ponsel) memang menutupi isi yang lewat di bawahnya.
      if (atas && !el.contains(atas) && !atas.contains(el) && !atas.closest('.menu-apung'))
        masalah.push(`tertutup: ${nama(el)} oleh ${(atas.closest('[class]')?.className || atas.tagName) + ''}`)
    }
    for (let i = 0; i < tombol.length; i++)
      for (let j = i + 1; j < tombol.length; j++) {
        const [a, b] = [tombol[i], tombol[j]]
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue
        if (!a.el.closest('.menu-apung') !== !b.el.closest('.menu-apung')) continue
        const w = Math.min(a.v.ka, b.v.ka) - Math.max(a.v.l, b.v.l)
        const h = Math.min(a.v.ba, b.v.ba) - Math.max(a.v.t, b.v.t)
        if (w > 2 && h > 2) masalah.push(`bertumpuk: ${nama(a.el)} + ${nama(b.el)}`)
      }
    return masalah
  })
}

/** Buka setiap menu tarik-turun bergaya tombol dan pastikan semua isinya tampil paling atas. */
async function periksaMenu(page: Page) {
  const masalah: string[] = []
  const menu = page.locator('details > summary.btn')
  for (let i = 0; i < (await menu.count()); i++) {
    const s = menu.nth(i)
    if (!(await s.isVisible())) continue
    await s.scrollIntoViewIfNeeded()
    await s.click()
    await page.waitForTimeout(150)
    masalah.push(
      ...(await s.evaluate((sum) => {
        const panel = [...sum.parentElement!.children].find((c) => c !== sum)
        if (!panel) return []
        return [...panel.querySelectorAll('a, button, input, textarea')].flatMap((el) => {
          const r = el.getBoundingClientRect()
          const y = r.top + r.height / 2
          if (!r.height || y < 0 || y > innerHeight) return []
          const atas = document.elementFromPoint(r.left + Math.min(12, r.width / 2), y)
          return atas && panel.contains(atas)
            ? []
            : [`isi menu tertutup: ${(sum as HTMLElement).innerText.trim()} > ${(el as HTMLElement).innerText.trim().slice(0, 30)}`]
        })
      })),
    )
    await s.click()
  }
  return masalah
}

async function periksaHalaman(page: Page, url: string, lebar: number) {
  await page.goto(url)
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(600)
  const temuan = new Set<string>()
  const tinggi = await page.evaluate(() => document.documentElement.scrollHeight)
  for (let y = 0; y < tinggi; y += 700) {
    await page.evaluate((y) => scrollTo(0, y), y)
    await page.waitForTimeout(100)
    for (const m of await periksaLayar(page)) temuan.add(m)
  }
  await page.evaluate(() => scrollTo(0, 0))
  for (const m of await periksaMenu(page)) temuan.add(m)
  const lebarDok = await page.evaluate(() => document.documentElement.scrollWidth)
  if (lebarDok > lebar + 1) temuan.add(`halaman melebar ${lebarDok} px`)
  return [...temuan].map((m) => `${url}: ${m}`)
}

async function masuk(page: Page, u: string, p: string) {
  await page.goto('/')
  await page.getByLabel('Nama pengguna').fill(u)
  await page.getByLabel('Kata sandi', { exact: true }).fill(p)
  await page.getByRole('button', { name: 'Masuk' }).click()
  await page.waitForURL(/\/(admin|beranda)/)
}

for (const lebar of [1280, 390]) {
  const ponsel = lebar < 768
  test.describe(`tata letak tombol ${lebar} px`, () => {
    test.use({ viewport: { width: lebar, height: 860 }, isMobile: ponsel, hasTouch: ponsel })

    test('halaman publik', async ({ page }) => {
      // E-sertifikat uji: ditandatangani dengan rahasia yang sama, tanpa menyentuh database.
      const sertifikat = await new SignJWT({
        j: 'nilai',
        u: 'uji.tata.letak.panjang',
        b: 'Bahasa Inggris Kelas XII Semester Ganjil',
        m: 'Bahasa Inggris',
        v: 100,
        k: 12,
        t: new Date().toISOString(),
      })
        .setProtectedHeader({ alg: 'HS256' })
        .setAudience('sertifikat')
        .setIssuedAt()
        .sign(new TextEncoder().encode(process.env.SESSION_SECRET!))
      const temuan = []
      for (const u of ['/', '/daftar', '/perubahan', '/panduan-format', `/sertifikat/${sertifikat}`])
        temuan.push(...(await periksaHalaman(page, u, lebar)))
      expect(temuan).toEqual([])
    })

    test('halaman admin', async ({ page }) => {
      await masuk(page, admin.u, admin.p)
      const daftar = ['/admin', '/admin/peserta', '/admin/laporan', '/admin/segera', '/admin/suara']
      if (bankId) daftar.push(`/admin/bank/${bankId}`, `/cetak/${bankId}`)
      if (pesertaLain) daftar.push(`/admin/peserta/${pesertaLain.id}`)
      const temuan = []
      for (const u of daftar) temuan.push(...(await periksaHalaman(page, u, lebar)))
      expect(temuan).toEqual([])
    })

    test('halaman peserta', async ({ page }) => {
      await masuk(page, peserta.u, peserta.p)
      const daftar = [
        '/beranda',
        '/riwayat',
        '/peringkat',
        `/profil/${peserta.u}`,
        '/duel',
        '/wrapped',
        '/minigame',
        '/minigame/kebun',
        '/minigame/ular',
      ]
      if (bankId) daftar.push(`/ujian/${bankId}`)
      if (pesertaLain) daftar.push(`/profil/${pesertaLain.username}`)
      const temuan = []
      for (const u of daftar) temuan.push(...(await periksaHalaman(page, u, lebar)))
      expect(temuan).toEqual([])
    })
  })
}
