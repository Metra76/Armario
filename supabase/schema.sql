-- Armario · red social (Supabase). Ejecutar una vez en el editor SQL del proyecto.
-- Cuentas con correo y contraseña; cada cuenta nueva queda pendiente hasta que la aprueba el administrador.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null check (char_length(username) between 3 and 20),
  display_name text,
  avatar jsonb default '{}'::jsonb,
  approved boolean not null default false,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function public.is_approved() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select approved from public.profiles where id = auth.uid()), false)
$$;
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;

-- perfil automático al registrarse
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- la cuenta del administrador (Juan) queda aprobada y como admin
  insert into public.profiles (id, username, display_name, approved, is_admin)
  values (new.id,
          lower(coalesce(new.raw_user_meta_data->>'username', 'user_' || substr(new.id::text, 1, 8))),
          coalesce(new.raw_user_meta_data->>'display_name', new.raw_user_meta_data->>'username'),
          lower(new.email) = 'supremasos@gmail.com',
          lower(new.email) = 'supremasos@gmail.com');
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create table if not exists public.friendships (
  requester uuid not null references public.profiles(id) on delete cascade,
  addressee uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted')),
  created_at timestamptz not null default now(),
  primary key (requester, addressee),
  check (requester <> addressee)
);

create table if not exists public.events (
  id bigint generated always as identity primary key,
  title text not null,
  description text,
  rule jsonb default '{}'::jsonb,
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.posts (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  outfit jsonb not null,
  image_path text,
  real_photo_path text,
  caption text check (char_length(caption) <= 280),
  event_id bigint references public.events(id) on delete set null,
  visibility text not null default 'friends' check (visibility in ('friends','all')),
  created_at timestamptz not null default now()
);
create index if not exists posts_created_idx on public.posts (created_at desc);
create index if not exists posts_event_idx on public.posts (event_id);

create table if not exists public.ratings (
  post_id bigint not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  score smallint not null check (score between 1 and 10),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create or replace function public.are_friends(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.friendships f where f.status = 'accepted'
    and ((f.requester = a and f.addressee = b) or (f.requester = b and f.addressee = a)))
$$;

-- ranking por evento
create or replace view public.event_ranking with (security_invoker = true) as
  select p.event_id, p.id as post_id, p.user_id, pr.username,
         round(avg(r.score)::numeric, 2) as avg_score, count(r.*) as votes
  from public.posts p
  join public.profiles pr on pr.id = p.user_id
  left join public.ratings r on r.post_id = p.id
  where p.event_id is not null
  group by p.event_id, p.id, p.user_id, pr.username;

-- seguridad por filas
alter table public.profiles enable row level security;
alter table public.friendships enable row level security;
alter table public.events enable row level security;
alter table public.posts enable row level security;
alter table public.ratings enable row level security;

drop policy if exists "perfil propio o aprobados" on public.profiles;
create policy "perfil propio o aprobados" on public.profiles for select
  using (id = auth.uid() or public.is_approved() or public.is_admin());
drop policy if exists "editar mi perfil" on public.profiles;
create policy "editar mi perfil" on public.profiles for update
  using (id = auth.uid()) with check (id = auth.uid());
create or replace function public.protect_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then new.approved := old.approved; new.is_admin := old.is_admin; end if;
  return new;
end $$;
drop trigger if exists protect_profile on public.profiles;
create trigger protect_profile before update on public.profiles
  for each row execute function public.protect_profile();
drop policy if exists "admin aprueba" on public.profiles;
create policy "admin aprueba" on public.profiles for update using (public.is_admin());
drop policy if exists "admin borra" on public.profiles;
create policy "admin borra" on public.profiles for delete using (public.is_admin() or id = auth.uid());

drop policy if exists "ver mis amistades" on public.friendships;
create policy "ver mis amistades" on public.friendships for select
  using (public.is_approved() and auth.uid() in (requester, addressee));
drop policy if exists "pedir amistad" on public.friendships;
create policy "pedir amistad" on public.friendships for insert
  with check (public.is_approved() and requester = auth.uid() and status = 'pending');
drop policy if exists "aceptar amistad" on public.friendships;
create policy "aceptar amistad" on public.friendships for update
  using (public.is_approved() and addressee = auth.uid());
drop policy if exists "quitar amistad" on public.friendships;
create policy "quitar amistad" on public.friendships for delete
  using (auth.uid() in (requester, addressee));

drop policy if exists "ver eventos" on public.events;
create policy "ver eventos" on public.events for select using (public.is_approved());
drop policy if exists "admin crea eventos" on public.events;
create policy "admin crea eventos" on public.events for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "ver posts" on public.posts;
create policy "ver posts" on public.posts for select using (
  public.is_approved() and (user_id = auth.uid() or visibility = 'all' or event_id is not null or public.are_friends(auth.uid(), user_id)));
drop policy if exists "publicar" on public.posts;
create policy "publicar" on public.posts for insert with check (public.is_approved() and user_id = auth.uid());
drop policy if exists "borrar mis posts" on public.posts;
create policy "borrar mis posts" on public.posts for delete using (user_id = auth.uid() or public.is_admin());

drop policy if exists "ver valoraciones" on public.ratings;
create policy "ver valoraciones" on public.ratings for select using (public.is_approved());
drop policy if exists "valorar" on public.ratings;
create policy "valorar" on public.ratings for insert with check (
  public.is_approved() and user_id = auth.uid()
  and not exists (select 1 from public.posts p where p.id = post_id and p.user_id = auth.uid()));
drop policy if exists "cambiar mi voto" on public.ratings;
create policy "cambiar mi voto" on public.ratings for update using (user_id = auth.uid());

-- fotos de los posts (imagen del outfit y foto real)
insert into storage.buckets (id, name, public) values ('posts', 'posts', true) on conflict (id) do nothing;
drop policy if exists "subir mis fotos" on storage.objects;
create policy "subir mis fotos" on storage.objects for insert to authenticated
  with check (bucket_id = 'posts' and (storage.foldername(name))[1] = auth.uid()::text and public.is_approved());
drop policy if exists "borrar mis fotos" on storage.objects;
create policy "borrar mis fotos" on storage.objects for delete to authenticated
  using (bucket_id = 'posts' and (storage.foldername(name))[1] = auth.uid()::text);

-- borrar mi cuenta (y todo lo mío) desde la app
create or replace function public.delete_me() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  delete from auth.users where id = auth.uid();
end $$;
-- el administrador rechaza o expulsa una cuenta
create or replace function public.admin_delete_user(uid uuid) returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if not public.is_admin() then raise exception 'solo admin'; end if;
  delete from auth.users where id = uid;
end $$;
revoke all on function public.delete_me() from public, anon;
revoke all on function public.admin_delete_user(uuid) from public, anon;
grant execute on function public.delete_me() to authenticated;
grant execute on function public.admin_delete_user(uuid) to authenticated;

-- permisos de la API (las políticas de arriba deciden qué filas)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.profiles, public.friendships, public.events, public.posts, public.ratings to authenticated;
grant select on public.event_ranking to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.is_approved(), public.is_admin(), public.are_friends(uuid, uuid) to authenticated;

-- primeros retos
insert into public.events (title, description, ends_at) values
 ('Bambas de un color exótico', 'Crea el mejor outfit con unas zapatillas de un color poco habitual (verde, naranja, lila, rosa…).', now() + interval '14 days'),
 ('Total look monocromo', 'Un solo color de arriba abajo. Gana quien lo haga con más estilo.', now() + interval '14 days');

-- comprobar si un nombre de usuario está libre (antes de registrarse)
create or replace function public.username_taken(u text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where username = lower(u))
$$;
grant execute on function public.username_taken(text) to anon, authenticated;
