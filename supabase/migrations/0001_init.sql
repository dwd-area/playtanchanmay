-- ========== TABLES ==========
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 24),
  avatar text,
  color_idx smallint not null default 0 check (color_idx between 0 and 5),
  created_at timestamptz not null default now()
);

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  -- The room key friends type to enter: A-Z, 0-9 and dashes, stored upper-case. Custom keys need 8+ characters (see create_room).
  code text unique not null check (code ~ '^[A-Z0-9]+(-[A-Z0-9]+)*$' and char_length(code) between 6 and 24),
  name text not null check (char_length(name) between 1 and 40),
  owner_id uuid not null references auth.users,
  max_players int not null default 10 check (max_players between 2 and 10),
  locked boolean not null default false,  -- true = nobody new can join
  created_at timestamptz not null default now()
);

create table public.room_members (
  room_id uuid references public.rooms on delete cascade,
  user_id uuid references auth.users on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table public.messages (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.rooms on delete cascade,
  user_id uuid references public.profiles on delete cascade,        -- null for butler/system lines
  recipient_id uuid references public.profiles on delete cascade,   -- null = room-wide, set = direct message
  kind text not null default 'user' check (kind in ('user','ask','butler','system')),
  persona text,
  body text not null check (
    char_length(body) between 1 and 2000
    and (kind not in ('user','ask') or char_length(body) <= 500)
  ),
  created_at timestamptz not null default now(),
  check (kind in ('butler','system') or user_id is not null),
  check (recipient_id is null or (kind = 'user' and recipient_id <> user_id))
);
create index on public.messages (room_id, id desc);

create table public.images (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  path text not null,
  caption text,
  created_at timestamptz not null default now()
);

create table public.image_reactions (
  image_id uuid references public.images on delete cascade,
  user_id uuid references auth.users on delete cascade,
  emoji text not null,
  primary key (image_id, user_id, emoji)
);

create table public.image_comments (
  id bigint generated always as identity primary key,
  image_id uuid not null references public.images on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  body text not null check (char_length(body) <= 300),
  created_at timestamptz not null default now()
);

create table public.game_results (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.rooms on delete cascade,
  game_id text not null,
  result jsonb not null,
  created_at timestamptz not null default now()
);

-- scope = 'u:<user uuid>' or 'global'; persona = e.g. 'butler', 'trivia'
create table public.ai_usage (
  scope text not null,
  persona text not null,
  day date not null default current_date,
  count int not null default 0,
  primary key (scope, persona, day)
);

-- ========== HELPERS ==========
create or replace function public.is_room_member(rid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from room_members where room_id = rid and user_id = auth.uid()
  );
$$;

-- Failed room-key guesses, to slow down people trying keys at random. Only reachable through join_room().
create table public.join_attempts (
  user_id uuid not null,
  at timestamptz not null default now()
);
create index on public.join_attempts (user_id, at desc);

-- Normalizes and validates a custom key. Raises KEY_INVALID.
create or replace function public.clean_room_key(k text)
returns text language plpgsql immutable as $$
declare c text := upper(btrim(coalesce(k, '')));
begin
  if c !~ '^[A-Z0-9]+(-[A-Z0-9]+)*$' or char_length(c) < 8 or char_length(c) > 24 then
    raise exception 'KEY_INVALID';
  end if;
  return c;
end $$;

-- room_key null = random 6-character key; otherwise a custom key (8-24 letters, numbers, dashes).
create or replace function public.create_room(room_name text, room_key text default null)
returns public.rooms language plpgsql security definer set search_path = public as $$
declare r public.rooms; c text;
begin
  if room_key is null or btrim(room_key) = '' then
    loop
      c := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
      exit when not exists (select 1 from rooms where code = c);
    end loop;
  else
    c := public.clean_room_key(room_key);
    if exists (select 1 from rooms where code = c) then raise exception 'KEY_TAKEN'; end if;
  end if;
  insert into rooms (code, name, owner_id) values (c, room_name, auth.uid()) returning * into r;
  insert into room_members (room_id, user_id) values (r.id, auth.uid());
  return r;
end $$;

-- Owner changes the key. The old key and old invite links stop working.
create or replace function public.set_room_key(rid uuid, new_key text)
returns public.rooms language plpgsql security definer set search_path = public as $$
declare r public.rooms; c text := public.clean_room_key(new_key);
begin
  if not exists (select 1 from rooms where id = rid and owner_id = auth.uid()) then raise exception 'FORBIDDEN'; end if;
  if exists (select 1 from rooms where code = c and id <> rid) then raise exception 'KEY_TAKEN'; end if;
  update rooms set code = c where id = rid returning * into r;
  return r;
end $$;

-- Returns zero rows when the key does not exist (and counts the miss), so the miss can be recorded.
create or replace function public.join_room(room_code text)
returns setof public.rooms language plpgsql security definer set search_path = public as $$
declare r public.rooms;
begin
  delete from join_attempts where at < now() - interval '1 day';
  if (select count(*) from join_attempts where user_id = auth.uid() and at > now() - interval '10 minutes') >= 8 then
    raise exception 'TOO_MANY_ATTEMPTS';
  end if;
  select * into r from rooms where code = upper(btrim(room_code));
  if not found then
    insert into join_attempts (user_id) values (auth.uid());
    return;
  end if;
  if r.locked and not exists (select 1 from room_members where room_id = r.id and user_id = auth.uid()) then
    raise exception 'ROOM_LOCKED';
  end if;
  if not exists (select 1 from room_members where room_id = r.id and user_id = auth.uid())
     and (select count(*) from room_members where room_id = r.id) >= r.max_players then
    raise exception 'ROOM_FULL';
  end if;
  insert into room_members (room_id, user_id) values (r.id, auth.uid()) on conflict do nothing;
  return next r;
end $$;

-- Called by Edge Functions with the service role. Returns 'ok', 'user' (personal limit), 'global' (shared cap) or 'denied'.
create or replace function public.consume_ai_quota(p_user uuid, p_persona text, per_user_max int, global_max int)
returns text language plpgsql security definer set search_path = public as $$
declare g int; u int;
begin
  if p_user is null then return 'denied'; end if;
  insert into ai_usage (scope, persona, day, count) values ('global', 'all', current_date, 1)
    on conflict (scope, persona, day) do update set count = ai_usage.count + 1
    returning count into g;
  if g > global_max then
    update ai_usage set count = count - 1 where scope = 'global' and persona = 'all' and day = current_date;
    return 'global';
  end if;
  insert into ai_usage (scope, persona, day, count) values ('u:' || p_user, p_persona, current_date, 1)
    on conflict (scope, persona, day) do update set count = ai_usage.count + 1
    returning count into u;
  if u > per_user_max then
    update ai_usage set count = count - 1 where scope = 'u:' || p_user and persona = p_persona and day = current_date;
    update ai_usage set count = count - 1 where scope = 'global' and persona = 'all' and day = current_date;
    return 'user';
  end if;
  return 'ok';
end $$;
revoke execute on function public.consume_ai_quota(uuid, text, int, int) from public, anon, authenticated;
grant execute on function public.consume_ai_quota(uuid, text, int, int) to service_role;

-- ========== RLS ==========
alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.messages enable row level security;
alter table public.images enable row level security;
alter table public.image_reactions enable row level security;
alter table public.image_comments enable row level security;
alter table public.game_results enable row level security;
alter table public.ai_usage enable row level security;
alter table public.join_attempts enable row level security; -- no policies: only join_room() touches it

create policy "profiles read own or roommates" on public.profiles for select to authenticated
  using (id = auth.uid() or exists (
    select 1 from room_members a join room_members b on a.room_id = b.room_id
    where a.user_id = auth.uid() and b.user_id = profiles.id));
create policy "profiles insert own" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "profiles update own" on public.profiles for update to authenticated using (id = auth.uid());

create policy "rooms read members" on public.rooms for select to authenticated using (public.is_room_member(id));
create policy "rooms update owner" on public.rooms for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid()
    and max_players >= (select count(*) from public.room_members m where m.room_id = rooms.id));
