import { assert, expect, it } from "vitest";
import { type BackendRead, inBrowserApp } from "./fixtures/serverRender";
import { useUploadApi } from "../app/composables/useUploadApi";

const NAMES_PER_REQUEST = 500;

/** The names route: at most 500 names, a copy name for each one this request already holds. */
function answerNames({ body }: BackendRead) {
  assert(body && "filenames" in body && Array.isArray(body.filenames));
  const filenames = body.filenames.map(String);
  if (filenames.length > NAMES_PER_REQUEST) throw new Error("400: Too big");
  return {
    names: filenames.map((name, index) =>
      filenames.indexOf(name) < index ? `copy of ${name}` : null,
    ),
  };
}

it("checks the names of a drop of more than 500 files, each answer on its own file", async () => {
  const filenames = Array.from({ length: 1200 }, (_, index) => `f${index}.txt`);
  filenames[1100] = "f3.txt";
  const { result: api, reads } = inBrowserApp(useUploadApi, answerNames);
  const { names } = await api.freeNames("folder", filenames);
  expect(reads()).toHaveLength(3);
  expect(names).toHaveLength(1200);
  expect(names.flatMap((name, index) => (name ? [[index, name]] : []))).toEqual(
    [[1100, "copy of f3.txt"]],
  );
});
