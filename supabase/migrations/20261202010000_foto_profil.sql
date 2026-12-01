-- Foto profil peserta: path berkas di bucket publik gambar, folder foto/<id pengguna>/.
alter table public.users add column foto text check (foto ~ '^foto/[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$');
