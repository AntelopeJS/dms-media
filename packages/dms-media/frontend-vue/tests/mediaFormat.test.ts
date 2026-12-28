import { expect, it, vi } from "vitest";
import { inBrowserApp } from "./fixtures/serverRender";
import { useMediaFormat } from "../app/composables/useMediaFormat";

it("moves to the next unit a size that rounds up to 1,000", () => {
  vi.stubGlobal("useRegionalFormat", () => ({
    formatNumber: (value: number, options: Intl.NumberFormatOptions) =>
      new Intl.NumberFormat("en-GB", options).format(value),
  }));
  const { result: format } = inBrowserApp(useMediaFormat);
  expect(
    [999_499, 999_500, 999_500_000].map((bytes) => format.formatBytes(bytes)),
  ).toEqual([
    "dms_media.units.kb 999",
    "dms_media.units.mb 1",
    "dms_media.units.gb 1",
  ]);
});
