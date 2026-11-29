-- JamTerbangIn: skema awal.
-- Aplikasi hanya mengakses database dari server dengan service role key.
-- RLS aktif tanpa policy dan hak anon/authenticated dicabut, jadi kunci publik tidak bisa membaca apa pun.

create table public.users (
  id uuid primary key default gen_random_uuid(),
  username text not null unique check (username ~ '^[a-z0-9.]{3,30}$'),
  password_hash text not null,
  role text not null check (role in ('admin', 'peserta')),
  created_at timestamptz not null default now()
);
-- Hanya boleh ada satu admin.
create unique index users_satu_admin on public.users (role) where role = 'admin';

create table public.login_gagal (
  id bigint generated always as identity primary key,
  kunci text not null, -- 'ip:<alamat>' atau 'user:<nama>'
  created_at timestamptz not null default now()
);
create index login_gagal_kunci_waktu on public.login_gagal (kunci, created_at);

create table public.banks (
  id uuid primary key default gen_random_uuid(),
  judul text not null,
  mapel text not null default '',
  status text not null default 'draf' check (status in ('draf', 'siap')),
  nama_file_sumber text,
  jumlah_soal_per_tes int not null default 50 check (jumlah_soal_per_tes between 1 and 500),
  durasi_menit int not null default 90 check (durasi_menit between 1 and 600),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  bank_id uuid not null references public.banks (id) on delete cascade,
  kode text not null,
  urutan int not null,
  tipe text not null check (tipe in ('pilihan_ganda', 'kotak_centang', 'isian')),
  konteks text,
  pertanyaan text not null default '',
  gambar text[] not null default '{}',
  opsi jsonb not null default '[]',
  kunci jsonb not null default '[]',
  pembahasan text,
  acak_opsi boolean not null default true,
  -- Ditulis aplikasi (lib/soal.ts punyaKunci) setiap kali soal disimpan.
  punya_kunci boolean not null default false,
  -- Path gambar yang disebut file sumber tetapi belum diunggah.
  gambar_hilang text[] not null default '{}',
  unique (bank_id, kode)
);
create index questions_bank_urutan on public.questions (bank_id, urutan);

create table public.attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  bank_id uuid not null references public.banks (id) on delete cascade,
  nomor_percobaan int not null,
  mulai_at timestamptz not null default now(),
  batas_at timestamptz not null,
  selesai_at timestamptz,
  nilai int,
  benar int,
  salah int,
  kosong int,
  urutan_soal uuid[] not null,
  urutan_opsi jsonb not null default '{}',
  unique (user_id, bank_id, nomor_percobaan)
);
-- Satu percobaan aktif per peserta per bank.
create unique index attempts_satu_aktif on public.attempts (user_id, bank_id) where selesai_at is null;
create index attempts_bank on public.attempts (bank_id);

create table public.answers (
  attempt_id uuid not null references public.attempts (id) on delete cascade,
  question_id uuid not null references public.questions (id) on delete cascade,
  jawaban jsonb,
  ragu boolean not null default false,
  -- Diisi saat dikumpulkan: 'benar' | 'salah' | 'kosong'.
  hasil text check (hasil in ('benar', 'salah', 'kosong')),
  primary key (attempt_id, question_id)
);
create index answers_question on public.answers (question_id);

-- Ringkasan bank untuk daftar admin dan beranda.
create view public.bank_ringkas with (security_invoker = true) as
select
  b.*,
  count(q.id)::int as jumlah_soal,
  (count(q.id) filter (where q.punya_kunci))::int as jumlah_berkunci,
  (count(q.id) filter (where cardinality(q.gambar_hilang) > 0))::int as jumlah_gambar_hilang
from public.banks b
left join public.questions q on q.bank_id = b.id
group by b.id;

-- Impor bank dan seluruh soalnya dalam satu transaksi: semua tersimpan atau tidak sama sekali.
create function public.impor_bank(p_bank jsonb, p_soal jsonb)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.banks (id, judul, mapel, nama_file_sumber, jumlah_soal_per_tes, durasi_menit)
  values (
    coalesce((p_bank->>'id')::uuid, gen_random_uuid()),
    p_bank->>'judul',
    coalesce(p_bank->>'mapel', ''),
    p_bank->>'nama_file_sumber',
    coalesce((p_bank->>'jumlah_soal_per_tes')::int, 50),
    coalesce((p_bank->>'durasi_menit')::int, 90)
  )
  returning id into v_id;

  insert into public.questions
    (bank_id, kode, urutan, tipe, konteks, pertanyaan, gambar, opsi, kunci, pembahasan, acak_opsi, punya_kunci, gambar_hilang)
  select
    v_id, s->>'kode', (s->>'urutan')::int, s->>'tipe', s->>'konteks', s->>'pertanyaan',
    array(select jsonb_array_elements_text(s->'gambar')),
    s->'opsi', s->'kunci', s->>'pembahasan', (s->>'acak_opsi')::boolean, (s->>'punya_kunci')::boolean,
    array(select jsonb_array_elements_text(s->'gambar_hilang'))
  from jsonb_array_elements(p_soal) as s;

  return v_id;
end;
$$;

-- Kumpulkan percobaan: tandai selesai dan simpan hasil tiap soal dalam satu transaksi.
-- Mengembalikan false jika percobaan sudah dikumpulkan sebelumnya.
create function public.kumpulkan_percobaan(
  p_attempt uuid, p_nilai int, p_benar int, p_salah int, p_kosong int, p_hasil jsonb
)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  update public.attempts
  set selesai_at = least(now(), batas_at), nilai = p_nilai, benar = p_benar, salah = p_salah, kosong = p_kosong
  where id = p_attempt and selesai_at is null;
  if not found then
    return false;
  end if;

  insert into public.answers (attempt_id, question_id, hasil)
  select p_attempt, (h->>'question_id')::uuid, h->>'hasil'
  from jsonb_array_elements(p_hasil) as h
  on conflict (attempt_id, question_id) do update set hasil = excluded.hasil;

  return true;
end;
$$;

-- Hak akses: hanya service_role.
alter table public.users enable row level security;
alter table public.login_gagal enable row level security;
alter table public.banks enable row level security;
alter table public.questions enable row level security;
alter table public.attempts enable row level security;
alter table public.answers enable row level security;

revoke all on public.users, public.login_gagal, public.banks, public.questions, public.attempts, public.answers, public.bank_ringkas
  from anon, authenticated;
grant usage on schema public to service_role;
grant select, insert, update, delete on public.users, public.login_gagal, public.banks, public.questions, public.attempts, public.answers
  to service_role;
grant select on public.bank_ringkas to service_role;
grant usage, select on all sequences in schema public to service_role;

revoke execute on function public.impor_bank(jsonb, jsonb) from public, anon, authenticated;
revoke execute on function public.kumpulkan_percobaan(uuid, int, int, int, int, jsonb) from public, anon, authenticated;
grant execute on function public.impor_bank(jsonb, jsonb) to service_role;
grant execute on function public.kumpulkan_percobaan(uuid, int, int, int, int, jsonb) to service_role;

-- Storage: 'impor' (privat) untuk file mentah dan hasil ekspor, 'gambar' (publik) untuk gambar soal.
insert into storage.buckets (id, name, public, file_size_limit)
values
  ('impor', 'impor', false, 52428800),
  ('gambar', 'gambar', true, 5242880)
on conflict (id) do nothing;
