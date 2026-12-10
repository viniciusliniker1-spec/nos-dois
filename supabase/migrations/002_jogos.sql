-- =====================================================================================
-- Nós Dois — migração 002: todos os jogos (Detetive, Leilão, Bolão, Cozinha, Encontro)
--            + estado compartilhado, segredos de verdade, fotos, prompts usados e loja de vales.
--
-- PASSO A PASSO
--  1. Pré-requisito: `supabase/schema.sql` já rodado neste projeto (ele cria a base) e
--     Authentication > Sign In / Providers > "Allow anonymous sign-ins" ligado.
--  2. Supabase > SQL Editor > New query > cole ESTE ARQUIVO INTEIRO > Run.
--     Pode rodar duas vezes sem problema (tudo é idempotente). Se der erro, nada é aplicado pela metade:
--     o editor roda o script como uma transação só. Leia a mensagem, corrija e rode de novo.
--  3. Storage: este script já cria o bucket PRIVADO "fotos" e suas regras. Para conferir:
--     Storage > o bucket "fotos" deve existir com "Public" DESLIGADO. Se o bloco do bucket falhar,
--     crie-o à mão (Storage > New bucket > nome: fotos, Public bucket: desligado) e rode o script de novo.
--  4. Realtime: o script liga as tabelas novas sozinho. Para conferir: Database > Publications >
--     supabase_realtime deve listar game_state, secrets, photos, voucher_items, vouchers e settings.
--  5. Nada mais a fazer no app: as variáveis VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY continuam as mesmas.
--
-- Novo projeto do zero = `schema.sql` e depois este arquivo.
-- =====================================================================================

-- Pré-condição amigável
do $$ begin
  if to_regclass('public.couples') is null or to_regclass('public.matches') is null then
    raise exception 'Rode primeiro o supabase/schema.sql deste projeto.';
  end if;
end $$;

-- =====================================================================================
-- 1. matches.game aceita os 6 jogos
-- =====================================================================================
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.matches'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%game%'
  loop
    execute format('alter table public.matches drop constraint %I', c.conname);
  end loop;
  alter table public.matches add constraint matches_game_check
    check (game in ('narradores','detetive','leilao','bolao','cozinha','encontro'));
end $$;

-- =====================================================================================
-- 2. settings: fuso, cômodos, geladeira, cidade
-- =====================================================================================
alter table public.settings add column if not exists timezone text not null default 'America/Sao_Paulo';
alter table public.settings add column if not exists rooms jsonb not null default '["Sala","Cozinha","Quarto","Banheiro","Escritório","Varanda"]'::jsonb;
alter table public.settings add column if not exists fridge jsonb not null default '[]'::jsonb;
alter table public.settings add column if not exists city text not null default '';

-- =====================================================================================
-- 3. game_state: estado compartilhado genérico (os dois leem e escrevem)
--    `rev` serve de compare-and-swap (concorrência otimista), como em narr_sessions.
-- =====================================================================================
create table if not exists public.game_state (
  couple_id uuid not null references public.couples(id) on delete cascade,
  game text not null check (game in ('narradores','detetive','leilao','bolao','cozinha','encontro')),
  key text not null check (key <> '' and position('/' in key) = 0 and char_length(key) <= 80),
  state jsonb not null default '{}'::jsonb,
  rev int not null default 1,
  updated_at timestamptz not null default now(),
  primary key (couple_id, game, key)
);

alter table public.game_state enable row level security;
drop policy if exists game_state_select on public.game_state;
create policy game_state_select on public.game_state for select to authenticated
  using (couple_id = public.my_couple_id());
drop policy if exists game_state_insert on public.game_state;
create policy game_state_insert on public.game_state for insert to authenticated
  with check (couple_id = public.my_couple_id());
drop policy if exists game_state_update on public.game_state;
create policy game_state_update on public.game_state for update to authenticated
  using (couple_id = public.my_couple_id()) with check (couple_id = public.my_couple_id());

