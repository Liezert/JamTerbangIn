-- Mode Duel (poin Elo, matchmaking, bot, penonton, soundboard) serta blokir akun dan perangkat oleh admin.

-- Poin duel peserta (Elo, mulai 1000) dan jumlah duel selesai (pemain baru bergerak lebih cepat). Blokir akun oleh admin.
alter table public.users
  add column elo int not null default 1000 check (elo >= 100),
  add column duel_jumlah int not null default 0,
  add column diblokir_at timestamptz;

-- Satu duel: dua pemain (atau satu pemain melawan bot) mengerjakan soal yang sama secepat dan sebenar mungkin.
create table public.duel (
  id uuid primary key default gen_random_uuid(),
  bank_id uuid not null references public.banks (id) on delete cascade,
  jenis text not null check (jenis in ('acak', 'teman', 'bot')),
  status text not null default 'menunggu' check (status in ('menunggu', 'berjalan', 'selesai', 'batal')),
  detik_per_soal int not null check (detik_per_soal between 10 and 600),
  urutan uuid[] not null,
  -- Saat soal pertama terbuka (setelah hitung mundur).
  mulai_at timestamptz,
  selesai_at timestamptz,
  dibuat_at timestamptz not null default now(),
  pembuat uuid references public.users (id) on delete set null,
  -- 0 atau 1 sesuai duel_pemain.urut (bot selalu 1); null = seri.
  pemenang_urut smallint check (pemenang_urut in (0, 1)),
  -- Nama, poin, dan rencana jawaban bot (lama dan benar tidaknya tiap soal), dihitung saat duel dibuat.
  bot jsonb
);
create index duel_berjalan on public.duel (mulai_at) where status = 'berjalan';
create index duel_bank on public.duel (bank_id);
create index duel_pembuat on public.duel (pembuat);

