import Link from 'next/link'

export default function TidakDitemukan() {
  return (
    <main style={{ maxWidth: 560, margin: '64px auto', padding: 16 }}>
      <div className="kartu kosong">
        <h1 style={{ fontSize: 20 }}>Halaman tidak ditemukan</h1>
        <p>Alamatnya mungkin salah, atau datanya sudah dihapus. Kembali ke halaman awal untuk melanjutkan.</p>
        <Link href="/" className="btn btn-primer">
          Ke halaman awal
        </Link>
      </div>
    </main>
  )
}
