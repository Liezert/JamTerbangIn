/** Batang nilai beberapa try out terakhir. Batang terakhir disorot. */
export function GrafikNilai({ data }: { data: { id: string; nomor_percobaan: number; nilai: number | null }[] }) {
  return (
    <>
      <div
        className="grafik grafik-kecil"
        role="img"
        aria-label={`Nilai ${data.length} try out terakhir: ${data.map((g) => `ke-${g.nomor_percobaan} ${g.nilai}`).join(', ')}`}
      >
        {data.map((g, i) => (
          <div key={g.id} className={`batang ${i === data.length - 1 ? 'ini' : ''}`}>
            <span className="mono">{g.nilai}</span>
            <i style={{ height: `${Math.max(2, g.nilai ?? 0) * 0.75}%` }} />
          </div>
        ))}
      </div>
      <div className="label-batang mono" aria-hidden="true">
        {data.map((g) => (
          <span key={g.id}>{g.nomor_percobaan}</span>
        ))}
      </div>
      <p className="kecil redup" aria-hidden="true" style={{ marginTop: -8 }}>
        Nomor try out. Batang biru adalah try out terakhir.
      </p>
    </>
  )
}
