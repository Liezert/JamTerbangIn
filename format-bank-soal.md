# Format bank soal JamTerbangIn (versi 1)

Bank soal diolah di luar aplikasi (misalnya oleh AI) menjadi satu file:

- `.json` jika soal tidak memakai gambar, atau
- `.zip` berisi tepat satu file `.json` ditambah file gambar yang dirujuk soal.

Aplikasi memeriksa seluruh isi file sebelum menyimpan. Jika ada satu saja kesalahan, seluruh file ditolak dan daftar kesalahan ditampilkan per soal.

## Struktur file

```json
{
  "format": "jamterbangin.bank-soal",
  "versi": 1,
  "judul": "Matematika Wajib Kelas 12",
  "mapel": "Matematika",
  "jumlah_soal_per_tes": 50,
  "durasi_menit": 90,
  "soal": [ ... ]
}
```

| Kolom | Wajib | Keterangan |
| --- | --- | --- |
| `format` | ya | Harus `"jamterbangin.bank-soal"`. |
| `versi` | ya | Harus `1`. |
| `judul` | ya | Nama bank soal, 1 sampai 120 karakter. |
| `mapel` | tidak | Mata pelajaran. |
| `jumlah_soal_per_tes` | tidak | Bilangan bulat 1 sampai 500. Bawaan 50. Admin bisa mengubahnya nanti. |
| `durasi_menit` | tidak | Bilangan bulat 1 sampai 600. Bawaan 90. |
| `soal` | ya | Daftar soal, minimal 1, maksimal 2000. |

## Satu soal

| Kolom | Wajib | Keterangan |
| --- | --- | --- |
| `id` | ya | Kode unik di dalam file, misalnya `q001`. Huruf, angka, `_` atau `-`, maksimal 40 karakter. |
| `tipe` | ya | `pilihan_ganda`, `kotak_centang`, atau `isian`. |
| `konteks` | tidak | Bacaan atau data pendukung yang tampil di atas pertanyaan. |
| `pertanyaan` | ya | Teks pertanyaan. Untuk `isian`, setiap bagian kosong ditulis `___` (tiga garis bawah atau lebih). |
| `gambar` | tidak | Daftar path gambar soal, misalnya `["gambar/q005.png"]`. |
| `opsi` | untuk pilihan ganda dan kotak centang | 2 sampai 5 opsi: `{ "id": "a", "teks": "8", "gambar": "gambar/a.png" }`. `id` unik di dalam soal, `gambar` opsional. |
| `kunci` | ya | Lihat tabel di bawah. Isi `[]` jika kunci belum diketahui. |
| `pembahasan` | tidak | Penjelasan jawaban. Hanya tampil jika diisi. |
| `acak_opsi` | tidak | `true` (bawaan) atau `false`. Matikan untuk opsi seperti "A dan B benar". |

### Bentuk kunci

| Tipe | Bentuk | Contoh |
| --- | --- | --- |
| `pilihan_ganda` | Daftar berisi paling banyak satu id opsi. | `["b"]` |
| `kotak_centang` | Daftar id opsi yang benar, minimal satu. | `["a", "c"]` |
| `isian` | Satu daftar jawaban yang diterima untuk setiap `___`, berurutan. | `[["8", "delapan"], ["x"]]` |

Jawaban isian dibandingkan tanpa membedakan huruf besar kecil dan tanpa spasi sama sekali, jadi `2x + 1` sama dengan `2X+1`. Tanda minus Unicode (`−`, `–`, `—`) dianggap sama dengan `-`. Di luar itu aplikasi tidak menebak kesetaraan, jadi:

- Tulis kunci isian sebagai teks yang diketik peserta, bukan LaTeX: `"1/2"` atau `"√2"`, bukan `"$\\frac{1}{2}$"`. Kunci berisi LaTeX tetap diterima, tetapi diberi peringatan.
- Cantumkan setiap bentuk yang dianggap benar sebagai jawaban terpisah, misalnya `["0,5", "0.5", "1/2"]` atau `["√2", "akar 2"]`. Desimal koma dan titik tidak disamakan otomatis, karena `1.000` bisa berarti seribu.
- Saat mengerjakan soal isian, peserta mendapat tombol simbol `²` `³` `√` `π` `°` `±` `×` `÷` `≤` `≥` `≠` `∞`, jadi kunci boleh memakai simbol itu.

