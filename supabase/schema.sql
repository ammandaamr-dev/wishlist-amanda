-- Wish List da Amanda — esquema do banco (Supabase / Postgres)
-- Rode este arquivo inteiro no SQL Editor do Supabase. É idempotente.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------
-- Administradora
-- ---------------------------------------------------------------
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
-- ninguém lê ou escreve admins pela API (só via SQL editor / funções definer)

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------------------------------------------------------------
-- Configurações (mensagem de boas-vindas etc.) — linha única
-- ---------------------------------------------------------------
create table if not exists public.settings (
  id int primary key default 1 check (id = 1),
  title text not null default 'Wish List da Amanda',
  welcome_text text not null default 'Se você está pensando em me presentear e não sabe o que escolher, reuni aqui algumas coisas que adoraria ganhar. Escolha o que fizer sentido para você. Com carinho, Amanda. ♡',
  used_text text not null default 'Se encontrar em bom estado no Facebook Marketplace ou com alguém que esteja vendendo, também vou adorar receber.',
  updated_at timestamptz not null default now()
);
alter table public.settings
  add column if not exists tips_title text not null default 'Um guia para você, família, que quer me presentear e não sabe como',
  add column if not exists tips_text text not null default E'Livros: amo histórias com final feliz, de preferência romances. E, por favor, nada de me contar o final!\nPerfumes: os docinhos são os meus favoritos.\nChocolate: só o branco. Esse é o meu fraco.';
insert into public.settings (id) values (1) on conflict do nothing;
alter table public.settings enable row level security;

drop policy if exists settings_read on public.settings;
create policy settings_read on public.settings for select using (true);
drop policy if exists settings_admin_update on public.settings;
create policy settings_admin_update on public.settings for update
  using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------
-- Categorias / faixas de preço
-- ---------------------------------------------------------------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  description text check (char_length(description) <= 200),
  min_price numeric(10,2) not null default 0 check (min_price >= 0),
  max_price numeric(10,2) check (max_price is null or max_price >= min_price),
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.categories enable row level security;

drop policy if exists categories_read on public.categories;
create policy categories_read on public.categories for select using (true);
drop policy if exists categories_admin_all on public.categories;
create policy categories_admin_all on public.categories for all
  using (public.is_admin()) with check (public.is_admin());

insert into public.categories (name, description, min_price, max_price, sort_order)
select * from (values
  ('Mimos & achadinhos', 'até R$ 100', 0::numeric, 100::numeric, 1),
  ('Um pouco mais', 'acima de R$ 100 até R$ 300', 100.01, 300, 2),
  ('Grandes desejos', 'acima de R$ 300', 300.01, null, 3)
) v(name, description, min_price, max_price, sort_order)
where not exists (select 1 from public.categories);

