-- Whitelist akun: peserta baru, dan akun lama yang belum mengirim nama asli, menunggu persetujuan admin sebelum bisa masuk.

-- Nama asli (nama panggilan boleh), hanya terlihat oleh admin. Null = belum dikirim.
alter table public.users
  add column nama_asli text check (char_length(nama_asli) between 2 and 60),
  add column disetujui_at timestamptz;

-- Admin tidak perlu persetujuan.
update public.users set disetujui_at = now() where role = 'admin';

-- Lencana menu admin dan daftar persetujuan membaca akun yang menunggu.
create index users_menunggu on public.users (created_at) where disetujui_at is null;
