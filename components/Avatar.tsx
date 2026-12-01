/* eslint-disable @next/next/no-img-element -- foto profil kecil dari Supabase Storage */

/** Foto profil, atau huruf pertama nama pengguna jika belum ada foto. Dekoratif: nama selalu tertulis di sebelahnya. */
export function Avatar({ nama, foto, besar }: { nama: string; foto?: string | null; besar?: boolean }) {
  const kelas = `avatar${besar ? ' avatar-besar' : ''}`
  return foto ? (
    <img src={foto} alt="" className={kelas} loading="lazy" decoding="async" />
  ) : (
    <span className={kelas} aria-hidden="true">
      {nama[0]}
    </span>
  )
}
