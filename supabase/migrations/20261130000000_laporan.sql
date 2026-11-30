-- Laporan soal dari halaman review peserta: kunci, soal, atau pembahasan yang dianggap keliru.
create table public.laporan (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  attempt_id uuid references public.attempts (id) on delete set null,
  alasan text not null check (alasan in ('kunci_salah', 'soal_keliru', 'pembahasan_salah', 'lainnya')),
  catatan text check (char_length(catatan) <= 500),
  status text not null default 'baru' check (status in ('baru', 'selesai')),
  created_at timestamptz not null default now(),
  selesai_at timestamptz
);
-- Satu laporan terbuka per peserta per soal; melapor lagi memperbarui laporan itu.
create unique index laporan_satu_terbuka on public.laporan (user_id, question_id) where status = 'baru';
create index laporan_status on public.laporan (status, created_at desc);
create index laporan_soal on public.laporan (question_id);

alter table public.laporan enable row level security;
revoke all on public.laporan from public, anon, authenticated;
grant select, insert, update, delete on public.laporan to service_role;
