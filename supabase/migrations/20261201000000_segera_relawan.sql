-- Papan simbol di soal isian bisa dinyalakan per bank soal (misalnya hanya untuk matematika).
alter table public.banks add column papan_simbol boolean not null default false;

-- Mata pelajaran yang segera hadir. Peserta bisa menyumbang bahan soal sebagai relawan.
create table public.rencana (
  id uuid primary key default gen_random_uuid(),
  judul text not null check (char_length(judul) between 1 and 120),
  deskripsi text check (char_length(deskripsi) <= 1000),
  status text not null default 'dibuka' check (status in ('dibuka', 'ditutup', 'terbit')),
  -- Bank soal hasil olahan kiriman relawan; diisi saat admin menerbitkan.
  bank_id uuid references public.banks (id) on delete set null,
  created_at timestamptz not null default now()
);

-- Berkas bahan soal kiriman relawan (PDF, Word, atau gambar).
create table public.kiriman (
  id uuid primary key default gen_random_uuid(),
  rencana_id uuid not null references public.rencana (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  path text not null unique,
  nama_file text not null check (char_length(nama_file) <= 200),
  ukuran int not null check (ukuran > 0),
  catatan text check (char_length(catatan) <= 500),
  status text not null default 'menunggu' check (status in ('menunggu', 'diterima', 'ditolak')),
  created_at timestamptz not null default now(),
  ditinjau_at timestamptz
);
create index kiriman_rencana on public.kiriman (rencana_id, created_at desc);
create index kiriman_user on public.kiriman (user_id);

alter table public.rencana enable row level security;
alter table public.kiriman enable row level security;
revoke all on public.rencana, public.kiriman from public, anon, authenticated;
grant select, insert, update, delete on public.rencana, public.kiriman to service_role;

-- Bucket privat untuk berkas kiriman, maksimal 10 MB per berkas.
insert into storage.buckets (id, name, public, file_size_limit)
values ('kiriman', 'kiriman', false, 10485760)
on conflict (id) do nothing;
