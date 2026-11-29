'use client'
import { Gagal } from '@/components/Status'

export default function Error({ retry }: { error: Error; retry: () => void }) {
  return (
    <main style={{ maxWidth: 560, margin: '64px auto', padding: 16 }}>
      <Gagal retry={retry} />
    </main>
  )
}
