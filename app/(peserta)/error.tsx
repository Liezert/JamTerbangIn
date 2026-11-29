'use client'
import { Gagal } from '@/components/Status'

export default function Error({ retry }: { error: Error; retry: () => void }) {
  return <Gagal retry={retry} />
}
