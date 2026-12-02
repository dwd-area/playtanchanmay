import { createClient } from 'jsr:@supabase/supabase-js@2';

// Deletes rooms whose owner scheduled deletion (rooms.delete_after has passed): photos in Storage first, then the room row
// (everything else cascades). Called once a day by .github/workflows/purge.yml with the secret in PURGE_SECRET.
Deno.serve(async (req) => {
  const secret = Deno.env.get('PURGE_SECRET');
  if (!secret || req.headers.get('x-purge-secret') !== secret) return new Response('forbidden', { status: 403 });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: rooms, error } = await admin.from('rooms').select('id').not('delete_after', 'is', null).lt('delete_after', new Date().toISOString());
  if (error) return new Response(error.message, { status: 500 });

  let purged = 0;
  for (const r of rooms ?? []) {
    const { data: imgs } = await admin.from('images').select('path').eq('room_id', r.id);
    const paths = (imgs ?? []).flatMap((i) => [i.path as string, (i.path as string).replace(/\.jpg$/, '_t.jpg')]);
    let ok = true;
    for (let i = 0; i < paths.length; i += 100) {
      const { error: e } = await admin.storage.from('room-images').remove(paths.slice(i, i + 100));
      if (e) ok = false;
    }
    if (!ok) continue; // keep the room so the next run retries; never orphan files
    const { error: e } = await admin.from('rooms').delete().eq('id', r.id);
    if (!e) purged++;
  }
  return new Response(JSON.stringify({ purged }), { headers: { 'Content-Type': 'application/json' } });
});
