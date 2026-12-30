import { expect } from "chai";
import sharp from "sharp";
import { cropToPixels, renderTransform } from "../../transform";
import { probeImage } from "../../upload-checks";

const DIMENSIONS = { width: 100, height: 100 };
const EXIF_ROTATED_RIGHT = 6;

async function orientedJpeg(width: number, height: number): Promise<Buffer> {
  return sharp({
    create: { width, height, channels: 3, background: "#808080" },
  })
    .jpeg()
    .withMetadata({ orientation: EXIF_ROTATED_RIGHT })
    .toBuffer();
}

describe("[unit] transform — cropToPixels", () => {
  it("keeps a full-frame crop at the image bounds", () => {
    const region = cropToPixels(
      { x: 0, y: 0, width: 1, height: 1 },
      DIMENSIONS,
    );
    expect(region).to.deep.equal({
      left: 0,
      top: 0,
      width: 100,
      height: 100,
    });
  });

  it("never yields a zero-size region for a tiny crop at the bottom edge", () => {
    const region = cropToPixels(
      { x: 0, y: 0.999, width: 1, height: 0.001 },
      DIMENSIONS,
    );
    expect(region.height).to.be.greaterThan(0);
    expect(region.top + region.height).to.be.at.most(DIMENSIONS.height);
  });

  it("keeps the region inside the frame for a mid crop", () => {
    const region = cropToPixels(
      { x: 0.25, y: 0.25, width: 0.5, height: 0.5 },
      DIMENSIONS,
    );
    expect(region).to.deep.equal({
      left: 25,
      top: 25,
      width: 50,
      height: 50,
    });
  });
});

describe("[unit] transform — EXIF orientation", () => {
  it("crops using displayed dimensions after EXIF auto-orientation", async () => {
    const source = await orientedJpeg(40, 20);
    const cropped = await renderTransform(source, {
      crop: { x: 0.5, y: 0, width: 0.5, height: 1 },
    });
    const metadata = await sharp(cropped).metadata();
    expect(metadata.width).to.equal(10);
    expect(metadata.height).to.equal(40);
  });

  it("probes the displayed dimensions of an EXIF-rotated image", async () => {
    const source = await orientedJpeg(40, 20);
    const probed = await probeImage(
      () => Promise.resolve(source),
      "image/jpeg",
      source.byteLength,
    );
    expect(probed).to.deep.equal({ width: 20, height: 40, format: "jpeg" });
  });
});
