import { expect, it, vi } from "vitest";
import { mediaFile } from "./fixtures/mediaFile";
import { inBrowserApp } from "./fixtures/serverRender";
import { useMediaPreviews } from "../app/composables/useMediaPreviews";

it("reads the thumbnails after the first 200 when the first read fails", async () => {
  let hasFailed = false;
  const { result: previews } = inBrowserApp(useMediaPreviews, ({ query }) => {
    if (!hasFailed) {
      hasFailed = true;
      throw new Error("502");
    }
    return {
      previews: Object.fromEntries(
        String(query.ids)
          .split(",")
          .map((id) => [id, `https://media.test/${id}`]),
      ),
    };
  });
  previews.request(
    Array.from({ length: 201 }, (_, index) => mediaFile({ id: `f${index}` })),
  );
  await vi.waitFor(() =>
    expect(previews.previewOf("f200")).toBe("https://media.test/f200"),
  );
});
