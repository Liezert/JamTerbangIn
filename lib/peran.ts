export type Peran = 'admin' | 'peserta'
export type Sesi = { id: string; username: string; role: Peran }

/** 'masuk' = belum masuk, 'dilarang' = sudah masuk tetapi perannya lain. */
export function cekPeran(sesi: Sesi | null, perlu: Peran): 'ok' | 'masuk' | 'dilarang' {
  if (!sesi) return 'masuk'
  return sesi.role === perlu ? 'ok' : 'dilarang'
}

export const halamanAwal = (role: Peran) => (role === 'admin' ? '/admin' : '/beranda')

export const POLA_USERNAME = /^[a-z0-9.]{3,30}$/
