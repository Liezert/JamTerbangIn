'use client'
import Link from 'next/link'
import { useActionState, useState, type ReactNode } from 'react'
import { daftar, masuk } from '@/lib/aksi-akun'
import { IsianSandi, Kirim } from './Form'
import { Ikon } from './Ikon'
import { Langit } from './Langit'
import { Wordmark } from './Shell'
import { TombolTema } from './TombolTema'

export function KerangkaAkun({ children }: { children: ReactNode }) {
  return (
    <div className="auth">
      <section className="auth-pengantar">
        <Wordmark />
        <div className="isi">
          <h1>Latihan ujian dari bank soal sekolahmu.</h1>
          <p>Setiap percobaan mengambil soal acak dan mendahulukan soal yang belum pernah kamu temui. Ulangi sampai nilai terbaikmu tercapai.</p>
          <ol className="langkah">
            <li>
              <b>01</b>
              <span>Pilih ujian yang sudah siap di Beranda.</span>
            </li>
            <li>
              <b>02</b>
              <span>Kerjakan soal acak dengan batas waktu. Jawaban tersimpan otomatis.</span>
            </li>
            <li>
              <b>03</b>
              <span>Lihat pembahasan, lalu ulangi dengan soal baru.</span>
            </li>
          </ol>
        </div>
        <Langit
          besar
          ucapan={[
            'Halo! Aku Pipit, pemandu latihanmu.',
            'Masuk dulu, lalu kita terbang ke soal pertama.',
            'Awan badai itu seperti soal sulit. Coba klik!',
            'Setiap try out menambah jam terbang dan menaikkan pangkatmu.',
          ]}
        />
        <p className="catatan">
          Khusus latihan ujian. Soal dikelola admin, peserta membuat akun sendiri. <Link href="/perubahan">Catatan perubahan</Link>
        </p>
      </section>
      <main className="auth-form">
        <TombolTema className="btn btn-ikon auth-tema" />
        {children}
      </main>
    </div>
  )
}

/** Tampil di halaman Masuk dan Daftar untuk perangkat yang diblokir admin. */
export function PerangkatDiblokir() {
  return (
    <div className="tumpuk">
      <div className="judul-form">
        <h2>Perangkat diblokir</h2>
      </div>
      <div className="pesan pesan-galat" role="alert">
        <Ikon n="awas" /> Admin memblokir perangkat ini, jadi JamTerbangIn tidak bisa dipakai dari sini. Jika ini keliru, hubungi admin sekolahmu.
      </div>
    </div>
  )
}

export function FormMasuk({ baruDaftar }: { baruDaftar: boolean }) {
  const [status, aksi] = useActionState(masuk, {})
  return (
    <form action={aksi} className="tumpuk">
      <div className="judul-form">
        <h2>Masuk</h2>
        <p className="redup" style={{ marginTop: 8 }}>
          Pakai nama pengguna dan kata sandi yang kamu daftarkan.
        </p>
      </div>
      {baruDaftar && !status.galat && (
        <div className="pesan pesan-sukses" role="status">
          <Ikon n="centang" /> Akun dibuat. Silakan masuk.
        </div>
      )}
      {status.galat && (
        <div className="pesan pesan-galat" role="alert">
          <Ikon n="awas" /> {status.galat}
        </div>
      )}
      <div>
        <label className="label" htmlFor="username">
          Nama pengguna
        </label>
        <input
          id="username"
          name="username"
          className="input"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          defaultValue={status.username}
          placeholder="Nama pengguna kamu"
        />
      </div>
      <div>
        <label className="label" htmlFor="password">
          Kata sandi
        </label>
        <IsianSandi id="password" name="password" autoComplete="current-password" />
      </div>
      <div>
        <label className="centang-baris">
          <input type="checkbox" name="ingat" aria-describedby="ingat-bantuan" />
          Simpan akun di perangkat ini
        </label>
        <p className="bantuan" id="ingat-bantuan">
          Tanpa centang, kamu otomatis keluar setelah 3 jam tidak membuka JamTerbangIn. Jangan centang di komputer sekolah atau milik orang lain.
        </p>
      </div>
      <Kirim className="btn btn-primer btn-penuh" menunggu="Memeriksa…">
        Masuk
      </Kirim>
      <p className="redup" style={{ textAlign: 'center' }}>
        Belum punya akun? <Link href="/daftar">Daftar</Link>
      </p>
      <div className="pesan">
        <Ikon n="info" /> Admin masuk lewat form yang sama dengan akun admin.
      </div>
    </form>
  )
}

