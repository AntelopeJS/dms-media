import { afterEach, expect, it, vi } from "vitest";
import { useAssetContent } from "../app/composables/useAssetContent";
import { isTextAsset } from "../app/utils/mediaFiles";

const CHUNK_BYTES = 50_000;
const PREVIEW_BYTES = 64_000;
const NOTES = {
  id: "notes",
  mimetype: "text/plain",
  typeGroup: "document",
} as const;

function serve(body: ReadableStream<Uint8Array>): void {
  vi.stubGlobal("useMediaApi", () => ({
    readUrl: () => Promise.resolve({ url: "https://storage.test/notes" }),
  }));
  vi.stubGlobal("isImageAsset", () => false);
  vi.stubGlobal("isFramedAsset", () => false);
  vi.stubGlobal("isTextAsset", isTextAsset);
  vi.stubGlobal("fetch", () => Promise.resolve(new Response(body)));
}

afterEach(() => vi.unstubAllGlobals());

it("stops downloading a long text file after its preview", async () => {
  let sent = 0;
  const cancelled = vi.fn();
  serve(
    new ReadableStream({
      pull(controller) {
        sent += CHUNK_BYTES;
        if (sent > 100 * CHUNK_BYTES) controller.close();
        else controller.enqueue(new Uint8Array(CHUNK_BYTES).fill(97));
      },
      cancel: cancelled,
    }),
  );
  const { text, isTruncated } = await useAssetContent().load(NOTES);
  expect(text).toBe("a".repeat(PREVIEW_BYTES));
  expect(isTruncated).toBe(true);
  expect(cancelled).toHaveBeenCalledOnce();
  expect(sent).toBeLessThan(5 * CHUNK_BYTES);
});

it("shows a text file of exactly the preview's size whole", async () => {
  serve(new Blob(["b".repeat(PREVIEW_BYTES)]).stream());
  const { text, isTruncated } = await useAssetContent().load(NOTES);
  expect(text).toBe("b".repeat(PREVIEW_BYTES));
  expect(isTruncated).toBe(false);
});
