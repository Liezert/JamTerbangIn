// Membuat atau memperbarui satu-satunya akun admin dari ADMIN_USERNAME dan ADMIN_PASSWORD.
// Jalankan: npm run seed   (membaca .env.local)
import { createClient } from '@supabase/supabase-js'
import bcrypt from 'bcryptjs'

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ADMIN_USERNAME, ADMIN_PASSWORD } = process.env
function berhenti(pesan) {
  console.error(pesan)
  process.exit(1)
}
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !ADMIN_USERNAME || !ADMIN_PASSWORD)
  berhenti('Isi SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ADMIN_USERNAME, dan ADMIN_PASSWORD di .env.local.')
if (!/^[a-z0-9.]{3,30}$/.test(ADMIN_USERNAME)) berhenti('ADMIN_USERNAME harus 3 sampai 30 karakter: huruf kecil, angka, atau titik.')
if (ADMIN_PASSWORD.length < 12 || new TextEncoder().encode(ADMIN_PASSWORD).length > 72)
  berhenti('ADMIN_PASSWORD harus 12 sampai 72 karakter.')

const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const hash = await bcrypt.hash(ADMIN_PASSWORD, 12)

const { data: pemilik, error: e1 } = await db.from('users').select('id,role').eq('username', ADMIN_USERNAME).maybeSingle()
if (e1) berhenti(`Gagal membaca tabel users: ${e1.message}. Sudahkah migrasi dijalankan?`)
if (pemilik && pemilik.role !== 'admin') berhenti(`Nama pengguna "${ADMIN_USERNAME}" sudah dipakai peserta. Pilih ADMIN_USERNAME lain.`)

const { data: admin } = await db.from('users').select('id').eq('role', 'admin').maybeSingle()
const { error } = admin
  ? await db.from('users').update({ username: ADMIN_USERNAME, password_hash: hash }).eq('id', admin.id)
  : await db.from('users').insert({ username: ADMIN_USERNAME, password_hash: hash, role: 'admin' })
if (error) berhenti(`Gagal menyimpan admin: ${error.message}`)
console.log(admin ? `Admin diperbarui: ${ADMIN_USERNAME}` : `Admin dibuat: ${ADMIN_USERNAME}`)
