import type { Hasil } from '@/lib/soal'

/** Satu garis per soal berkunci: hijau benar terakhir, merah salah atau kosong terakhir, abu-abu belum pernah muncul. */
export function JejakSoal({ jejak }: { jejak: { id: string; hasil?: Hasil }[] }) {
  const benar = jejak.filter((j) => j.hasil === 'benar').length
  const belum = jejak.filter((j) => !j.hasil).length
  const salah = jejak.length - benar - belum
  return (
    <div className="jejak">
      <h3 style={{ fontSize: 16, fontWeight: 700 }}>Jejak {jejak.length} soal</h3>
      <div className="jejak-garis" role="img" aria-label={`${benar} benar terakhir, ${salah} salah atau kosong terakhir, ${belum} belum muncul`}>
        {jejak.map((j) => (
          <i key={j.id} className={j.hasil === 'benar' ? 'jg-benar' : j.hasil ? 'jg-salah' : undefined} />
        ))}
      </div>
      <div className="legenda">
        <span>
          <i className="jg-benar" /> Benar terakhir {benar}
        </span>
        <span>
          <i className="jg-salah" /> Salah terakhir {salah}
        </span>
        <span>
          <i /> Belum muncul {belum}
        </span>
      </div>
    </div>
  )
}
