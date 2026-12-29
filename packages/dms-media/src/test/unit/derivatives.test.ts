import { expect } from "chai";
import {
  derivativeFilename,
  partitionDerivatives,
  transformImage,
  UnreadableImageError,
} from "../../derivatives";
import { presetCacheKey, presetMimetype } from "../../presets";
import { asset } from "./library/fixtures";

const THUMB_PRESET = {
  id: "thumb",
  width: 300,
  height: 300,
  fit: "cover" as const,
  format: "webp" as const,
  quality: 80,
};

describe("[unit] derivatives — partitionDerivatives", () => {
  it("keeps derivatives whose cache key matches a configured preset", () => {
    const cacheKey = presetCacheKey(THUMB_PRESET);
    const { fresh, stale } = partitionDerivatives(
      { [cacheKey]: "media-derivatives/a/thumb.webp" },
      [THUMB_PRESET],
    );
    expect(fresh).to.deep.equal({
      [cacheKey]: "media-derivatives/a/thumb.webp",
    });
    expect(stale).to.deep.equal({});
  });

  it("marks derivatives stale when the preset config changed", () => {
    const oldKey = presetCacheKey({ ...THUMB_PRESET, quality: 60 });
    const { fresh, stale } = partitionDerivatives(
      { [oldKey]: "media-derivatives/a/old.webp" },
      [THUMB_PRESET],
    );
    expect(fresh).to.deep.equal({});
    expect(stale).to.deep.equal({ [oldKey]: "media-derivatives/a/old.webp" });
  });

  it("marks derivatives stale when their preset was removed", () => {
    const removedKey = presetCacheKey({ ...THUMB_PRESET, id: "gone" });
    const { stale } = partitionDerivatives(
      { [removedKey]: "media-derivatives/a/gone.webp" },
      [THUMB_PRESET],
    );
    expect(Object.keys(stale)).to.have.length(1);
  });

  it("changes the cache key whenever any preset parameter changes", () => {
    const base = presetCacheKey(THUMB_PRESET);
    expect(presetCacheKey({ ...THUMB_PRESET, width: 301 })).to.not.equal(base);
    expect(presetCacheKey({ ...THUMB_PRESET, height: 301 })).to.not.equal(base);
    expect(presetCacheKey({ ...THUMB_PRESET, fit: "inside" })).to.not.equal(
      base,
    );
    expect(presetCacheKey({ ...THUMB_PRESET, format: "jpeg" })).to.not.equal(
      base,
    );
    expect(presetCacheKey({ ...THUMB_PRESET, quality: 79 })).to.not.equal(base);
    expect(presetCacheKey({ ...THUMB_PRESET })).to.equal(base);
  });
});

describe("[unit] derivatives — a size without a format", () => {
  for (const mimetype of [
    "image/svg+xml",
    "image/SVG+XML; charset=utf-8",
    "image/png, image/svg+xml",
  ]) {
    it(`is the PNG it renders for a file stored as ${mimetype}`, () => {
      expect(presetMimetype({ id: "full" }, mimetype)).to.equal("image/png");
    });
  }

  it("is named with the file's extension, or its type's when the name has none", () => {
    const names = ["photo.final.JPG", "photo", "photo."].map((name) =>
      derivativeFilename(asset("a", { name }), { id: "full" }),
    );
    expect(names).to.deep.equal([
      "photo.final-full.JPG",
      "photo-full.jpeg",
      "photo.-full.jpeg",
    ]);
  });

  it("keeps the type of a photo", () => {
    expect(presetMimetype({ id: "full" }, "image/jpeg")).to.equal("image/jpeg");
  });
});

describe("[unit] derivatives — decoding limits", () => {
  it("refuses a source past the pixel limit instead of rasterizing it", async () => {
    const huge = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="20000" height="20000"><rect width="100%" height="100%"/></svg>',
    );
    const error = await transformImage(huge, THUMB_PRESET).catch(
      (cause: unknown) => cause,
    );
    expect(error).to.be.instanceOf(UnreadableImageError);
  });
});
