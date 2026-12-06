-- Bucket publik 'gambar' hanya menerima tipe yang memang diunggah aplikasi: gambar soal (PNG, JPG, WEBP),
-- foto profil (JPG dari canvas), dan potongan efek suara soundboard (WAV). Tanpa batas ini, signed upload URL
-- menerima content-type apa pun dari browser, jadi HTML atau SVG bisa disajikan dari URL publik storage.
-- Berkas yang sudah ada tidak berubah (saat ditulis: 48 berkas, semuanya PNG, JPEG, atau WAV).
update storage.buckets
set allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'audio/wav']
where id = 'gambar';