-- =====================================================================================
-- 4. secrets: segredos de verdade. O parceiro NÃO consegue ler antes da revelação.
-- =====================================================================================
create table if not exists public.secrets (
  couple_id uuid not null references public.couples(id) on delete cascade,
  game text not null check (game in ('narradores','detetive','leilao','bolao','cozinha','encontro')),
  key text not null check (key <> '' and position('/' in key) = 0 and char_length(key) <= 80),
  member_id uuid not null references public.members(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  reveal_after timestamptz,
  revealed boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (couple_id, game, key, member_id)
);

alter table public.secrets enable row level security;
-- Leitura: a minha linha sempre; a do outro só depois de revelada.
drop policy if exists secrets_select on public.secrets;
create policy secrets_select on public.secrets for select to authenticated
  using (member_id = auth.uid() or (revealed and couple_id = public.my_couple_id()));
-- Escrita: só a minha linha, e só enquanto não foi revelada. `revealed` só vira true pela função reveal_secrets.
drop policy if exists secrets_insert on public.secrets;
create policy secrets_insert on public.secrets for insert to authenticated
  with check (member_id = auth.uid() and couple_id = public.my_couple_id() and not revealed);
drop policy if exists secrets_update on public.secrets;
create policy secrets_update on public.secrets for update to authenticated
  using (member_id = auth.uid() and couple_id = public.my_couple_id() and not revealed)
  with check (member_id = auth.uid() and couple_id = public.my_couple_id() and not revealed);

-- Revela os segredos da chave se os 2 já enviaram OU se passou reveal_after de alguma linha.
-- Devolve true se a chave está revelada (agora ou antes).
create or replace function public.reveal_secrets(p_game text, p_key text)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_cid uuid := public.my_couple_id();
  v_n int;
  v_due boolean;
begin
  if v_cid is null then raise exception 'no_couple'; end if;
  if exists (select 1 from public.secrets s where s.couple_id = v_cid and s.game = p_game and s.key = p_key and s.revealed) then
    return true;
  end if;
  select count(distinct s.member_id) into v_n
    from public.secrets s where s.couple_id = v_cid and s.game = p_game and s.key = p_key;
  if v_n = 0 then return false; end if;
  select exists (
    select 1 from public.secrets s
    where s.couple_id = v_cid and s.game = p_game and s.key = p_key
      and s.reveal_after is not null and now() >= s.reveal_after
  ) into v_due;
  if v_n >= 2 or v_due then
    update public.secrets s set revealed = true
      where s.couple_id = v_cid and s.game = p_game and s.key = p_key;
    return true;
  end if;
  return false;
end $$;

-- Quem já enviou (sem payload): para a UI mostrar "Beto já votou".
create or replace function public.secret_status(p_game text, p_key text)
returns uuid[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(s.member_id order by s.created_at), '{}'::uuid[])
  from public.secrets s
  where s.couple_id = public.my_couple_id() and s.game = p_game and s.key = p_key
$$;

-- =====================================================================================
-- 5. photos + bucket privado "fotos"  (caminho: {couple_id}/{game}/{key}/{id}.jpg)
-- =====================================================================================
create table if not exists public.photos (
  id text primary key,
  couple_id uuid not null references public.couples(id) on delete cascade,
  game text not null check (game in ('narradores','detetive','leilao','bolao','cozinha','encontro')),
  key text not null check (key <> '' and position('/' in key) = 0 and char_length(key) <= 80),
  owner_id uuid not null references public.members(id) on delete cascade,
  path text not null unique,
  secret boolean not null default false,
  created_at timestamptz not null default now(),
  constraint photos_path_ok check (path = couple_id::text || '/' || game || '/' || key || '/' || id || '.jpg')
);
create index if not exists photos_couple_idx on public.photos(couple_id, created_at desc);

alter table public.photos enable row level security;
drop policy if exists photos_select on public.photos;
create policy photos_select on public.photos for select to authenticated
  using (couple_id = public.my_couple_id());
drop policy if exists photos_insert on public.photos;
create policy photos_insert on public.photos for insert to authenticated
  with check (couple_id = public.my_couple_id() and owner_id = auth.uid());

-- Bucket privado
insert into storage.buckets (id, name, public) values ('fotos', 'fotos', false)
  on conflict (id) do update set public = false;
do $$ begin
  update storage.buckets
     set file_size_limit = 8388608,
         allowed_mime_types = array['image/jpeg','image/png','image/webp']
   where id = 'fotos';
exception when others then
  raise notice 'Limites do bucket não aplicados (%). Sem problema: o app já comprime as fotos.', sqlerrm;
end $$;

-- Regras do Storage:
--  * enviar: só dentro da pasta do meu casal;
--  * ler: pasta do meu casal E (fui eu que enviei OU a foto não é secreta OU o segredo game/key já foi revelado).
drop policy if exists fotos_insert on storage.objects;
create policy fotos_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'fotos'
    and (storage.foldername(name))[1] = public.my_couple_id()::text
  );
