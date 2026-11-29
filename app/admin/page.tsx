import type { Metadata } from 'next'
import { DaftarBank, type BarisBank } from '@/components/admin/DaftarBank'
import { Impor } from '@/components/admin/Impor'
import { db, semua } from '@/lib/db'
import { kini } from '@/lib/format'
import { halamanUntuk } from '@/lib/sesi'

export const metadata: Metadata = { title: 'Bank soal' }

export default async function BankSoal() {
  await halamanUntuk('admin')
  const [banks, pengerja] = await Promise.all([
    semua<Omit<BarisBank, 'pengerja'>>((a, b) =>
      db()
        .from('bank_ringkas')
        .select('id,judul,status,nama_file_sumber,updated_at,jumlah_soal,jumlah_berkunci,jumlah_gambar_hilang')
        .order('updated_at', { ascending: false })
        .range(a, b),
    ),
    semua<{ bank_id: string; user_id: string }>((a, b) => db().from('attempts').select('bank_id,user_id').order('id').range(a, b)),
  ])
  const perBank = new Map<string, Set<string>>()
  for (const p of pengerja) perBank.set(p.bank_id, (perBank.get(p.bank_id) ?? new Set()).add(p.user_id))
  return (
    <>
      <div className="kepala">
        <div>
          <h1>Bank soal</h1>
          <p>Impor file hasil olahan AI, lengkapi kunci, lalu tandai Siap agar peserta bisa mengerjakan.</p>
        </div>
      </div>
      <Impor />
      <DaftarBank banks={banks.map((b) => ({ ...b, pengerja: perBank.get(b.id)?.size ?? 0 }))} kini={kini()} />
    </>
  )
}
