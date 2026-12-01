import type { CSSProperties } from 'react'

// Hitungan potong foto profil: bingkai persegi yang bisa digeser dan diperbesar.

/** Sisi foto profil yang diunggah, dalam piksel. */
export const SISI_FOTO = 256

export type Gambar = { bitmap: ImageBitmap; url: string; w: number; h: number }
/** Pusat potongan (piksel gambar asli) dan perbesaran; 1 = sisi terpendek gambar mengisi bingkai. */
export type Potong = { cx: number; cy: number; z: number }

/** Perbesaran maksimal: 4 kali, tetapi potongan tidak lebih kecil dari 256 piksel supaya foto tidak pecah. */
export const zMaks = (g: Gambar) => Math.max(1, Math.min(4, Math.min(g.w, g.h) / SISI_FOTO))

/** Jaga perbesaran dalam batas dan potongan tetap di dalam gambar. */
export function batasi(g: Gambar, p: Potong): Potong {
  const z = Math.min(zMaks(g), Math.max(1, p.z))
  const s = Math.min(g.w, g.h) / z
  const jepit = (v: number, sisi: number) => Math.min(sisi - s / 2, Math.max(s / 2, v))
  return { z, cx: jepit(p.cx, g.w), cy: jepit(p.cy, g.h) }
}

/** Letak gambar di bingkai persegi ukuran berapa pun, dalam persen bingkai, jadi bingkai besar dan pratinjau kecil sama persis. */
export function letak(g: Gambar, p: Potong): CSSProperties {
  const s = Math.min(g.w, g.h) / p.z
  return { width: `${(g.w / s) * 100}%`, left: `${((s / 2 - p.cx) / s) * 100}%`, top: `${((s / 2 - p.cy) / s) * 100}%` }
}
