import { randomBytes } from "node:crypto";
import sharp from "sharp";

/** A solid red PNG of the given size. */
export function solidPng(width: number, height: number): Promise<Buffer> {
  return sharp({
    create: { width, height, channels: 3, background: { r: 255, g: 0, b: 0 } },
  })
    .png()
    .toBuffer();
}

/** A PNG of random pixels, 1 MB that no format compresses. */
export function noisePng(): Promise<Buffer> {
  const side = 600;
  return sharp(randomBytes(side * side * 3), {
    raw: { width: side, height: side, channels: 3 },
  })
    .png()
    .toBuffer();
}
