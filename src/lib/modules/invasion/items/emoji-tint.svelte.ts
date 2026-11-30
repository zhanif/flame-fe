import type { InvasionEmoji } from '$lib/api/endpoints';

// A rarity's rank is only a letter, so the color it is written in comes from the emoji the guild gave
// it: the most common opaque pixel wins, lifted into the band that stays readable on a dark row.
// Reading the emoji needs one canvas pass per emoji (Discord's CDN sends CORS headers); until that
// lands, and for a rank stored as a plain character, there is no tint and the caller keeps its own.
const SIZE = 64;
const MIN_LIGHTNESS = 0.58;
const MAX_LIGHTNESS = 0.82;
const DISCORD_EMOJI = /^<(a?):(\w+):(\d+)>$/;

let tints = $state<Record<string, string>>({});
const requested = new Set<string>();

const channel = (value: number) =>
  Math.round(Math.min(Math.max(value, 0), 255))
    .toString(16)
    .padStart(2, '0');
const hex = (r: number, g: number, b: number) => `#${channel(r)}${channel(g)}${channel(b)}`;

// White and black are washed out on the row, so a too-dark color is mixed toward white and a too-light
// one is scaled down; both keep the hue the emoji actually has.
function readable(r: number, g: number, b: number): string {
  const lightness = (Math.max(r, g, b) + Math.min(r, g, b)) / 510;
  if (lightness < MIN_LIGHTNESS) {
    const mix = (MIN_LIGHTNESS - lightness) / (1 - lightness);
    return hex(r + (255 - r) * mix, g + (255 - g) * mix, b + (255 - b) * mix);
  }
  if (lightness > MAX_LIGHTNESS) {
    const scale = MAX_LIGHTNESS / lightness;
    return hex(r * scale, g * scale, b * scale);
  }
  return hex(r, g, b);
}

// The color that covers the most pixels, counted in 16-step buckets so a shaded emoji still lands on
// one answer, then averaged back so it is not snapped to the bucket's corner.
function dominant(pixels: Uint8ClampedArray): string | null {
  const buckets = new Map<number, { count: number; r: number; g: number; b: number }>();
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 128) continue;
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    const lightness = (Math.max(r, g, b) + Math.min(r, g, b)) / 510;
    if (lightness < 0.1 || lightness > 0.94) continue;
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.count += 1;
      bucket.r += r;
      bucket.g += g;
      bucket.b += b;
    } else {
      buckets.set(key, { count: 1, r, g, b });
    }
  }
  let best: { count: number; r: number; g: number; b: number } | null = null;
  for (const bucket of buckets.values()) if (!best || bucket.count > best.count) best = bucket;
  return best ? readable(best.r / best.count, best.g / best.count, best.b / best.count) : null;
}

function sample(url: string): Promise<string | null> {
  return new Promise(resolve => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = SIZE;
      canvas.height = SIZE;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) return resolve(null);
      context.drawImage(image, 0, 0, SIZE, SIZE);
      try {
        resolve(dominant(context.getImageData(0, 0, SIZE, SIZE).data));
      } catch {
        resolve(null);
      }
    };
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

/** The color the emoji is drawn in, or nothing while it is still being read. */
export function emojiTint(emoji: Pick<InvasionEmoji, 'raw' | 'discord'> | null | undefined): string | undefined {
  const id = DISCORD_EMOJI.exec(emoji?.discord?.trim() ?? '')?.[3];
  if (!id) return undefined;
  const tint = tints[id];
  if (tint) return tint;
  if (!requested.has(id)) {
    requested.add(id);
    void sample(`https://cdn.discordapp.com/emojis/${id}.png?size=${SIZE}`).then(color => {
      if (color) tints = { ...tints, [id]: color };
    });
  }
  return undefined;
}