export function FormDaftar() {
  const [status, aksi] = useActionState(daftar, {})
  const [sandi, setSandi] = useState('')
  const [ulangi, setUlangi] = useState('')
  const g = status.galat ?? {}
  const belumSama = ulangi !== '' && ulangi !== sandi
  const galatUlangi = belumSama ? 'Kata sandi belum sama. Ketik ulang.' : g.ulangi
  return (
    <form
      action={aksi}
      className="tumpuk"
      onSubmit={(e) => belumSama && e.preventDefault()}
      onReset={() => {
        setSandi('')
        setUlangi('')
      }}
    >
      <div className="judul-form">
        <h2>Buat akun</h2>
        <p className="redup" style={{ marginTop: 8 }}>
          Cukup nama pengguna dan kata sandi. Tidak perlu email.
        </p>
      </div>
      {g.umum && (
        <div className="pesan pesan-galat" role="alert">
          <Ikon n="awas" /> {g.umum}
        </div>
      )}
      <div>
        <label className="label" htmlFor="username">
          Nama pengguna
        </label>
        <input
          id="username"
          name="username"
          className="input"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          minLength={3}
          maxLength={30}
          pattern="[a-z0-9.]{3,30}"
          defaultValue={status.username}
          aria-invalid={!!g.username || undefined}
          aria-describedby="username-bantuan"
          placeholder="contoh: rafi.ar"
        />
        {g.username ? (
          <p className="galat-teks" id="username-bantuan" role="alert">
            {g.username}
          </p>
        ) : (
          <p className="bantuan" id="username-bantuan">
            Huruf kecil, angka, dan titik. Dipakai untuk masuk dan tampil di riwayat nilai.
          </p>
        )}
      </div>
      <div>
        <label className="label" htmlFor="password">
          Kata sandi
        </label>
        <IsianSandi id="password" name="password" autoComplete="new-password" invalid={!!g.password} describedBy="sandi-bantuan" onInput={setSandi} />
        <p className={g.password ? 'galat-teks' : 'bantuan'} id="sandi-bantuan">
          {g.password ?? 'Minimal 8 karakter.'}
        </p>
      </div>
      <div>
        <label className="label" htmlFor="ulangi">
          Ulangi kata sandi
        </label>
        <IsianSandi
          id="ulangi"
          name="ulangi"
          autoComplete="new-password"
          placeholder="Ketik ulang kata sandi"
          invalid={!!galatUlangi}
          describedBy="ulangi-bantuan"
          onInput={setUlangi}
        />
        {galatUlangi && (
          <p className="galat-teks" id="ulangi-bantuan" role="alert">
            {galatUlangi}
          </p>
        )}
      </div>
      {/* Jebakan bot: tersembunyi dari manusia dan pembaca layar. */}
      <input type="text" name="situs" tabIndex={-1} autoComplete="off" aria-hidden="true" className="jebakan" />
      <div className="pesan">
        <Ikon n="info" /> Akun tidak memakai email. Kalau lupa kata sandi, minta admin mengatur ulang.
      </div>
      <Kirim className="btn btn-primer btn-penuh" menunggu="Membuat akun…">
        Buat akun
      </Kirim>
      <p className="redup" style={{ textAlign: 'center' }}>
        Sudah punya akun? <Link href="/">Masuk</Link>
      </p>
    </form>
  )
}
