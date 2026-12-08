-- Minigame: Kebun (satu pot per peserta) dan Ular (satu baris per permainan). Soalnya diambil acak dari semua bank siap.

create table public.kebun (
  user_id uuid primary key references public.users (id) on delete cascade,
  koin bigint not null default 0 check (koin >= 0),
  -- Total koin dari semua panen, untuk peringkat. Tidak berkurang saat koin dibelanjakan.
  koin_total bigint not null default 0,
  koin_at timestamptz,
  untung int not null default 0 check (untung >= 0),
  kali int not null default 0 check (kali >= 0),
  -- Biji yang sedang ditanam (nomor di daftar biji), null = pot kosong.
  biji int,
  -- Satu huruf per batang dari bawah: '.' biasa, atau huruf mutasi. Panjangnya = tinggi pohon.
  batang text not null default '',
  soal_id uuid,
  soal_mulai_at timestamptz,
  detik_per_soal int not null default 60 check (detik_per_soal between 10 and 600),
  -- Pohon tertinggi per biji: {"0": [tinggi, "waktu tercapai"]}.
  rekor jsonb not null default '{}',
  -- Naik setiap perubahan, supaya dua permintaan bersamaan tidak saling menimpa.
  versi int not null default 0
);

create table public.ular (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  skor int not null default 0,
  apel int not null default 0,
  soal_id uuid,
  soal_mulai_at timestamptz,
  detik_per_soal int not null default 60 check (detik_per_soal between 10 and 600),
  skor_at timestamptz,
  mulai_at timestamptz not null default now(),
  selesai_at timestamptz
);
create unique index ular_satu_aktif on public.ular (user_id) where selesai_at is null;
create index ular_skor on public.ular (skor desc);

alter table public.kebun enable row level security;
alter table public.ular enable row level security;
revoke all on public.kebun, public.ular from public, anon, authenticated;
grant select, insert, update, delete on public.kebun, public.ular to service_role;