create policy "rooms delete owner" on public.rooms for delete to authenticated using (owner_id = auth.uid());

create policy "members read" on public.room_members for select to authenticated using (public.is_room_member(room_id));
-- Members can leave; the room owner can also remove others (but the owner row itself stays until the room is deleted).
create policy "members leave or kicked" on public.room_members for delete to authenticated
  using (
    (user_id = auth.uid() and not exists (select 1 from public.rooms r where r.id = room_id and r.owner_id = auth.uid()))
    or (user_id <> auth.uid() and exists (select 1 from public.rooms r where r.id = room_id and r.owner_id = auth.uid()))
  );

create policy "messages read" on public.messages for select to authenticated
  using (public.is_room_member(room_id)
    and (recipient_id is null or recipient_id = auth.uid() or user_id = auth.uid()));
create policy "messages insert" on public.messages for insert to authenticated
  with check (
    user_id = auth.uid()
    and kind in ('user','ask')
    and public.is_room_member(room_id)
    and (recipient_id is null or exists (
      select 1 from public.room_members rm
      where rm.room_id = messages.room_id and rm.user_id = messages.recipient_id)));

create policy "images read" on public.images for select to authenticated using (public.is_room_member(room_id));
create policy "images insert" on public.images for insert to authenticated
  with check (user_id = auth.uid() and public.is_room_member(room_id)
    -- at most 300 photos per room, to protect the free storage allowance
    and (select count(*) from public.images i where i.room_id = images.room_id) < 300);