-- ---------------------------------------------------------------
-- Presentes
-- ---------------------------------------------------------------
create table if not exists public.gifts (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 140),
  price numeric(10,2) not null default 0 check (price >= 0 and price < 1000000),
  category_id uuid references public.categories(id) on delete set null,
  image_url text check (image_url is null or image_url ~* '^https?://'),
  purchase_url text check (purchase_url is null or purchase_url ~* '^https?://[^\s]+$'),
  description text check (char_length(description) <= 2000),
  variant text check (char_length(variant) <= 200),     -- tamanho / cor / modelo
  notes text check (char_length(notes) <= 1000),
  accepts_used boolean not null default false,
  active boolean not null default true,                  -- false = oculto
  status text not null default 'draft' check (status in ('draft','published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists gifts_public_idx on public.gifts (status, active, price);
alter table public.gifts enable row level security;

drop policy if exists gifts_public_read on public.gifts;
create policy gifts_public_read on public.gifts for select
  using (status = 'published' and active = true or public.is_admin());
drop policy if exists gifts_admin_insert on public.gifts;
create policy gifts_admin_insert on public.gifts for insert with check (public.is_admin());
drop policy if exists gifts_admin_update on public.gifts;
create policy gifts_admin_update on public.gifts for update
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists gifts_admin_delete on public.gifts;
create policy gifts_admin_delete on public.gifts for delete using (public.is_admin());

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;
drop trigger if exists gifts_touch on public.gifts;
create trigger gifts_touch before update on public.gifts
  for each row execute function public.touch_updated_at();
drop trigger if exists settings_touch on public.settings;
create trigger settings_touch before update on public.settings
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------
-- Reservas anônimas
-- ---------------------------------------------------------------
create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  gift_id uuid not null references public.gifts(id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  released_at timestamptz
);
-- Garante UMA reserva ativa por presente, no banco.
create unique index if not exists reservations_one_active_per_gift
  on public.reservations (gift_id) where released_at is null;
alter table public.reservations enable row level security;
-- Sem políticas: ninguém acessa a tabela diretamente pela API.
revoke all on public.reservations from anon, authenticated;

create or replace function public._hash_token(p_token text) returns text
language sql immutable set search_path = public, extensions
as $$ select encode(extensions.digest(convert_to(p_token, 'UTF8'), 'sha256'), 'hex') $$;
revoke all on function public._hash_token(text) from public, anon, authenticated;

-- Catálogo público: só itens publicados e visíveis + disponibilidade (sem tokens)
create or replace function public.get_catalog()
returns table (
  id uuid, name text, price numeric, category_id uuid, image_url text,
  purchase_url text, description text, variant text, notes text,
  accepts_used boolean, reserved boolean
)
language sql stable security definer set search_path = public
as $$
  select g.id, g.name, g.price, g.category_id, g.image_url, g.purchase_url,
         g.description, g.variant, g.notes, g.accepts_used,
         exists (select 1 from reservations r where r.gift_id = g.id and r.released_at is null)
  from gifts g
  where g.status = 'published' and g.active
  order by g.price asc, g.name asc;
$$;
revoke all on function public.get_catalog() from public;
grant execute on function public.get_catalog() to anon, authenticated;

-- Reservar: atômico (índice único parcial). Retorna 'ok' | 'already_reserved' | 'not_found' | 'rate_limited' | 'invalid_token'
create or replace function public.reserve_gift(p_gift_id uuid, p_token text)
returns text
language plpgsql volatile security definer set search_path = public
as $$
declare
  recent int;
begin
  if p_token is null or char_length(p_token) < 24 or char_length(p_token) > 128 then
    return 'invalid_token';
  end if;
  if not exists (select 1 from gifts where id = p_gift_id and status = 'published' and active) then
    return 'not_found';
  end if;
  -- limite simples contra abuso: no máximo 20 reservas novas por minuto no total
  select count(*) into recent from reservations where created_at > now() - interval '1 minute';
  if recent >= 20 then
    return 'rate_limited';
  end if;
  begin
    insert into reservations (gift_id, token_hash) values (p_gift_id, _hash_token(p_token));
  exception when unique_violation then
    return 'already_reserved';
  end;
  return 'ok';
end;
$$;
revoke all on function public.reserve_gift(uuid, text) from public;
grant execute on function public.reserve_gift(uuid, text) to anon, authenticated;

-- Cancelar: só quem tem o token. Retorna o id do presente liberado (ou null)
create or replace function public.release_reservation(p_token text)
returns uuid
language plpgsql volatile security definer set search_path = public
as $$
declare
  gid uuid;
begin
  update reservations set released_at = now()
   where token_hash = _hash_token(p_token) and released_at is null
   returning gift_id into gid;
  return gid;
end;
$$;
revoke all on function public.release_reservation(text) from public;
grant execute on function public.release_reservation(text) to anon, authenticated;

-- Conferir quais tokens (deste dispositivo ou de um código de recuperação) ainda valem
create or replace function public.check_tokens(p_tokens text[])
returns table (token text, gift_id uuid)
language sql stable security definer set search_path = public
as $$
  select t, r.gift_id
  from unnest(p_tokens[1:50]) as t
  join reservations r on r.token_hash = _hash_token(t) and r.released_at is null;
$$;
revoke all on function public.check_tokens(text[]) from public;
grant execute on function public.check_tokens(text[]) to anon, authenticated;

-- Admin: quais presentes estão reservados (só usado sob demanda / antes de excluir)
create or replace function public.admin_reserved_gift_ids()
returns setof uuid
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query select gift_id from reservations where released_at is null;
end;
$$;
revoke all on function public.admin_reserved_gift_ids() from public;
grant execute on function public.admin_reserved_gift_ids() to authenticated;

-- ---------------------------------------------------------------
-- Armazenamento de fotos
-- ---------------------------------------------------------------
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('gift-images', 'gift-images', true, 5242880,
            array['image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif'])
    on conflict (id) do update set public = true, file_size_limit = 5242880,
      allowed_mime_types = excluded.allowed_mime_types;

    execute 'drop policy if exists gift_images_read on storage.objects';
    execute $p$create policy gift_images_read on storage.objects for select using (bucket_id = 'gift-images')$p$;
    execute 'drop policy if exists gift_images_admin_insert on storage.objects';
    execute $p$create policy gift_images_admin_insert on storage.objects for insert to authenticated with check (bucket_id = 'gift-images' and public.is_admin())$p$;
    execute 'drop policy if exists gift_images_admin_update on storage.objects';
    execute $p$create policy gift_images_admin_update on storage.objects for update to authenticated using (bucket_id = 'gift-images' and public.is_admin())$p$;
    execute 'drop policy if exists gift_images_admin_delete on storage.objects';
    execute $p$create policy gift_images_admin_delete on storage.objects for delete to authenticated using (bucket_id = 'gift-images' and public.is_admin())$p$;
  end if;
end $$;

-- ---------------------------------------------------------------
-- Depois de criar o usuário da Amanda em Authentication > Users, rode:
--   insert into public.admins (user_id)
--   select id from auth.users where email = 'EMAIL_DA_AMANDA' on conflict do nothing;
-- ---------------------------------------------------------------
