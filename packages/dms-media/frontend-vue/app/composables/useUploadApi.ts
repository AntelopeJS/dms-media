import type { MediaAsset, PresignResponse } from "../types/media";
import type { MediaRequestBody } from "./useMediaApi";

const API = "/api/media/upload";
/** Most names one check carries, as the API validates it. */
const NAMES_PER_CHECK = 500;
const COPY_ENDING = /( \(\d+\))?(\.[^.]*)?$/;

export interface UploadFailureReport {
  name: string;
  reason: string;
}

export interface UploadBatchReport {
  batchId: string;
  folderId: string;
  total: number;
  uploaded: number;
  failed: number;
  size: number;
  failures: UploadFailureReport[];
}

export interface ConfirmRequest {
  folderId: string;
  resourceKey: string;
  filename: string;
  batchId: string;
}

interface RequestOptions {
  keepalive?: boolean;
}

/** The positions of `filenames` each check carries: the copies of one name go together, since a check numbers only the names it is given. */
function splitNameChecks(filenames: string[]): number[][] {
  const groups = new Map<string, number[]>();
  filenames.forEach((name, index) => {
    const stem = name.replace(COPY_ENDING, "").normalize("NFC").toLowerCase();
    const group = groups.get(stem);
    if (group) group.push(index);
    else groups.set(stem, [index]);
  });
  const checks: number[][] = [];
  for (const group of groups.values()) {
    const last = checks.at(-1);
    if (last && last.length + group.length <= NAMES_PER_CHECK) {
      last.push(...group);
      continue;
    }
    for (let start = 0; start < group.length; start += NAMES_PER_CHECK)
      checks.push(group.slice(start, start + NAMES_PER_CHECK));
  }
  return checks;
}

/** The upload routes the queue drives: presign, confirm, abort, names and batch reports. */
export function useUploadApi() {
  const { $authFetch } = useAuthFetch();
  const post = <T>(
    path: string,
    body: MediaRequestBody,
    options: RequestOptions = {},
  ) => $authFetch<T>(`${API}${path}`, { method: "POST", body, ...options });

  async function freeNames(
    folderId: string,
    filenames: string[],
  ): Promise<{ names: (string | null)[] }> {
    const names = filenames.map((): string | null => null);
    for (const check of splitNameChecks(filenames)) {
      const answer = await post<{ names: (string | null)[] }>("/names", {
        folderId,
        filenames: check.map((index) => filenames[index] ?? ""),
      });
      check.forEach((index, position) => {
        names[index] = answer.names[position] ?? null;
      });
    }
    return { names };
  }

  return {
    presign: (folderId: string, file: File) =>
      post<PresignResponse>("/presign", {
        folderId,
        filename: file.name,
        size: file.size,
        mimetype: file.type || "application/octet-stream",
      }),
    confirm: (request: ConfirmRequest) =>
      post<{ asset: MediaAsset }>("/confirm", request),
    abort: (folderId: string, resourceKey: string) =>
      post("/abort", { folderId, resourceKey }),
    freeNames,
    reportBatch: (report: UploadBatchReport, options?: RequestOptions) =>
      post("/batches", report, options),
  };
}
