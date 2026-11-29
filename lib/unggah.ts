// Unggah dari browser langsung ke Supabase Storage lewat signed upload URL (tanpa melewati server Vercel).
export class PesanGalat extends Error {}

export async function unggahLangsung(url: string, f: File) {
  let r: Response
  try {
    r = await fetch(url, {
      method: 'PUT',
      body: f,
      headers: { 'content-type': f.type || 'application/octet-stream', 'x-upsert': 'false' },
    })
  } catch {
    throw new PesanGalat('Unggahan terputus. Periksa koneksi, lalu coba lagi.')
  }
  if (!r.ok) throw new PesanGalat(r.status === 413 ? 'File terlalu besar untuk penyimpanan.' : 'Penyimpanan menolak file ini. Coba lagi.')
}

export const pesanDari = (e: unknown, cadangan: string) => (e instanceof PesanGalat ? e.message : cadangan)

/** Tunggu sampai `selesai()` bernilai true atau batas waktu lewat. */
export async function tunggu(selesai: () => boolean, batasMs: number) {
  const habis = Date.now() + batasMs
  while (!selesai() && Date.now() < habis) await new Promise((r) => setTimeout(r, 150))
}
