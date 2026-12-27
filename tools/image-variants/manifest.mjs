// Single source of truth for the responsive image variants the site ships.
//
// Only the images actually referenced by the homepage are listed: the six genus
// thumbnails, plus the anatomy plates. The header logo is an SVG and needs none. The full-resolution
// originals stay untouched — `/generi/[slug]` and `/specie/[slug]` hand them to
// ImageLightbox, which renders them at max-h-[90vh], so they are correctly
// sized for that use and must not be downscaled in place.

/** @typedef {{ src: string, widths: number[], quality: number }} Entry */

const GENERA = ['lasius', 'temnothorax', 'camponotus', 'messor', 'strumigenys', 'tetramorium'];

/** @type {Entry[]} */
export const MANIFEST = [
  // Both homepage grids (hero mobile strip and "Generi in evidenza") use the same
  // six files with the same `sizes`, so the browser picks one candidate per genus
  // and fetches it once. Widths cover 122-389 CSS px across breakpoints at DPR 1-3.
  ...GENERA.map((g) => ({
    src: `images/genera/${g}/head.webp`,
    widths: [256, 384, 640, 960],
    quality: 72,
  })),

  // The three anatomy plates, the only anatomy images fetched on page load —
  // the 31 highlighted variants are click-time and never touch the score.
  // Quality 82 rather than 72: these are line drawings with lettered captions,
  // where WebP artefacts show up on thin strokes and small type.
  //
  // Rendered widths: the profile plate spans the plates column (343 CSS px at a
  // 375px viewport, ~653 px on desktop); head and profile_2 share a two-column
  // grid inside it, so roughly half that. The ladders cover up to DPR 3.
  { src: 'images/anatomy/profile.webp', widths: [384, 640, 1024, 1440], quality: 82 },
  { src: 'images/anatomy/head-view.webp', widths: [256, 384, 640, 1024], quality: 82 },
  { src: 'images/anatomy/profile_2.webp', widths: [256, 384, 640, 1024], quality: 82 },
];

/** Variant path for a source: `a/b/head.webp` + 384 -> `a/b/head-384.webp`. */
export function variantPath(src, width) {
  const dot = src.lastIndexOf('.');
  return `${src.slice(0, dot)}-${width}${src.slice(dot)}`;
}

/**
 * Raster files derived from the brand SVGs in public/images/brand/, which are the
 * masters: the full mark (`marchio*.svg`) and the icon, a harvester ant's head
 * holding the seed that is also the apostrophe of "d'Italia".
 *
 * The icon exists in three levels of detail, because one drawing cannot serve both
 * 512px and 16px: `icona` from 96px up, `icona-32` for 32-48px, `icona-16` below.
 * `icona-piena` has square corners (iOS rounds them itself) and `icona-maskable`
 * keeps the drawing inside the safe zone that Android may crop to.
 *
 * These write over existing files: they are generated deliverables.
 * PNG icons are palette-compressed; icon-192x192.png is fetched at HIGH priority on
 * every page load (the browser resolves it from the manifest), so weight matters.
 */
/** @type {{ src: string, out: string, width: number, height: number, colours?: number, pad?: number }[]} */
export const BRAND_RASTERS = [
  { src: 'icona.svg', out: 'icon-192x192.png', width: 192, height: 192, colours: 128 },
  { src: 'icona.svg', out: 'icon-512x512.png', width: 512, height: 512, colours: 128 },
  { src: 'icona-maskable.svg', out: 'icon-maskable-512x512.png', width: 512, height: 512, colours: 128 },
  { src: 'icona-piena.svg', out: 'apple-touch-icon.png', width: 180, height: 180, colours: 128 },
  { src: 'icona-32.svg', out: 'favicon-48x48.png', width: 48, height: 48, colours: 128 },
  { src: 'icona-32.svg', out: 'favicon-32x32.png', width: 32, height: 32, colours: 128 },
  { src: 'icona-16.svg', out: 'favicon-16x16.png', width: 16, height: 16, colours: 128 },
  { src: 'anteprima-social.svg', out: 'images/og-default.png', width: 1200, height: 630, colours: 128 },
  // `hero:` placeholder of the test posts under src/content/.
  { src: 'marchio.svg', out: 'images/brand/logo.webp', width: 1200, height: 675, pad: 100 },
];

/** PNGs packed into favicon.ico, for the clients that request it by name. */
export const ICO_SOURCES = ['favicon-16x16.png', 'favicon-32x32.png', 'favicon-48x48.png'];
