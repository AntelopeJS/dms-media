import { expect, it, vi } from "vitest";
import { mediaFile } from "./fixtures/mediaFile";
import { inBrowserApp } from "./fixtures/serverRender";
import { useMediaPreviews } from "../app/composables/useMediaPreviews";

it("keeps the newer thumbnail when an older read answers last", async () => {
  const answers: ((url: string) => void)[] = [];
  const { result: previews } = inBrowserApp(
    useMediaPreviews,
    () =>
      new Promise((resolve) =>
        answers.push((url) => resolve({ previews: { edited: url } })),
      ),
  );
  previews.request([mediaFile({ id: "edited", updatedAt: "v1" })]);
  await vi.waitFor(() => expect(answers).toHaveLength(1));
  previews.request([mediaFile({ id: "edited", updatedAt: "v2" })]);
  await vi.waitFor(() => expect(answers).toHaveLength(2));
  answers[1]?.("https://media.test/v2");
  await vi.waitFor(() =>
    expect(previews.previewOf("edited")).toBe("https://media.test/v2"),
  );
  answers[0]?.("https://media.test/v1");
  await new Promise((resolve) => setTimeout(resolve));
  expect(previews.previewOf("edited")).toBe("https://media.test/v2");
});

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
