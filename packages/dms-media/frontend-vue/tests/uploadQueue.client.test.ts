import { expect, it, vi } from "vitest";
import { inBrowserApp } from "./fixtures/serverRender";
import { answerUpload, droppedFiles, stubStorage } from "./fixtures/uploads";
import { useUploadQueue } from "../app/composables/useUploadQueue";

it("sends nothing for the files still waiting when the rest is cancelled", async () => {
  const puts = stubStorage();
  const { result: queue, reads } = inBrowserApp(useUploadQueue, answerUpload);
  const presigns = () => reads().filter((read) => read.endsWith("/presign"));
  queue.enqueue(droppedFiles("1.txt", "2.txt", "3.txt", "4.txt"), {
    folderId: "folder",
    folderName: "Folder",
  });
  await vi.waitFor(() => expect(puts).toHaveLength(2));
  queue.cancelRemaining();
  await vi.waitFor(() =>
    expect(reads().filter((read) => read.endsWith("/abort"))).toHaveLength(2),
  );
  expect(presigns()).toHaveLength(2);
  expect(queue.items.value.map((item) => item.status)).toEqual(
    Array.from({ length: 4 }, () => "cancelled"),
  );
});