create policy "images delete own or owner" on public.images for delete to authenticated
  using (user_id = auth.uid() or exists (select 1 from public.rooms r where r.id = room_id and r.owner_id = auth.uid()));

create policy "reactions read" on public.image_reactions for select to authenticated
  using (exists (select 1 from images i where i.id = image_id and public.is_room_member(i.room_id)));
create policy "reactions write" on public.image_reactions for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from images i where i.id = image_id and public.is_room_member(i.room_id)));
create policy "reactions delete own" on public.image_reactions for delete to authenticated using (user_id = auth.uid());

create policy "comments read" on public.image_comments for select to authenticated
  using (exists (select 1 from images i where i.id = image_id and public.is_room_member(i.room_id)));
create policy "comments write" on public.image_comments for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from images i where i.id = image_id and public.is_room_member(i.room_id)));
create policy "comments delete own" on public.image_comments for delete to authenticated using (user_id = auth.uid());

create policy "results read" on public.game_results for select to authenticated using (public.is_room_member(room_id));
create policy "results insert" on public.game_results for insert to authenticated with check (public.is_room_member(room_id));

-- ai_usage: no policies, only reachable through consume_ai_quota()

-- ========== REALTIME (private channels named "room:<uuid>") ==========
create policy "room channel read" on realtime.messages for select to authenticated
  using (public.is_room_member(split_part((select realtime.topic()), ':', 2)::uuid));
create policy "room channel write" on realtime.messages for insert to authenticated
  with check (public.is_room_member(split_part((select realtime.topic()), ':', 2)::uuid));

-- ========== STORAGE (path: <room_id>/<user_id>/<file>) ==========
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('room-images', 'room-images', false, 5242880, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict do nothing;

create policy "room images read" on storage.objects for select to authenticated
  using (bucket_id = 'room-images' and public.is_room_member(((storage.foldername(name))[1])::uuid));
create policy "room images upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'room-images'
    and public.is_room_member(((storage.foldername(name))[1])::uuid)
    and (storage.foldername(name))[2] = auth.uid()::text);