### Soal tanpa kunci dan gambar yang belum ada

- `"kunci": []` tetap diterima. Soal itu ditandai **Tanpa kunci** dan tidak pernah ikut diundi. Bank baru bisa ditandai Siap setelah semua kuncinya dilengkapi di editor.
- Pada file `.json` biasa, path gambar tidak bisa diperiksa. Gambar itu diterima tetapi ditandai **Gambar belum ada**, lalu bisa diunggah di editor.
- Pada file `.zip`, setiap path gambar wajib ada di dalam ZIP. Path dibaca relatif terhadap folder tempat file `.json` berada.
- Jenis gambar yang diterima: `.png`, `.jpg`, `.jpeg`, `.webp`. Maksimal 5 MB per gambar.

### Opsi bergambar dan aksara Jawa

- Opsi boleh berupa gambar saja: isi `"teks": ""` dan `"gambar": "gambar/a.png"`. Cocok untuk tulisan tangan, gambar wayang, atau tanda yang tidak bisa diketik. Gambar opsi juga bisa ditambahkan atau diganti di editor lewat tombol gambar di baris opsi.
- Aksara Jawa yang bisa diketik sebagai Unicode, misalnya `ꦲꦏ꧀ꦱꦫ`, cukup ditulis sebagai teks biasa di `konteks`, `pertanyaan`, opsi, dan `pembahasan`. Aplikasi menampilkannya dengan font aksara Jawa (Noto Sans Javanese) di semua perangkat, jadi tidak perlu dijadikan gambar.
- Pakai gambar hanya jika tulisannya memang tidak bisa diketik atau bentuk hurufnya sendiri yang ditanyakan.

## Rumus

Rumus ditulis dengan LaTeX di `konteks`, `pertanyaan`, teks opsi, dan `pembahasan`:

- Rumus di dalam kalimat: `$...$` atau `\(...\)`.
- Rumus di baris sendiri: `$$...$$` atau `\[...\]`.
- Tulis `\$` untuk tanda dolar biasa.
- Ganti baris (`\n`) ditampilkan apa adanya, jadi langkah pembahasan bisa ditulis per baris.
- Di dalam JSON, garis miring terbalik ditulis dua kali, misalnya `"$\\frac{1}{2}$"` atau `"\\(\\sqrt{2}\\)"`.

Notasi yang umum di soal matematika (tulis seperti ini di dalam penanda rumus):

| Notasi | LaTeX |
| --- | --- |
| Pecahan | `\frac{a}{b}` |
| Pangkat dan indeks | `x^{2}`, `x_{1}` |
| Akar | `\sqrt{x}`, `\sqrt[3]{x}` |
| Simbol | `\pi`, `\theta`, `\le`, `\ge`, `\ne`, `\times`, `\div`, `\pm`, `\infty` |
| Sudut | `90^\circ` |
| Trigonometri dan logaritma | `\sin x`, `\cos^2 x`, `{}^{2}\log 8` |
| Limit dan integral | `\lim_{x \to 0}`, `\int_0^1 x\,dx` |
| Vektor | `\vec{AB}` |
| Matriks | `\begin{pmatrix} 1 & 2 \\ 3 & 4 \end{pmatrix}` |
| Sistem persamaan | `\begin{cases} x + y = 3 \\ x - y = 1 \end{cases}` |

## Kode program

Potongan kode di `konteks`, `pertanyaan`, teks opsi, dan `pembahasan` ditulis seperti Markdown. Kode tampil dengan huruf monospace, indentasi utuh, dan pewarnaan sintaks sederhana. Isi kode tidak diproses sebagai rumus, jadi `$` di dalam kode tetap tampil apa adanya.

- Kode beberapa baris: baris ```` ```python ````, lalu kodenya, lalu baris ```` ``` ````. Nama bahasa (misalnya `python`, `cpp`, `java`, `javascript`, `pascal`) tampil sebagai label dan boleh dikosongkan.
- Kode di dalam kalimat: apit dengan satu backtick, misalnya `` `print(x)` ``.
- Di dalam JSON, ganti baris ditulis `\n` dan tanda kutip di dalam kode ditulis `\"`, misalnya `"pertanyaan": "Apa keluaran kode berikut?\n```python\nfor i in range(3):\n    print(i)\n```"`.

