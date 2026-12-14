// FLUX.2 [klein] 4B on Cloudflare Workers AI. Free: 10,000 neurons a day on a Workers Free plan, about 31 neurons per 512 px image.
export const CHIBI_MODEL = '@cf/black-forest-labs/flux-2-klein-4b';

export const CHIBI_PROMPT =
  'Redraw the person in the reference image as a cute chibi anime character: oversized head, tiny body, big glossy eyes, ' +
  'soft pastel colours, clean outlines, gentle shading. Keep the same hairstyle, hair colour, glasses, clothes and expression. ' +
  'Head and shoulders centred, plain soft pastel background, no text.';
