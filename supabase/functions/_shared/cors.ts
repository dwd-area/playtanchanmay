// In production set the function secret ALLOWED_ORIGIN to your site, e.g. https://myapp.pages.dev (no trailing slash).
// Without it any website may call the functions (fine for local development).
export const cors = {
  'Access-Control-Allow-Origin': Deno.env.get('ALLOWED_ORIGIN') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  Vary: 'Origin',
};
