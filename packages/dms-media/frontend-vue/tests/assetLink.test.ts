import { expect, it, vi } from "vitest";
import { mediaFile } from "./fixtures/mediaFile";
import { inBrowserApp } from "./fixtures/serverRender";
import { useAssetLink } from "../app/composables/useAssetLink";

it("gives the link to copy by hand where the browser has no clipboard, as on plain http", async () => {
  vi.stubGlobal("navigator", {});
  const add = vi.fn();
  vi.stubGlobal("useToast", () => ({ add }));
  const { result: link } = inBrowserApp(useAssetLink, () => ({
    origin: "http://dms.test",
  }));
  await link.copyLink(mediaFile({ url: "/media/a/a.png" }));
  expect(add).toHaveBeenCalledWith(
    expect.objectContaining({
      title: "dms_media.asset_link.copy_failed",
      description: "http://dms.test/media/a/a.png",
    }),
  );
});
