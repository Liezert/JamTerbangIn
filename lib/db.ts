import 'server-only'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

let klien: SupabaseClient | null = null

const BATAS_MS = 10_000

/**
 * Sesekali koneksi ke Supabase macet tanpa jawaban, dan fetch bawaan menunggu selamanya
 * (peserta tertahan di "Menyimpan…"). Query database diberi batas waktu; query baca diulang sekali.
 * Query tulis tidak diulang karena bisa saja sudah tercatat. Storage tidak dibatasi: unggahannya bisa besar.
 */
export async function fetchBerbatas(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = input instanceof Request ? input.url : String(input)
  if (!url.includes('/rest/v1/')) return fetch(input, init)
  const baca = !init?.method || init.method === 'GET' || init.method === 'HEAD'
  const jalur = new URL(url).pathname
  for (let coba = 1; ; coba++) {
    const batas = AbortSignal.timeout(BATAS_MS)
    const mulai = Date.now()
    try {
      const r = await fetch(input, { ...init, signal: init?.signal ? AbortSignal.any([init.signal, batas]) : batas })
      if (Date.now() - mulai > 3000) console.warn(`Supabase lambat: ${init?.method ?? 'GET'} ${jalur} ${Date.now() - mulai} ms`)
      return r
    } catch (e) {
      console.warn(`Supabase gagal: ${init?.method ?? 'GET'} ${jalur} setelah ${Date.now() - mulai} ms (${batas.aborted ? 'batas waktu' : String(e)})`)
      if (!baca || coba >= 2 || !batas.aborted) throw e
    }
  }
}

/** Klien Supabase dengan service role key. Hanya untuk server; key tidak pernah dikirim ke browser. */
export function db(): SupabaseClient {
  if (!klien) {
    const url = process.env.SUPABASE_URL
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!url || !key) throw new Error('SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY belum diisi di variabel lingkungan.')
    klien = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: fetchBerbatas } })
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
