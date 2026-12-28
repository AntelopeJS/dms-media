import { comparableName } from "./validation/media.schema";

const EXTENSION_SEPARATOR = ".";
const COPY_SUFFIX = /^(.*) \((\d{1,9})\)$/;
const FIRST_COPY_NUMBER = 2;

interface NameParts {
  stem: string;
  extension: string;
  copy: number;
}

/** The part every copy name of `filename` keeps: "photo" for "photo (2).jpg". */
export function copyStem(filename: string): string {
  return splitName(filename).stem;
}

function splitName(filename: string): NameParts {
  const dot = filename.lastIndexOf(EXTENSION_SEPARATOR);
  const hasExtension = dot > 0;
  const base = hasExtension ? filename.slice(0, dot) : filename;
  const extension = hasExtension ? filename.slice(dot) : "";
  const match = COPY_SUFFIX.exec(base);
  if (!match) return { stem: base, extension, copy: FIRST_COPY_NUMBER - 1 };
  return { stem: match[1] ?? base, extension, copy: Number(match[2]) };
}

function nextFreeName(filename: string, taken: Set<string>): string {
  const { stem, extension, copy } = splitName(filename);
  let number = Math.max(copy + 1, FIRST_COPY_NUMBER);
  let candidate = `${stem} (${number})${extension}`;
  while (taken.has(comparableName(candidate))) {
    number += 1;
    candidate = `${stem} (${number})${extension}`;
  }
  return candidate;
}

/**
 * For each incoming name, the free name "Keep both" would use when the folder
 * (or an earlier file of the same batch) already holds it, ignoring case and
 * Unicode form; `null` when the name is free.
 */
export function suggestFreeNames(
  existing: string[],
  incoming: string[],
): (string | null)[] {
  const taken = new Set(existing.map(comparableName));
  return incoming.map((filename) => {
    if (!taken.has(comparableName(filename))) {
      taken.add(comparableName(filename));
      return null;
    }
    const free = nextFreeName(filename, taken);
    taken.add(comparableName(free));
    return free;
  });
}
