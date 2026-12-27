import { createServer } from "node:http";
import { expect, it, onTestFinished, vi } from "vitest";
import { z } from "zod";
import { $fetch } from "#dms/frontend-module";
import { inBrowserApp } from "./fixtures/serverRender";
import { useMediaApi } from "../app/composables/useMediaApi";

it("gives the server's reason when a zip is refused, and the file when it is not", async () => {
  const server = createServer((request, response) => {
    const isRefused = request.url?.includes("/folders/");
    response.writeHead(isRefused ? 413 : 200, {
      "content-type": isRefused ? "application/json" : "application/zip",
    });
    response.end(isRefused ? '{"message":"$zip_too_large"}' : "PK");
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  onTestFinished(() => void server.close());
  const { port } = z.object({ port: z.number() }).parse(server.address());
  vi.stubGlobal("useAuthFetch", () => ({
    $authFetch: $fetch.create({ baseURL: `http://127.0.0.1:${port}` }),
  }));
  const refused = inBrowserApp(() => useMediaApi().zipFolder("folder"));
  await expect(refused.result).rejects.toMatchObject({
    data: { message: "$zip_too_large" },
  });
  const zip = await inBrowserApp(() => useMediaApi().zip(["a"])).result;
  expect(await zip.text()).toBe("PK");
});
