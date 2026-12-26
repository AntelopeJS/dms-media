import { createHash } from "node:crypto";
import { isActiveContent } from "./routes/media/delivery-headers";

export type PresetFit = "cover" | "contain" | "inside";

export type PresetFormat = "webp" | "jpeg" | "png" | "avif";

export interface MediaPresetConfig {
  id: string;
  width?: number;
  height?: number;
  fit?: PresetFit;
  format?: PresetFormat;
  quality?: number;
}

const CACHE_KEY_HASH_LENGTH = 8;
/**
 * Bumped whenever the rendering pipeline changes its output (EXIF
 * orientation, vector density, animation), so derivatives rendered by an
 * older pipeline get a new cache key and are re-rendered on next request.
 */
const DERIVATIVE_RENDERER_VERSION = 2;

export const SVG_MIMETYPE = "image/svg+xml";
export const RASTERIZED_SVG_FORMAT: PresetFormat = "png";

export const DEFAULT_PRESETS: MediaPresetConfig[] = [
  {
    id: "thumb",
    width: 300,
    height: 300,
    fit: "cover",
    format: "webp",
    quality: 80,
  },
  {
    id: "preview",
    width: 1600,
    fit: "inside",
    format: "webp",
    quality: 82,
  },
];

export function presetCacheKey(preset: MediaPresetConfig): string {
  const signature = JSON.stringify({
    renderer: DERIVATIVE_RENDERER_VERSION,
    width: preset.width,
    height: preset.height,
    fit: preset.fit,
    format: preset.format,
    quality: preset.quality,
  });
  const hash = createHash("sha1")
    .update(signature)
    .digest("hex")
    .slice(0, CACHE_KEY_HASH_LENGTH);
  return `${preset.id}.${hash}`;
}

export function presetMimetype(
  preset: MediaPresetConfig,
  sourceMimetype: string,
): string {
  if (preset.format) return `image/${preset.format}`;
  if (isActiveContent(sourceMimetype)) return `image/${RASTERIZED_SVG_FORMAT}`;
  return sourceMimetype;
}
