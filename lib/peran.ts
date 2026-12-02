export type Peran = 'admin' | 'peserta'
export type Sesi = { id: string; username: string; role: Peran }

/** 'masuk' = belum masuk, 'dilarang' = sudah masuk tetapi perannya lain. */
export function cekPeran(sesi: Sesi | null, perlu: Peran): 'ok' | 'masuk' | 'dilarang' {
  if (!sesi) return 'masuk'
  return sesi.role === perlu ? 'ok' : 'dilarang'
}

export const halamanAwal = (role: Peran) => (role === 'admin' ? '/admin' : '/beranda')

export const POLA_USERNAME = /^[a-z0-9.]{3,30}$/

/** Nama asli (nama panggilan boleh): 2 sampai 60 karakter berupa huruf, spasi, titik, petik, atau tanda hubung. Null jika tidak sah. */
export function rapikanNama(v: unknown) {
  const n = String(v ?? '')
    .trim()
    .replace(/\s+/g, ' ')
  return /^\p{L}[\p{L}\p{M} .'-]{1,59}$/u.test(n) ? n : null
}
