import { vi } from "vitest";
import { mediaFile } from "./mediaFile";
import type { Backend } from "./serverRender";

/** A PUT to the storage, which the test ends with `onload`. */
class StoragePut {
  static readonly sent: StoragePut[] = [];
  readonly upload = {};
  readonly status = 200;
  onload: () => void = () => undefined;
  onabort: () => void = () => undefined;
  open(): void {}
  setRequestHeader(): void {}
  send(): void {
    StoragePut.sent.push(this);
  }
  abort(): void {
    this.onabort();
  }
}

/** The PUTs the uploads of a test send, in order, none answered by itself. */
export function stubStorage(): StoragePut[] {
  vi.stubGlobal("XMLHttpRequest", StoragePut);
  StoragePut.sent.length = 0;
  return StoragePut.sent;
}

/** Small text files of these names, as a drop gives them. */
export const droppedFiles = (...names: string[]): File[] =>
  names.map((name) => new File(["text"], name, { type: "text/plain" }));

/** The upload routes: every name is free, and a confirmed file's id is its name. */
export const answerUpload: Backend = ({ url, body }) => {
  if (url.endsWith("/names")) return { names: [] };
  if (url.endsWith("/presign"))
    return {
      resourceKey: "key",
      uploadUrl: "https://storage.test",
      headers: {},
    };
  if (!url.endsWith("/confirm") || !body || !("filename" in body)) return {};
  const name = String(body.filename);
  return {
    asset: mediaFile({
      id: name,
      name,
      folderId: "folderId" in body ? String(body.folderId) : "folder",
      mimetype: "text/plain",
      typeGroup: "document",
    }),
  };
};
