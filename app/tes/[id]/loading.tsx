import { Memuat } from '@/components/Status'

export default function Loading() {
  return (
    <main style={{ maxWidth: 684, margin: '64px auto', padding: 16 }}>
      <Memuat teks="Menyiapkan soal…" />
    </main>
  )
}