create table public.duel_pemain (
  duel_id uuid not null references public.duel (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  urut smallint not null check (urut in (0, 1)),
  elo_awal int not null,
  elo_ubah int,
  posisi int not null default 0,
  -- Saat soal urutan[posisi] terbuka. Null: sudah selesai atau duel belum dimulai.
  soal_mulai_at timestamptz,
  poin int not null default 0,
  benar int not null default 0,
  -- Per soal yang sudah lewat: {q: id soal, h: benar|salah|habis, ms: lama menjawab, p: poin}.
  jejak jsonb not null default '[]',
  menyerah boolean not null default false,
  primary key (duel_id, user_id),
  unique (duel_id, urut)
);
create index duel_pemain_user on public.duel_pemain (user_id);

-- Peserta yang sedang mencari lawan acak di satu bank soal.
create table public.duel_antrean (
  user_id uuid primary key references public.users (id) on delete cascade,
  bank_id uuid not null references public.banks (id) on delete cascade,
  elo int not null,
  masuk_at timestamptz not null default now(),
  -- Diperbarui setiap kali halaman pencarian bertanya; antrean yang ditinggal tidak dipasangkan.
  terlihat_at timestamptz not null default now(),
  duel_id uuid references public.duel (id) on delete set null
);
create index duel_antrean_bank on public.duel_antrean (bank_id, masuk_at);
create index duel_antrean_duel on public.duel_antrean (duel_id);

create table public.duel_penonton (
  duel_id uuid not null references public.duel (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  terlihat_at timestamptz not null default now(),
  primary key (duel_id, user_id)
);
create index duel_penonton_user on public.duel_penonton (user_id);

-- Efek suara soundboard yang diunggah admin (bucket publik gambar, folder suara/).
create table public.suara (
  id uuid primary key default gen_random_uuid(),
  nama text not null check (char_length(nama) between 1 and 30),
  path text not null unique,
  dibuat_at timestamptz not null default now()
);

-- Sorakan penonton untuk salah satu pemain; diputar di layar pemain dan penonton duel itu.
create table public.sorakan (
  id bigint generated always as identity primary key,
  duel_id uuid not null references public.duel (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  suara_id uuid not null references public.suara (id) on delete cascade,
  untuk smallint not null check (untuk in (0, 1)),
  dibuat_at timestamptz not null default now()
);
create index sorakan_duel on public.sorakan (duel_id, id);
create index sorakan_user on public.sorakan (user_id);
create index sorakan_suara on public.sorakan (suara_id);

-- Perangkat (cookie jt_perangkat) yang pernah dipakai tiap akun, supaya admin bisa memblokirnya.
create table public.perangkat (
  user_id uuid not null references public.users (id) on delete cascade,
  perangkat uuid not null,
  ip text,
  agen text,
  terlihat_at timestamptz not null default now(),
  primary key (user_id, perangkat)
);
create index perangkat_id on public.perangkat (perangkat);

-- Perangkat yang diblokir tetap diblokir walau akunnya sudah dihapus.
create table public.perangkat_blokir (
  perangkat uuid primary key,
  -- Akun asal saat diblokir, untuk ditampilkan ke admin.
  username text,
  dibuat_at timestamptz not null default now()
);

alter table public.duel enable row level security;
alter table public.duel_pemain enable row level security;
alter table public.duel_antrean enable row level security;
alter table public.duel_penonton enable row level security;
alter table public.suara enable row level security;
alter table public.sorakan enable row level security;
alter table public.perangkat enable row level security;
alter table public.perangkat_blokir enable row level security;
revoke all on public.duel, public.duel_pemain, public.duel_antrean, public.duel_penonton, public.suara, public.sorakan, public.perangkat,
  public.perangkat_blokir from public, anon, authenticated;
grant select, insert, update, delete on public.duel, public.duel_pemain, public.duel_antrean, public.duel_penonton, public.suara, public.sorakan,
  public.perangkat, public.perangkat_blokir to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Pasangkan peserta di antrean dengan lawan yang poinnya masih dalam jendela (100, melebar 10 per detik menunggu,
-- paling lebar 400). Mengembalikan id duel, atau null jika belum ada lawan. skip locked: dua peserta yang bertanya
-- bersamaan tidak saling menunggu.
create function public.duel_pasangkan(p_user uuid, p_bank uuid) returns uuid
language plpgsql set search_path = '' as $$
declare
  saya public.duel_antrean;
  lawan public.duel_antrean;
  baru uuid;
  ids uuid[];
  detik int;
  mulai timestamptz := now() + interval '5 seconds';
begin
  select * into saya from public.duel_antrean where user_id = p_user and bank_id = p_bank for update;
  if not found then return null; end if;
  if saya.duel_id is not null then return saya.duel_id; end if;
  update public.duel_antrean set terlihat_at = now() where user_id = p_user;
  select * into lawan from public.duel_antrean a
  where a.bank_id = p_bank and a.user_id <> p_user and a.duel_id is null
    and a.terlihat_at > now() - interval '8 seconds'
    and abs(a.elo - saya.elo) <= least(400, 100 + 10 * floor(extract(epoch from now() - least(a.masuk_at, saya.masuk_at))))
  order by a.masuk_at
  limit 1
  for update skip locked;
  if not found then return null; end if;
  select array_agg(s.id) into ids from (select q.id from public.questions q where q.bank_id = p_bank and q.punya_kunci order by random() limit 10) s;
  if ids is null then return null; end if;
  select b.detik_per_soal into detik from public.banks b where b.id = p_bank;
  insert into public.duel (bank_id, jenis, status, detik_per_soal, urutan, mulai_at, pembuat)
  values (p_bank, 'acak', 'berjalan', detik, ids, mulai, lawan.user_id)
  returning id into baru;
  insert into public.duel_pemain (duel_id, user_id, urut, elo_awal, soal_mulai_at)
  select baru, u.id, case when u.id = lawan.user_id then 0 else 1 end, u.elo, mulai
  from public.users u where u.id in (lawan.user_id, p_user);
  update public.duel_antrean set duel_id = baru where user_id in (lawan.user_id, p_user);
  return baru;
end $$;

-- Terima tantangan teman: hanya satu orang yang bisa menerima, dan hanya selama 15 menit.
create function public.duel_terima(p_duel uuid, p_user uuid) returns boolean
language plpgsql set search_path = '' as $$
declare
  mulai timestamptz := now() + interval '5 seconds';
begin
  update public.duel set status = 'berjalan', mulai_at = mulai
  where id = p_duel and status = 'menunggu' and jenis = 'teman' and pembuat is distinct from p_user
    and dibuat_at > now() - interval '15 minutes';
  if not found then return false; end if;
  update public.duel_pemain set soal_mulai_at = mulai where duel_id = p_duel;
  insert into public.duel_pemain (duel_id, user_id, urut, elo_awal, soal_mulai_at)
  select p_duel, u.id, 1, u.elo, mulai from public.users u where u.id = p_user;
  return true;
end $$;

-- Catat hasil duel dan perubahan poin sekali saja, walau beberapa halaman menutup duel bersamaan.
-- p_ubah: [{"user_id": "...", "ubah": 12}, ...]
create function public.duel_selesai(p_duel uuid, p_pemenang smallint, p_ubah jsonb) returns boolean
language plpgsql set search_path = '' as $$
declare
  x jsonb;
begin
  update public.duel set status = 'selesai', selesai_at = now(), pemenang_urut = p_pemenang
  where id = p_duel and status = 'berjalan';
  if not found then return false; end if;
  for x in select * from jsonb_array_elements(p_ubah) loop
    update public.duel_pemain set elo_ubah = (x ->> 'ubah')::int where duel_id = p_duel and user_id = (x ->> 'user_id')::uuid;
    update public.users set elo = greatest(100, elo + (x ->> 'ubah')::int), duel_jumlah = duel_jumlah + 1 where id = (x ->> 'user_id')::uuid;
  end loop;
  return true;
end $$;

revoke execute on function public.duel_pasangkan(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.duel_terima(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.duel_selesai(uuid, smallint, jsonb) from public, anon, authenticated;
grant execute on function public.duel_pasangkan(uuid, uuid) to service_role;
grant execute on function public.duel_terima(uuid, uuid) to service_role;
grant execute on function public.duel_selesai(uuid, smallint, jsonb) to service_role;
