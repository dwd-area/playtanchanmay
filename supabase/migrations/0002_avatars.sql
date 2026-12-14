-- Selfie avatars. One small image per person, in <user_id>/<timestamp>.webp inside a private bucket.
-- Only the owner can write. Anyone who shares a room with the owner can read (through signed links).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 204800, array['image/webp','image/png'])
on conflict do nothing;

-- True when the signed-in user and `other` are members of at least one common room.
create or replace function public.shares_room_with(other uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from room_members a
    join room_members b on b.room_id = a.room_id
    where a.user_id = auth.uid() and b.user_id = other
  );
$$;

create policy "avatars read" on storage.objects for select to authenticated
  using (
    bucket_id = 'avatars'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or (
        (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
        and public.shares_room_with(((storage.foldername(name))[1])::uuid)
      )
    )
  );

create policy "avatars insert own" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "avatars delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
