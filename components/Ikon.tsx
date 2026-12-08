import type { ReactNode } from 'react'

const JALUR = {
  beranda: <path d="M2.917 8.75 10 2.917l7.083 5.833v7.917a.417.417 0 0 1-.416.416H12.5v-5H7.5v5H3.333a.417.417 0 0 1-.416-.416z" />,
  riwayat: <path d="M4.167 16.667v-7.5M10 16.667v-12.5M15.833 16.667v-5" />,
  piala: (
    <path d="M6.25 3.333h7.5v4.167a3.75 3.75 0 0 1-7.5 0V3.333ZM6.25 5H3.333v1.25A2.917 2.917 0 0 0 6.25 9.167M13.75 5h2.917v1.25a2.917 2.917 0 0 1-2.917 2.917M10 11.25v3.333M6.667 16.667h6.666" />
  ),
  keluar: (
    <>
      <path d="M11.667 3.75h3.75a.833.833 0 0 1 .833.833v10.834a.833.833 0 0 1-.833.833h-3.75" />
      <path d="M8.333 13.333 5 10l3.333-3.333M5 10h7.5" />
    </>
  ),
  buku: (
    <>
      <path d="M5 3.5h9.5a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-12a1 1 0 0 1 1-1Z" />
      <path d="M7.5 3.5v14" />
    </>
  ),
  orang: (
    <>
      <circle cx="8" cy="7" r="3" />
      <path d="M2.5 16.5c.6-2.6 2.8-4 5.5-4s4.9 1.4 5.5 4M13 4.3a3 3 0 0 1 0 5.4M15 12.8c1.3.6 2.2 1.9 2.5 3.7" />
    </>
  ),
  unggah: <path d="M10 13V3.5M6 7l4-3.5L14 7M3.5 13v2.5a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V13" />,
  unduh: <path d="M10 3.5V13M6 9.5l4 3.5 4-3.5M3.5 13v2.5a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V13" />,
  berkas: <path d="M11.5 2.5h-6a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-10zM11.5 2.5v4h4" />,
  cari: <path d="M14.5 9a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0ZM13 13l4 4" />,
  jam: <path d="M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM10 6v4l2.5 2" />,
  mata: (
    <>
      <path d="M1.7 10s3-5.8 8.3-5.8 8.3 5.8 8.3 5.8-3 5.8-8.3 5.8S1.7 10 1.7 10Z" />
      <circle cx="10" cy="10" r="2.5" />
    </>
  ),
  mataTutup: (
    <path d="M3 3l14 14M8.2 4.4a8.6 8.6 0 0 1 1.8-.2c5.3 0 8.3 5.8 8.3 5.8a14 14 0 0 1-2.3 3M5.3 5.9C3 7.5 1.7 10 1.7 10s3 5.8 8.3 5.8a8 8 0 0 0 4-1M8.2 8.3a2.5 2.5 0 0 0 3.5 3.5" />
  ),
  bendera: <path d="M4.5 17.5v-14h10l-2 3.5 2 3.5h-10" />,
  tutup: <path d="M5 5l10 10M15 5 5 15" />,
  kiri: <path d="M12.5 4.5 7 10l5.5 5.5" />,
  kanan: <path d="M7.5 4.5 13 10l-5.5 5.5" />,
  atas: <path d="M5 12.5 10 7.5l5 5" />,
  bawah: <path d="M5 7.5 10 12.5l5-5" />,
  grid: (
    <>
      <rect x="3.5" y="3.5" width="5" height="5" rx="1" />
      <rect x="11.5" y="3.5" width="5" height="5" rx="1" />
      <rect x="3.5" y="11.5" width="5" height="5" rx="1" />
      <rect x="11.5" y="11.5" width="5" height="5" rx="1" />
    </>
  ),
  sampah: <path d="M3.5 5.5h13M8 5.5v-2h4v2M5.5 5.5l.8 11a1 1 0 0 0 1 1h5.4a1 1 0 0 0 1-1l.8-11" />,
  tambah: <path d="M10 4v12M4 10h12" />,
  centang: <path d="m4 10.5 4 4 8-9" />,
  info: <path d="M17.5 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM10 9v5M10 6.2v.1" />,
  awas: <path d="M17.5 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM10 6v5M10 13.8v.1" />,
  gambar: (
    <>
      <rect x="2.5" y="3.5" width="15" height="13" rx="1.5" />
      <circle cx="7" cy="8" r="1.5" />
      <path d="m17.5 13-4-4-8 7.5" />
    </>
  ),
  matahari: (
    <>
      <circle cx="10" cy="10" r="3.333" />
      <path d="M10 2.5v1.667M10 15.833V17.5M4.697 4.697l1.178 1.178M14.125 14.125l1.178 1.178M2.5 10h1.667M15.833 10H17.5M4.697 15.303l1.178-1.178M14.125 5.875l1.178-1.178" />
    </>
  ),
  tanpaBatas: (
    <path d="M10 10c-1.5-2-2.8-3.333-4.583-3.333a3.333 3.333 0 0 0 0 6.666C7.2 13.333 8.5 12 10 10Zm0 0c1.5 2 2.8 3.333 4.583 3.333a3.333 3.333 0 0 0 0-6.666C12.8 6.667 11.5 8 10 10Z" />
  ),
  bulan: <path d="M16.667 11.25A6.667 6.667 0 1 1 8.75 3.333a5.417 5.417 0 0 0 7.917 7.917Z" />,
  // Dua pedang bersilang: mode Duel.
  duel: <path d="M3 3l10 10M11 15l4-4M13 13l3.5 3.5M17 3 7 13M9 15l-4-4M7 13l-3.5 3.5" />,
  suara: <path d="M3.5 7.5v5h3l4.5 3.5v-12L6.5 7.5zM14 7a4 4 0 0 1 0 6M16 4.5a7.5 7.5 0 0 1 0 11" />,
  senyap: <path d="M3.5 7.5v5h3l4.5 3.5v-12L6.5 7.5zM14 8l4 4M18 8l-4 4" />,
  musik: <path d="M7.5 15V4.5l9-2V13M7.5 15a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM16.5 13a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM7.5 8l9-2" />,
  menu: <path d="M3.5 5.5h13M3.5 10h13M3.5 14.5h13" />,
  gembok: (
    <>
      <rect x="4" y="9" width="12" height="8.5" rx="1" />
      <path d="M6.5 9V6.5a3.5 3.5 0 0 1 7 0V9" />
    </>
  ),
  bagikan: (
    <path d="M14.5 6.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM5.5 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM14.5 17.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM7.3 11l5.4 3.1M12.7 5.9 7.3 9" />
  ),
  sertifikat: (
    <>
      <path d="M3.5 4h13v9h-13z" />
      <path d="M6.5 7h7M6.5 9.5h4M13 11.5v6l1.5-1.2 1.5 1.2v-6" />
    </>
  ),
  jeda: <path d="M7 4.5v11M13 4.5v11" />,
  main: (
    <path d="M6.5 6h7a3.9 3.9 0 0 1 3.8 4.8l-.9 3.6a1.7 1.7 0 0 1-2.9.7L12 13.5H8l-1.5 1.6a1.7 1.7 0 0 1-2.9-.7l-.9-3.6A3.9 3.9 0 0 1 6.5 6ZM6.5 8.8v3M5 10.3h3M13.4 9.6v.1M14.9 11.2v.1" />
  ),
} satisfies Record<string, ReactNode>

export type NamaIkon = keyof typeof JALUR

export function Ikon({ n, ukuran = 20 }: { n: NamaIkon; ukuran?: number }) {
  return (
    <svg
      width={ukuran}
      height={ukuran}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {JALUR[n]}
    </svg>
  )
}
