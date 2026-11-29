import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/** Contoh 6 soal yang tertulis di format-bank-soal.md (blok JSON terakhir). */
export function contohBank(): Record<string, unknown> & { soal: Record<string, unknown>[] } {
  const md = readFileSync(join(__dirname, '..', 'format-bank-soal.md'), 'utf8')
  const blok = [...md.matchAll(/```json\n([\s\S]*?)```/g)].map((m) => m[1])
  return JSON.parse(blok[blok.length - 1])
}
