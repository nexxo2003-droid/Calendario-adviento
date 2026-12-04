-- Calendario de Adviento del Delito · Supabase
-- Ejecuta este archivo completo en Supabase > SQL Editor.
-- La service_role key NO se utiliza en el frontend.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'viewer' check (role in ('admin','viewer')),
  created_at timestamptz not null default now()
);

create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  story_date date not null,
  slot smallint not null check (slot in (1,2)),
  title text not null,
  headline text not null,
  summary text not null,
  category text not null check (category in ('noticia','investigacion','alegacion','editorial')),
  source_name text,
  source_url text,
  published_at date not null,
  event_date date,
  image_url text,
  image_caption text,
  editorial_note text,
  status text not null default 'draft' check (status in ('draft','published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint stories_calendar_date check (story_date between date '2026-12-01' and date '2026-12-24'),
  constraint stories_max_two_per_day unique (story_date,slot),
  constraint stories_source_https check (source_url is null or source_url ~ '^https://')
);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists stories_set_updated_at on public.stories;
create trigger stories_set_updated_at before update on public.stories
for each row execute function public.set_updated_at();

create or replace function public.is_calendar_admin()
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

revoke all on function public.is_calendar_admin() from public;
grant execute on function public.is_calendar_admin() to anon, authenticated;

alter table public.profiles enable row level security;
alter table public.stories enable row level security;

drop policy if exists "profile can read own role" on public.profiles;
create policy "profile can read own role" on public.profiles
for select to authenticated using (id = (select auth.uid()));

drop policy if exists "public reads published stories" on public.stories;
create policy "public reads published stories" on public.stories
for select to anon, authenticated
using (status = 'published' or public.is_calendar_admin());

drop policy if exists "admins insert stories" on public.stories;
create policy "admins insert stories" on public.stories
for insert to authenticated with check (public.is_calendar_admin());

drop policy if exists "admins update stories" on public.stories;
create policy "admins update stories" on public.stories
for update to authenticated using (public.is_calendar_admin())
with check (public.is_calendar_admin());

drop policy if exists "admins delete stories" on public.stories;
create policy "admins delete stories" on public.stories
for delete to authenticated using (public.is_calendar_admin());

grant select on public.stories to anon, authenticated;
grant insert, update, delete on public.stories to authenticated;
grant select on public.profiles to authenticated;

-- Bucket público para que los visitantes vean las imágenes.
-- Solo los usuarios con rol admin pueden subir, actualizar o borrar archivos.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('noticias','noticias',true,6291456,array['image/jpeg'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "public can view news images" on storage.objects;
create policy "public can view news images" on storage.objects
for select to anon, authenticated using (bucket_id = 'noticias');

drop policy if exists "admins upload news images" on storage.objects;
create policy "admins upload news images" on storage.objects
for insert to authenticated with check (bucket_id = 'noticias' and public.is_calendar_admin());

drop policy if exists "admins update news images" on storage.objects;
create policy "admins update news images" on storage.objects
for update to authenticated
using (bucket_id = 'noticias' and public.is_calendar_admin())
with check (bucket_id = 'noticias' and public.is_calendar_admin());

drop policy if exists "admins delete news images" on storage.objects;
create policy "admins delete news images" on storage.objects
for delete to authenticated using (bucket_id = 'noticias' and public.is_calendar_admin());

-- Contenido del día 1: aprobado expresamente para el calendario.
insert into public.stories
  (story_date,slot,title,headline,summary,category,published_at,editorial_note,status)
values (
  date '2026-12-01', 1,
  'Lo que esconde el día 1',
  'Este día está limpio… o eso creo',
  'Diciembre empieza sin que hayamos podido verificar una noticia nueva de suficiente entidad relacionada con las investigaciones del entorno de Sánchez. La tranquilidad, por ahora, es provisional.',
  'editorial',
  date '2026-12-01',
  'Nota humorística; no constituye una afirmación factual.',
  'published'
)
on conflict (story_date,slot) do nothing;

-- Alta del administrador después de crear el usuario en Authentication > Users:
-- Sustituye el UUID por el UUID real del usuario y ejecuta:
-- insert into public.profiles (id,role)
-- values ('UUID_DEL_ADMIN','admin')
-- on conflict (id) do update set role = 'admin';

-- Desactiva los registros públicos en Authentication > Settings.
-- No subas la service_role key a GitHub ni la pongas en config.js.