drop policy if exists fotos_select on storage.objects;
create policy fotos_select on storage.objects for select to authenticated
  using (
    bucket_id = 'fotos'
    and (storage.foldername(name))[1] = public.my_couple_id()::text
    and (
      owner_id = auth.uid()::text
      or exists (
        select 1 from public.photos p
        where p.path = name
          and p.couple_id = public.my_couple_id()
          and (
            p.owner_id = auth.uid()
            or not p.secret
            or exists (
              select 1 from public.secrets s
              where s.couple_id = p.couple_id and s.game = p.game and s.key = p.key and s.revealed
            )
          )
      )
    )
  );

-- =====================================================================================
-- 6. used_prompts: o Dois Narradores nunca repete enunciado
-- =====================================================================================
create table if not exists public.used_prompts (
  couple_id uuid not null references public.couples(id) on delete cascade,
  kind text not null check (char_length(kind) between 1 and 24),
  prompt_id text not null check (char_length(prompt_id) between 1 and 120),
  used_at timestamptz not null default now(),
  primary key (couple_id, kind, prompt_id)
);
alter table public.used_prompts enable row level security;
drop policy if exists used_prompts_select on public.used_prompts;
create policy used_prompts_select on public.used_prompts for select to authenticated
  using (couple_id = public.my_couple_id());
drop policy if exists used_prompts_insert on public.used_prompts;
create policy used_prompts_insert on public.used_prompts for insert to authenticated
  with check (couple_id = public.my_couple_id());

