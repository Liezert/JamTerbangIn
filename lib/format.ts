// Format tampilan. Zona waktu ditetapkan agar server Vercel (UTC) menampilkan jam Indonesia.
const ZONA = 'Asia/Jakarta'

export const durasi = (menit: number) => (menit < 60 ? `${menit} m` : `${Math.floor(menit / 60)} j ${menit % 60} m`)

const fmtTanggalJam = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: ZONA })
const fmtTanggal = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: ZONA })

export const tanggalJam = (iso: string) => fmtTanggalJam.format(new Date(iso))
export const tanggal = (iso: string) => fmtTanggal.format(new Date(iso))

export function relatif(iso: string, kini = Date.now()) {
  const menit = Math.floor((kini - Date.parse(iso)) / 60_000)
  if (menit < 1) return 'Baru saja'
  if (menit < 60) return `${menit} menit lalu`
  const jam = Math.floor(menit / 60)
  if (jam < 24) return `${jam} jam lalu`
  const hari = Math.floor(jam / 24)
  if (hari < 7) return `${hari} hari lalu`
  if (hari < 30) return `${Math.floor(hari / 7)} minggu lalu`
  if (hari < 365) return `${Math.floor(hari / 30)} bulan lalu`
  return tanggal(iso)
}

export const duaDigit = (n: number) => String(n).padStart(2, '0')

/** Waktu sekarang untuk komponen server (dirender per permintaan). */
export const kini = () => Date.now()

/** Lama pengerjaan dalam menit, dari mulai sampai dikumpulkan. */
export const lamaMenit = (a: { mulai_at: string; selesai_at: string | null }) =>
  a.selesai_at ? Math.max(0, Math.round((Date.parse(a.selesai_at) - Date.parse(a.mulai_at)) / 60_000)) : 0
