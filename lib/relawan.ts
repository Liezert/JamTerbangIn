/** Aturan berkas kiriman relawan, dipakai di browser (pemeriksaan awal) dan di server (pemeriksaan sebenarnya). */
export const JENIS_KIRIMAN = ['pdf', 'doc', 'docx', 'png', 'jpg', 'jpeg', 'webp'] as const
export const BATAS_KIRIMAN = 10 * 1024 * 1024
export const MAKS_KIRIMAN_PER_ORANG = 30
export const TERIMA_BERKAS = '.pdf,.doc,.docx,.png,.jpg,.jpeg,.webp'

export const ekstensiKiriman = (nama: string) => nama.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? ''

/** Pesan galat untuk berkas yang tidak memenuhi aturan, atau null jika boleh dikirim. */
export function periksaBerkasKiriman(nama: string, ukuran: number): string | null {
  if (!(JENIS_KIRIMAN as readonly string[]).includes(ekstensiKiriman(nama))) return `${nama}: hanya PDF, Word (.doc/.docx), atau gambar (PNG, JPG, WEBP).`
  if (ukuran <= 0) return `${nama}: berkas kosong.`
  if (ukuran > BATAS_KIRIMAN) return `${nama}: lebih dari 10 MB. Kecilkan atau pecah jadi beberapa berkas.`
  return null
}

export const STATUS_RENCANA = { dibuka: 'Menerima kiriman', ditutup: 'Sedang disusun', terbit: 'Sudah terbit' } as const
export const STATUS_KIRIMAN = { menunggu: 'Menunggu ditinjau', diterima: 'Diterima', ditolak: 'Tidak dipakai' } as const
export type StatusRencana = keyof typeof STATUS_RENCANA
export type StatusKiriman = keyof typeof STATUS_KIRIMAN

export const ukuranBerkas = (b: number) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`)