-- =====================================================================================
-- 7. Loja de vales
--    vouchers = catálogo do casal (6 padrão + os criados por eles); voucher_items = vales comprados.
--    Comprar/usar/confirmar passam por funções (atômicas e com as regras no banco).
-- =====================================================================================
create table if not exists public.vouchers (
  id text primary key,
  couple_id uuid not null references public.couples(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 60),
  price int not null check (price between 1 and 1000),
  icon text not null default 'gift',          -- nome de um ícone SVG do app (nunca emoji)
  created_by uuid references public.members(id) on delete set null,
  custom boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists vouchers_couple_idx on public.vouchers(couple_id);

create table if not exists public.voucher_items (
  id text primary key,
  couple_id uuid not null references public.couples(id) on delete cascade,
  voucher_id text not null references public.vouchers(id) on delete cascade,
  owner_id uuid not null references public.members(id) on delete cascade,
  bought_at timestamptz not null default now(),
  redeemed_at timestamptz,
  confirmed_at timestamptz
);
create index if not exists voucher_items_couple_idx on public.voucher_items(couple_id, bought_at desc);

alter table public.vouchers enable row level security;
alter table public.voucher_items enable row level security;
drop policy if exists vouchers_select on public.vouchers;
create policy vouchers_select on public.vouchers for select to authenticated
  using (couple_id = public.my_couple_id());
drop policy if exists vouchers_insert on public.vouchers;
create policy vouchers_insert on public.vouchers for insert to authenticated
  with check (couple_id = public.my_couple_id() and custom and created_by = auth.uid());
drop policy if exists voucher_items_select on public.voucher_items;
create policy voucher_items_select on public.voucher_items for select to authenticated
  using (couple_id = public.my_couple_id());
-- (sem policy de insert/update em voucher_items: só as funções abaixo mexem)

-- Cria os 6 vales padrão do casal (idempotente).
create or replace function public.seed_vouchers()
returns void language plpgsql security definer set search_path = public as $$
declare v_cid uuid := public.my_couple_id();
begin
  if v_cid is null then raise exception 'no_couple'; end if;
  insert into public.vouchers (id, couple_id, title, price, icon, custom) values
    (v_cid::text || ':std:filme',       v_cid, 'Escolho o filme',        15, 'film', false),
    (v_cid::text || ':std:cafe',        v_cid, 'Café na cama',           25, 'cup',  false),
    (v_cid::text || ':std:massagem',    v_cid, 'Massagem de 15 min',     30, 'hands', false),
    (v_cid::text || ':std:folga',       v_cid, 'Folga total do sábado',  80, 'sun',  false),
    (v_cid::text || ':std:louca',       v_cid, 'Eu lavo a louça hoje',   20, 'dish', false),
    (v_cid::text || ':std:restaurante', v_cid, 'Escolho o restaurante',  35, 'fork', false)
  on conflict (id) do nothing;
end $$;

-- Comprar: confere o saldo, debita (wallet_tx com id determinístico) e cria o vale. Tudo ou nada.
create or replace function public.buy_voucher(p_voucher_id text, p_item_id text)
returns public.voucher_items language plpgsql security definer set search_path = public as $$
declare
  v_cid uuid := public.my_couple_id();
  v_v public.vouchers;
  v_bal bigint;
  v_item public.voucher_items;
begin
  if v_cid is null then raise exception 'no_couple'; end if;
  select * into v_v from public.vouchers where id = p_voucher_id and couple_id = v_cid;
  if not found then raise exception 'voucher_not_found'; end if;
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
  select coalesce(sum(amount), 0) into v_bal from public.wallet_tx where couple_id = v_cid and member_id = auth.uid();
  if v_bal < v_v.price then raise exception 'insufficient'; end if;
  insert into public.voucher_items (id, couple_id, voucher_id, owner_id)
    values (p_item_id, v_cid, v_v.id, auth.uid())
    returning * into v_item;
  insert into public.wallet_tx (id, couple_id, member_id, amount, reason, game)
    values ('vale:' || p_item_id, v_cid, auth.uid(), -v_v.price, 'Vale: ' || v_v.title, 'vales')
    on conflict (id) do nothing;
  return v_item;
end $$;

-- Usar: só o dono do vale.
create or replace function public.redeem_voucher(p_item_id text)
returns public.voucher_items language plpgsql security definer set search_path = public as $$
declare v_item public.voucher_items;
begin
  select * into v_item from public.voucher_items
    where id = p_item_id and couple_id = public.my_couple_id() for update;
  if not found then raise exception 'voucher_not_found'; end if;
  if v_item.owner_id <> auth.uid() then raise exception 'voucher_not_owner'; end if;
  if v_item.redeemed_at is null then
    update public.voucher_items set redeemed_at = now() where id = p_item_id returning * into v_item;
  end if;
  return v_item;
end $$;

-- Confirmar "cumprido": só o OUTRO, depois do pedido de uso.
create or replace function public.confirm_voucher(p_item_id text)
returns public.voucher_items language plpgsql security definer set search_path = public as $$
declare v_item public.voucher_items;
begin
  select * into v_item from public.voucher_items
    where id = p_item_id and couple_id = public.my_couple_id() for update;
  if not found then raise exception 'voucher_not_found'; end if;
  if v_item.owner_id = auth.uid() then raise exception 'voucher_not_other'; end if;
  if v_item.redeemed_at is null then raise exception 'voucher_not_redeemed'; end if;
  if v_item.confirmed_at is null then
    update public.voucher_items set confirmed_at = now() where id = p_item_id returning * into v_item;
  end if;
  return v_item;
end $$;

-- =====================================================================================
-- 8. Permissões das funções (só quem está logado, inclusive o login anônimo)
-- =====================================================================================
revoke all on function public.reveal_secrets(text, text) from public, anon;
revoke all on function public.secret_status(text, text) from public, anon;
revoke all on function public.seed_vouchers() from public, anon;
revoke all on function public.buy_voucher(text, text) from public, anon;
revoke all on function public.redeem_voucher(text) from public, anon;
revoke all on function public.confirm_voucher(text) from public, anon;
grant execute on function public.reveal_secrets(text, text) to authenticated;
grant execute on function public.secret_status(text, text) to authenticated;
grant execute on function public.seed_vouchers() to authenticated;
grant execute on function public.buy_voucher(text, text) to authenticated;
grant execute on function public.redeem_voucher(text) to authenticated;
grant execute on function public.confirm_voucher(text) to authenticated;

-- =====================================================================================
-- 9. Realtime
--    (o evento de `secrets` só chega para quem pode ler a linha; o de `photos` não traz arquivo nenhum)
-- =====================================================================================
alter table public.game_state replica identity full;
alter table public.secrets replica identity full;
alter table public.photos replica identity full;
alter table public.vouchers replica identity full;
alter table public.voucher_items replica identity full;
alter table public.settings replica identity full;
do $$ begin
  begin alter publication supabase_realtime add table public.game_state; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.secrets; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.photos; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.vouchers; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.voucher_items; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.settings; exception when duplicate_object then null; end;
  -- Placar e Álbum atualizam no outro aparelho assim que uma partida/foto é guardada (mesmo sem Carinhos).
  begin alter publication supabase_realtime add table public.matches; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.album_items; exception when duplicate_object then null; end;
end $$;

-- =====================================================================================
-- Conferência rápida (opcional): deve listar as 6 tabelas novas e o bucket.
--   select tablename from pg_tables where schemaname = 'public'
--     and tablename in ('game_state','secrets','photos','used_prompts','vouchers','voucher_items');
--   select id, public from storage.buckets where id = 'fotos';   -- public = false
-- =====================================================================================
