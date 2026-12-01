'use client'
import { useActionState, useState, type ReactNode } from 'react'
import { useFormStatus } from 'react-dom'
import { mulaiEndless } from '@/lib/aksi-latihan'
import { mulaiTes } from '@/lib/aksi-peserta'
import { Ikon } from './Ikon'

export function Kirim({ children, className = 'btn btn-primer', menunggu }: { children: ReactNode; className?: string; menunggu?: string }) {
  const { pending } = useFormStatus()
  return (
    <button type="submit" className={className} disabled={pending} aria-busy={pending}>
      {pending && menunggu ? menunggu : children}
    </button>
  )
}

export function IsianSandi(props: {
  id: string
  name: string
  autoComplete: string
  invalid?: boolean
  describedBy?: string
  placeholder?: string
  onInput?: (v: string) => void
}) {
  const [lihat, setLihat] = useState(false)
  return (
    <div className="isian-sandi">
      <input
        id={props.id}
        name={props.name}
        type={lihat ? 'text' : 'password'}
        className="input"
        autoComplete={props.autoComplete}
        required
        aria-invalid={props.invalid || undefined}
        aria-describedby={props.describedBy}
        onInput={(e) => props.onInput?.(e.currentTarget.value)}
        placeholder={props.placeholder ?? 'Kata sandi'}
      />
      <button
        type="button"
        className="btn btn-ikon"
        aria-label={lihat ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
        aria-pressed={lihat}
        onClick={() => setLihat(!lihat)}
      >
        <Ikon n={lihat ? 'mataTutup' : 'mata'} />
      </button>
    </div>
  )
}

/** Tombol mulai atau lanjutkan tes (atau permainan Endless). Server yang menentukan baru atau melanjutkan yang aktif. */
export function MulaiTes({
  bankId,
  label,
  className = 'btn btn-primer',
  endless,
}: {
  bankId: string
  label: string
  className?: string
  endless?: boolean
}) {
  const [status, aksi] = useActionState(endless ? mulaiEndless : mulaiTes, {})
  return (
    <form action={aksi}>
      <input type="hidden" name="bankId" value={bankId} />
      <Kirim className={className} menunggu="Menyiapkan soal…">
        {label}
      </Kirim>
      {status.galat && (
        <p className="galat-teks" role="alert">
          {status.galat}
        </p>
      )}
    </form>
  )
}
