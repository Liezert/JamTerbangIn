import 'server-only'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

let klien: SupabaseClient | null = null

/** Klien Supabase dengan service role key. Hanya untuk server; key tidak pernah dikirim ke browser. */
export function db(): SupabaseClient {
  if (!klien) {
    const url = process.env.SUPABASE_URL
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!url || !key) throw new Error('SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY belum diisi di variabel lingkungan.')
    klien = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  }
  return klien
}

type Galat = { message: string; code?: string } | null
type Respons = { data: unknown; error: Galat }

/** Ambil data atau lempar galat database. Tipe ditebak dari data, atau ditulis sendiri untuk kolom pilihan. */
export function pasti<T>(r: { data: T; error: Galat }): T
export function pasti<T>(r: Respons): T
export function pasti<T>({ data, error }: Respons): T {
  if (error) throw new Error(`Database: ${error.message}`)
  return data as T
}

/** PostgREST membatasi 1000 baris per permintaan, jadi ambil bertahap. */
export async function semua<T>(buat: (dari: number, ke: number) => PromiseLike<Respons>): Promise<T[]> {
  const hasil: T[] = []
  for (let dari = 0; ; dari += 1000) {
    const bagian = pasti<T[] | null>(await buat(dari, dari + 999)) ?? []
    hasil.push(...bagian)
    if (bagian.length < 1000) return hasil
  }
}

export const urlGambar = (path: string) => `${process.env.SUPABASE_URL}/storage/v1/object/public/gambar/${path}`