create policy "room images delete own or owner" on storage.objects for delete to authenticated
  using (bucket_id = 'room-images' and (
    (storage.foldername(name))[2] = auth.uid()::text
    or exists (select 1 from public.rooms r where r.id = ((storage.foldername(name))[1])::uuid and r.owner_id = auth.uid())));

-- messages are not published to postgres_changes: clients get a tiny broadcast ping and fetch newer ids.

-- ========== GALLERY EXTRAS: photo of the day, albums, tags ==========
-- One chosen photo per room per day (the app picks one automatically when nobody has chosen).
create table public.room_daily_photos (
  room_id uuid not null references public.rooms on delete cascade,
  day date not null,
  image_id uuid not null references public.images on delete cascade,
  set_by uuid not null references auth.users on delete cascade,
  primary key (room_id, day)
);

create table public.albums (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  created_by uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now()
);
create table public.album_images (
  album_id uuid not null references public.albums on delete cascade,
  image_id uuid not null references public.images on delete cascade,
  primary key (album_id, image_id)
);

create table public.image_tags (
  image_id uuid not null references public.images on delete cascade,
  user_id uuid not null references auth.users on delete cascade,   -- the tagged friend
  tagged_by uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (image_id, user_id)
);

alter table public.room_daily_photos enable row level security;
alter table public.albums enable row level security;
alter table public.album_images enable row level security;
alter table public.image_tags enable row level security;

create policy "daily read" on public.room_daily_photos for select to authenticated using (public.is_room_member(room_id));
create policy "daily insert" on public.room_daily_photos for insert to authenticated
  with check (set_by = auth.uid() and public.is_room_member(room_id)
    and exists (select 1 from public.images i where i.id = image_id and i.room_id = room_daily_photos.room_id));
create policy "daily update" on public.room_daily_photos for update to authenticated
  using (public.is_room_member(room_id))
  with check (set_by = auth.uid() and public.is_room_member(room_id)
    and exists (select 1 from public.images i where i.id = image_id and i.room_id = room_daily_photos.room_id));

create policy "albums read" on public.albums for select to authenticated using (public.is_room_member(room_id));
create policy "albums insert" on public.albums for insert to authenticated
  with check (created_by = auth.uid() and public.is_room_member(room_id)
    and (select count(*) from public.albums a where a.room_id = albums.room_id) < 20);  -- at most 20 albums per room
create policy "albums delete creator or owner" on public.albums for delete to authenticated
  using (created_by = auth.uid()
    or exists (select 1 from public.rooms r where r.id = albums.room_id and r.owner_id = auth.uid()));

create policy "album images read" on public.album_images for select to authenticated
  using (exists (select 1 from public.albums a where a.id = album_id and public.is_room_member(a.room_id)));
-- Any member can add or remove photos; the photo must belong to the same room as the album.
create policy "album images insert" on public.album_images for insert to authenticated
  with check (exists (select 1 from public.albums a join public.images i on i.room_id = a.room_id
    where a.id = album_images.album_id and i.id = album_images.image_id and public.is_room_member(a.room_id)));
create policy "album images delete" on public.album_images for delete to authenticated
  using (exists (select 1 from public.albums a where a.id = album_id and public.is_room_member(a.room_id)));

create policy "tags read" on public.image_tags for select to authenticated
  using (exists (select 1 from public.images i where i.id = image_id and public.is_room_member(i.room_id)));
-- Anyone in the room can tag a member of the same room.
create policy "tags insert" on public.image_tags for insert to authenticated
  with check (tagged_by = auth.uid() and exists (
    select 1 from public.images i join public.room_members m on m.room_id = i.room_id and m.user_id = image_tags.user_id
    where i.id = image_tags.image_id and public.is_room_member(i.room_id)));
-- Remove a tag: whoever added it, the tagged person, or the room owner.
create policy "tags delete" on public.image_tags for delete to authenticated
  using (tagged_by = auth.uid() or user_id = auth.uid()
    or exists (select 1 from public.images i join public.rooms r on r.id = i.room_id
      where i.id = image_id and r.owner_id = auth.uid()));
