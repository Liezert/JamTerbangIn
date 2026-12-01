-- Batas waktu tiap soal di mode Endless, diatur admin per bank soal.
alter table public.banks add column detik_per_soal int not null default 60 check (detik_per_soal between 10 and 600);

-- Satu permainan mode Endless: semua soal berkunci di bank diputar acak tanpa ujung sampai nyawa habis.
create table public.endless (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  bank_id uuid not null references public.banks (id) on delete cascade,
  -- Disalin dari bank saat mulai, supaya perubahan pengaturan tidak mengubah permainan yang sedang berjalan.
  detik_per_soal int not null check (detik_per_soal between 10 and 600),
  urutan uuid[] not null,
  posisi int not null default 0,
  putaran int not null default 1,
  -- Saat soal urutan[posisi] dibuka. Null: di antara soal, menunggu peserta menekan Soal berikutnya.
  soal_mulai_at timestamptz,
  skor int not null default 0,
  dijawab int not null default 0,
  nyawa int not null default 3 check (nyawa >= 0),
  -- Saat skor terakhir bertambah: skor sama di peringkat diurutkan menurut siapa yang lebih dulu mencapainya.
  skor_at timestamptz,
  mulai_at timestamptz not null default now(),
  selesai_at timestamptz
);
-- Satu permainan aktif per peserta per bank.
create unique index endless_satu_aktif on public.endless (user_id, bank_id) where selesai_at is null;
create index endless_bank_skor on public.endless (bank_id, skor desc);

alter table public.endless enable row level security;
revoke all on public.endless from public, anon, authenticated;
grant select, insert, update, delete on public.endless to service_role;