## Kesalahan yang membuat file ditolak

- `format` atau `versi` salah.
- `id` soal kosong atau ganda.
- `tipe` tidak dikenal, `pertanyaan` kosong.
- Pilihan ganda atau kotak centang dengan kurang dari 2 atau lebih dari 5 opsi, id opsi ganda, atau teks opsi dan gambar opsi sama-sama kosong.
- Kunci yang tidak cocok dengan id opsi mana pun, atau pilihan ganda dengan lebih dari satu kunci.
- Isian yang jumlah daftar kuncinya tidak sama dengan jumlah `___`, atau salah satu daftarnya kosong.
- Path gambar yang tidak ada di dalam ZIP.

Contoh pesan: `q012: kunci "e" tidak cocok dengan opsi mana pun`.

## Contoh lengkap (6 soal)

```json
{
  "format": "jamterbangin.bank-soal",
  "versi": 1,
  "judul": "Contoh Matematika dan Informatika",
  "mapel": "Campuran",
  "jumlah_soal_per_tes": 5,
  "durasi_menit": 15,
  "soal": [
    {
      "id": "q001",
      "tipe": "pilihan_ganda",
      "konteks": "Diketahui fungsi $f(x) = 2x^2 - 3x + 1$.",
      "pertanyaan": "Nilai $f(3)$ adalah ...",
      "opsi": [
        { "id": "a", "teks": "8" },
        { "id": "b", "teks": "10" },
        { "id": "c", "teks": "12" },
        { "id": "d", "teks": "18" },
        { "id": "e", "teks": "19" }
      ],
      "kunci": ["b"],
      "pembahasan": "$f(3) = 2 \\cdot 9 - 9 + 1 = 10$."
    },
    {
      "id": "q002",
      "tipe": "kotak_centang",
      "pertanyaan": "Manakah yang termasuk bilangan prima?",
      "opsi": [
        { "id": "a", "teks": "2" },
        { "id": "b", "teks": "4" },
        { "id": "c", "teks": "5" },
        { "id": "d", "teks": "9" }
      ],
      "kunci": ["a", "c"],
      "pembahasan": "Bilangan prima hanya habis dibagi 1 dan dirinya sendiri."
    },
    {
      "id": "q003",
      "tipe": "isian",
      "pertanyaan": "Satu byte terdiri dari ___ bit.",
      "kunci": [["8", "delapan"]]
    },
    {
      "id": "q004",
      "tipe": "isian",
      "pertanyaan": "Ibu kota Jawa Barat adalah ___, sedangkan ibu kota Jawa Timur adalah ___.",
      "kunci": [["Bandung"], ["Surabaya"]],
      "pembahasan": "Bandung dan Surabaya."
    },
    {
      "id": "q005",
      "tipe": "pilihan_ganda",
      "pertanyaan": "Perhatikan grafik. Gradien garis tersebut adalah ...",
      "gambar": ["gambar/q005.png"],
      "opsi": [
        { "id": "a", "teks": "$\\frac{1}{2}$" },
        { "id": "b", "teks": "1" },
        { "id": "c", "teks": "2" },
        { "id": "d", "teks": "A dan B benar" }
      ],
      "kunci": ["c"],
      "acak_opsi": false
    },
    {
      "id": "q006",
      "tipe": "pilihan_ganda",
      "pertanyaan": "Gerbang logika yang menghasilkan 1 hanya jika kedua masukan bernilai 1 adalah ...",
      "opsi": [
        { "id": "a", "teks": "AND" },
        { "id": "b", "teks": "OR" },
        { "id": "c", "teks": "XOR" },
        { "id": "d", "teks": "NOT" }
      ],
      "kunci": []
    }
  ]
}
```

Jika diunggah sebagai `.json`, contoh ini diterima sebagai draf dengan dua tanda: `q005` gambar belum ada, dan `q006` tanpa kunci. Jika diunggah sebagai `.zip`, file `gambar/q005.png` harus ikut di dalam ZIP.
