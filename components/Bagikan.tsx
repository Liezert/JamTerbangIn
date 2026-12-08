'use client'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { terbitkanSertifikat } from '@/lib/aksi-sertifikat'
import { Ikon } from './Ikon'

/**
 * Bagikan tautan halaman ini: lembar bagikan bawaan ponsel (WhatsApp, Instagram, dan lainnya) jika ada, atau salin
 * tautan ke papan klip. Pratinjau tautan memakai gambar sertifikat dari metadata halaman.
 */
export function TombolBagikan({ judul, teks, className = 'btn btn-primer' }: { judul: string; teks: string; className?: string }) {
  const [pesan, setPesan] = useState('')
  async function bagikan() {
    const url = location.href
    if (navigator.share) {
      try {
        return await navigator.share({ title: judul, text: teks, url })
      } catch (e) {
        if ((e as Error).name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      setPesan('Tautan tersalin. Tempel di chat atau media sosial.')
    } catch {
      setPesan('Salin tautan dari bilah alamat browser.')
    }
  }
  return (
    <>
      <button type="button" className={className} onClick={bagikan}>
        <Ikon n="bagikan" /> Bagikan
      </button>
      {pesan && (
        <p className="kecil redup" role="status" style={{ flexBasis: '100%' }}>
          {pesan}
        </p>
      )}
    </>
  )
}

/** Menerbitkan e-sertifikat milik peserta lalu membuka halamannya. */
export function TombolSertifikat({
  jenis,
  bankId,
  label,
  className = 'btn btn-sekunder',
}: {
  jenis: 'pangkat' | 'nilai'
  bankId?: string
  label: string
  className?: string
}) {
  const router = useRouter()
  const [sibuk, mulai] = useTransition()
  const [galat, setGalat] = useState('')
  return (
    <>
      <button
        type="button"
        className={className}
        disabled={sibuk}
        onClick={() =>
          mulai(async () => {
            setGalat('')
            const h = await terbitkanSertifikat(jenis, bankId).catch(() => ({
              galat: 'Sertifikat belum bisa dibuat. Periksa internet, lalu coba lagi.',
            }))
            if ('url' in h) router.push(h.url)
            else setGalat(h.galat)
          })
        }
      >
        <Ikon n="sertifikat" /> {sibuk ? 'Menyiapkan…' : label}
      </button>
      {galat && (
        <p className="galat-teks" role="alert">
          {galat}
        </p>
      )}
    </>
  )
}
