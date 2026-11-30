import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(
  // Placeholders let the UI-only /demo page load with no backend configured.
  import.meta.env.VITE_SUPABASE_URL || 'http://127.0.0.1:54321',
  import.meta.env.VITE_SUPABASE_ANON_KEY || 'demo-no-backend',
  { auth: { persistSession: true, autoRefreshToken: true } }
);
