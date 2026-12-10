-- Nós Dois — esquema do Supabase.
-- Como usar: Supabase > SQL Editor > cole tudo e rode.
-- Antes: Authentication > Providers > habilite "Anonymous Sign-Ins".

create extension if not exists pgcrypto;

-- ============ Tabelas ============
create table if not exists couples (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),   -- sem 0/O/1/I
  created_at timestamptz not null default now()
);

create table if not exists members (
  id uuid primary key,                       -- = auth.uid() (deviceId anônimo)
  couple_id uuid not null references couples(id) on delete cascade,
  nickname text not null check (char_length(nickname) between 1 and 24),
  color text not null default '#f2a65a',
  joined_at timestamptz not null default now()
);
create index if not exists members_couple_idx on members(couple_id);

create table if not exists wallet_tx (
  id text primary key,                       -- idempotente: "<partida>:<membro>"
  couple_id uuid not null references couples(id) on delete cascade,
  member_id uuid not null references members(id) on delete cascade,
  amount int not null,
  reason text not null default '',
  game text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists wallet_tx_couple_idx on wallet_tx(couple_id);

create table if not exists matches (
  id text primary key,
  couple_id uuid not null references couples(id) on delete cascade,
  game text not null check (game in ('narradores')),
  winner_member_id uuid references members(id) on delete set null,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists matches_couple_idx on matches(couple_id, created_at desc);

create table if not exists album_items (
  id text primary key,
  couple_id uuid not null references couples(id) on delete cascade,
  kind text not null check (kind in ('conto','foto')),
  title text not null default '',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists album_couple_idx on album_items(couple_id, created_at desc);

create table if not exists settings (
  couple_id uuid primary key references couples(id) on delete cascade,
  notify_from text not null default '19:00',
  notify_to text not null default '22:30'
);

-- Estado ao vivo da partida. `rev` serve de compare-and-swap (concorrência otimista).
create table if not exists narr_sessions (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null unique references couples(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  rev int not null default 1,
  updated_at timestamptz not null default now()
);

-- ============ Funções auxiliares ============
create or replace function my_couple_id() returns uuid
language sql stable security definer set search_path = public as $$
  select couple_id from members where id = auth.uid()
$$;

-- Criar casal + primeiro membro (atômico).
create or replace function create_couple(p_nickname text, p_color text default '#f2a65a')
returns couples language plpgsql security definer set search_path = public as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code text; v_couple couples;
  i int;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if exists (select 1 from members where id = auth.uid()) then raise exception 'already'; end if;
  loop
    v_code := '';
    for i in 1..6 loop
      v_code := v_code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from couples where code = v_code);
  end loop;
  insert into couples(code) values (v_code) returning * into v_couple;
  insert into members(id, couple_id, nickname, color) values (auth.uid(), v_couple.id, left(trim(p_nickname), 24), p_color);
  insert into settings(couple_id) values (v_couple.id);
  return v_couple;
end $$;

-- Entrar com código (erros: not_found, full, already).
create or replace function join_couple(p_code text, p_nickname text, p_color text default '#ee7b6a')
returns couples language plpgsql security definer set search_path = public as $$
declare v_couple couples;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if exists (select 1 from members where id = auth.uid()) then raise exception 'already'; end if;
  select * into v_couple from couples where code = upper(trim(p_code));
  if not found then raise exception 'not_found'; end if;
  if (select count(*) from members where couple_id = v_couple.id) >= 2 then raise exception 'full'; end if;
  insert into members(id, couple_id, nickname, color) values (auth.uid(), v_couple.id, left(trim(p_nickname), 24), p_color);
  return v_couple;
end $$;

-- Sair do casal (se for o último, apaga o casal e tudo dele).
create or replace function leave_couple() returns void
language plpgsql security definer set search_path = public as $$
declare v_cid uuid;
begin
  select couple_id into v_cid from members where id = auth.uid();
  if v_cid is null then return; end if;
  delete from members where id = auth.uid();
  if not exists (select 1 from members where couple_id = v_cid) then
    delete from couples where id = v_cid;
  end if;
end $$;

grant execute on function create_couple(text, text), join_couple(text, text, text), leave_couple(), my_couple_id() to authenticated;

-- ============ RLS: cada pessoa só enxerga o próprio casal ============
alter table couples enable row level security;
alter table members enable row level security;
alter table wallet_tx enable row level security;
alter table matches enable row level security;
alter table album_items enable row level security;
alter table settings enable row level security;
alter table narr_sessions enable row level security;

drop policy if exists couples_select on couples;
create policy couples_select on couples for select to authenticated using (id = my_couple_id());

drop policy if exists members_select on members;
create policy members_select on members for select to authenticated using (couple_id = my_couple_id());
drop policy if exists members_update_self on members;
create policy members_update_self on members for update to authenticated using (id = auth.uid()) with check (id = auth.uid() and couple_id = my_couple_id());

drop policy if exists wallet_select on wallet_tx;
create policy wallet_select on wallet_tx for select to authenticated using (couple_id = my_couple_id());
drop policy if exists wallet_insert on wallet_tx;
create policy wallet_insert on wallet_tx for insert to authenticated with check (couple_id = my_couple_id());

drop policy if exists matches_select on matches;
create policy matches_select on matches for select to authenticated using (couple_id = my_couple_id());
drop policy if exists matches_insert on matches;
create policy matches_insert on matches for insert to authenticated with check (couple_id = my_couple_id());

drop policy if exists album_select on album_items;
create policy album_select on album_items for select to authenticated using (couple_id = my_couple_id());
drop policy if exists album_insert on album_items;
create policy album_insert on album_items for insert to authenticated with check (couple_id = my_couple_id());

drop policy if exists settings_select on settings;
create policy settings_select on settings for select to authenticated using (couple_id = my_couple_id());
drop policy if exists settings_write on settings;
create policy settings_write on settings for all to authenticated using (couple_id = my_couple_id()) with check (couple_id = my_couple_id());

drop policy if exists narr_select on narr_sessions;
create policy narr_select on narr_sessions for select to authenticated using (couple_id = my_couple_id());
drop policy if exists narr_insert on narr_sessions;
create policy narr_insert on narr_sessions for insert to authenticated with check (couple_id = my_couple_id());
drop policy if exists narr_update on narr_sessions;
create policy narr_update on narr_sessions for update to authenticated using (couple_id = my_couple_id()) with check (couple_id = my_couple_id());

-- ============ Realtime ============
alter table members replica identity full;
alter table wallet_tx replica identity full;
alter table narr_sessions replica identity full;
do $$ begin
  begin alter publication supabase_realtime add table members; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table wallet_tx; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table narr_sessions; exception when duplicate_object then null; end;
end $$;
