import { describe, expect, it, vi } from "vitest";
import { inBrowserApp } from "./fixtures/serverRender";
import { mediaFolder, mediaTree } from "./fixtures/mediaFolder";
import {
  hasDraggedFiles,
  useWindowFileDrop,
} from "../app/build/windowFileDrop";
import {
  describeFailure,
  UploadError,
} from "../app/composables/uploadFailures";
import { useLibraryTree } from "../app/composables/library/useLibraryTree";
import { folderAncestors } from "../app/utils/mediaFiles";
import { gridColumnsOf } from "../app/utils/rovingFocus";

describe("uploadFailures.describeFailure", () => {
  it("extracts structured server refusal fields from object error data", () => {
    const outcome = describeFailure({
      statusCode: 415,
      data: {
        reason: "field_type",
        message: "Only images",
        accepted: ["image/*"],
      },
    });
    expect(outcome).toEqual({
      status: "rejected",
      failure: "field_type",
      message: "Only images",
      details: { accepted: ["image/*"], remaining: undefined },
    });
  });

  it("reads plain string error data and ignores non-object payloads", () => {
    expect(describeFailure({ statusCode: 403, data: "Denied" })).toEqual({
      status: "rejected",
      failure: "no_access",
      message: "Denied",
      details: { accepted: undefined, remaining: undefined },
    });
    expect(describeFailure({ statusCode: 500, data: null })).toEqual({
      status: "failed",
      failure: "server",
      message: undefined,
    });
  });

  it("classifies UploadError as rejected for final failures and failed otherwise", () => {
    expect(
      describeFailure(new UploadError("storage_blocked", "https://app.test")),
    ).toEqual({
      status: "rejected",
      failure: "storage_blocked",
      message: "https://app.test",
      details: undefined,
    });
    expect(describeFailure(new UploadError("connection"))).toEqual({
      status: "failed",
      failure: "connection",
      message: "connection",
      details: undefined,
    });
  });
});

describe("rovingFocus.gridColumnsOf", () => {
  function box(top: number): Pick<HTMLElement, "getBoundingClientRect"> {
    return {
      getBoundingClientRect: () => ({
        top,
        left: 0,
        right: 10,
        bottom: top + 10,
        width: 10,
        height: 10,
        x: 0,
        y: top,
        toJSON: () => ({}),
      }),
    };
  }

  it("counts items in the first row and returns at least 1", () => {
    expect(gridColumnsOf([])).toBe(1);
    expect(gridColumnsOf([box(10), box(10)])).toBe(2);
    expect(gridColumnsOf([box(10), box(10), box(10), box(80), box(80)])).toBe(
      3,
    );
  });
});

describe("scoped useLibraryTree folderAncestors", () => {
  it("ends the ancestor chain at the scope folder without including parents outside scope", async () => {
    const root = mediaFolder({ id: "root", name: "Content", parentId: null });
    const scope = mediaFolder({
      id: "scope",
      name: "Projects",
      parentId: "root",
    });
    const child = mediaFolder({
      id: "child",
      name: "North",
      parentId: "scope",
    });
    const { result } = inBrowserApp(
      () => useLibraryTree({ scopeFolderId: "scope" }),
      () => mediaTree([root, scope, child]),
    );
    await result.ready();
    expect(
      folderAncestors(
        result.foldersById.value.get("child"),
        result.foldersById.value,
      ).map((folder) => folder.id),
    ).toEqual(["scope", "child"]);
  });
});

describe("windowFileDrop", () => {
  function dragEvent(types: string[], files: File[] = []) {
    let isPrevented = false;
    const event = {
      dataTransfer: {
        types,
        files,
        dropEffect: "none" as const,
        effectAllowed: "all" as const,
        items: [],
        clearData: () => undefined,
        getData: () => "",
        setData: () => undefined,
        setDragImage: () => undefined,
      },
      preventDefault: () => {
        isPrevented = true;
      },
    };
    return { event, prevented: () => isPrevented };
  }

  it("detects file drags by dataTransfer types", () => {
    expect(hasDraggedFiles({ dataTransfer: null })).toBe(false);
    expect(hasDraggedFiles({ dataTransfer: { types: ["Files"] } })).toBe(true);
    expect(hasDraggedFiles({ dataTransfer: { types: ["text/plain"] } })).toBe(
      false,
    );
  });

  it("tracks nested dragenter/dragleave and delivers dropped files when allowed", () => {
    type StubDragEvent = ReturnType<typeof dragEvent>["event"];
    const handlers = new Map<string, (event: StubDragEvent) => void>();
    vi.stubGlobal("window", {
      addEventListener: (
        type: string,
        listener: (event: StubDragEvent) => void,
      ) => handlers.set(type, listener),
      removeEventListener: (type: string) => handlers.delete(type),
    });
    try {
      let allowed = true;
      const dropped: File[][] = [];
      const { result } = inBrowserApp(() =>
        useWindowFileDrop({
          canDrop: () => allowed,
          onDrop: (files) => {
            dropped.push(files);
          },
        }),
      );

      handlers.get("dragenter")?.(dragEvent(["text/plain"]).event);
      expect(result.isDragging.value).toBe(false);

      handlers.get("dragenter")?.(dragEvent(["Files"]).event);
      handlers.get("dragenter")?.(dragEvent(["Files"]).event);
      expect(result.isDragging.value).toBe(true);
      handlers.get("dragleave")?.(dragEvent(["Files"]).event);
      expect(result.isDragging.value).toBe(true);
      handlers.get("dragleave")?.(dragEvent(["Files"]).event);
      expect(result.isDragging.value).toBe(false);

      const over = dragEvent(["Files"]);
      handlers.get("dragover")?.(over.event);
      expect(over.prevented()).toBe(true);

      const sample = new File(["x"], "photo.png", { type: "image/png" });
      const drop = dragEvent(["Files"], [sample]);
      handlers.get("dragenter")?.(dragEvent(["Files"]).event);
      handlers.get("drop")?.(drop.event);
      expect(drop.prevented()).toBe(true);
      expect(result.isDragging.value).toBe(false);
      expect(dropped).toEqual([[sample]]);

      allowed = false;
      const blocked = dragEvent(["Files"], [sample]);
      handlers.get("dragenter")?.(dragEvent(["Files"]).event);
      handlers.get("drop")?.(blocked.event);
      expect(result.isDragging.value).toBe(false);
      expect(blocked.prevented()).toBe(false);
      expect(dropped).toHaveLength(1);
    } finally {
      vi.stubGlobal("window", undefined);
    }
  });
});
