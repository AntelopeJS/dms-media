import { crc32 } from "node:zlib";

const LOCAL_FILE_SIGNATURE = 0x04034b50;
const CENTRAL_DIRECTORY_SIGNATURE = 0x02014b50;
const END_OF_CENTRAL_DIRECTORY_SIGNATURE = 0x06054b50;
const ZIP_VERSION = 20;
const DATA_DESCRIPTOR_SIGNATURE = 0x08074b50;
const STORED_FORMAT = { flags: 0x0800, method: 0 };
/** Deflate marks its own end, which a reader that cannot seek needs when the sizes follow the bytes. */
const DESCRIBED_AFTER_FORMAT = { flags: 0x0808, method: 8 };
const MAX_DEFLATE_BLOCK_BYTES = 0xffff;
const FINAL_DEFLATE_BLOCK = Buffer.from([0x01, 0x00, 0x00, 0xff, 0xff]);
const LOCAL_HEADER_SIZE = 30;
const DEFLATE_BLOCK_HEADER_SIZE = 5;
const DATA_DESCRIPTOR_SIZE = 16;
const CENTRAL_HEADER_SIZE = 46;
const END_RECORD_SIZE = 22;
const DOS_EPOCH_YEAR = 1980;
const MAX_ZIP32_BYTES = 0xffffffff;

interface CentralEntry {
  name: Buffer;
  flags: number;
  method: number;
  crc: number;
  compressedSize: number;
  size: number;
  offset: number;
  time: number;
  date: number;
}

type ZipBytes = Iterable<Buffer> | AsyncIterable<Buffer>;

/** Content opened when its turn comes. Its size and checksum are written after its bytes. */
interface UnmeasuredContent {
  open(): Promise<ZipBytes>;
}

/** Content whose size and checksum are known, and written before its bytes. */
interface MeasuredContent extends UnmeasuredContent {
  size: number;
  crc: number;
}

export type ZipContent = MeasuredContent | UnmeasuredContent;

/** A file to archive. */
export type ZipSource = ZipContent & { name: string; modifiedAt: Date };

function dosDateTime(date: Date): Pick<CentralEntry, "time" | "date"> {
  const year = Math.max(date.getFullYear(), DOS_EPOCH_YEAR);
  return {
    time:
      (date.getHours() << 11) |
      (date.getMinutes() << 5) |
      Math.floor(date.getSeconds() / 2),
    date:
      ((year - DOS_EPOCH_YEAR) << 9) |
      ((date.getMonth() + 1) << 5) |
      date.getDate(),
  };
}

function localHeader(entry: CentralEntry): Buffer {
  const header = Buffer.alloc(LOCAL_HEADER_SIZE);
  header.writeUInt32LE(LOCAL_FILE_SIGNATURE, 0);
  header.writeUInt16LE(ZIP_VERSION, 4);
  header.writeUInt16LE(entry.flags, 6);
  header.writeUInt16LE(entry.method, 8);
  header.writeUInt16LE(entry.time, 10);
  header.writeUInt16LE(entry.date, 12);
  header.writeUInt32LE(entry.crc, 14);
  header.writeUInt32LE(entry.compressedSize, 18);
  header.writeUInt32LE(entry.size, 22);
  header.writeUInt16LE(entry.name.length, 26);
  return Buffer.concat([header, entry.name]);
}

function centralHeader(entry: CentralEntry): Buffer {
  const header = Buffer.alloc(CENTRAL_HEADER_SIZE);
  header.writeUInt32LE(CENTRAL_DIRECTORY_SIGNATURE, 0);
  header.writeUInt16LE(ZIP_VERSION, 4);
  header.writeUInt16LE(ZIP_VERSION, 6);
  header.writeUInt16LE(entry.flags, 8);
  header.writeUInt16LE(entry.method, 10);
  header.writeUInt16LE(entry.time, 12);
  header.writeUInt16LE(entry.date, 14);
  header.writeUInt32LE(entry.crc, 16);
  header.writeUInt32LE(entry.compressedSize, 20);
  header.writeUInt32LE(entry.size, 24);
  header.writeUInt16LE(entry.name.length, 28);
  header.writeUInt32LE(entry.offset, 42);
  return Buffer.concat([header, entry.name]);
}

function dataDescriptor(entry: CentralEntry): Buffer {
  const descriptor = Buffer.alloc(DATA_DESCRIPTOR_SIZE);
  descriptor.writeUInt32LE(DATA_DESCRIPTOR_SIGNATURE, 0);
  descriptor.writeUInt32LE(entry.crc, 4);
  descriptor.writeUInt32LE(entry.compressedSize, 8);
  descriptor.writeUInt32LE(entry.size, 12);
  return descriptor;
}

/** The bytes as deflate blocks that compress nothing, none of them the final one. */
function deflateBlocks(bytes: Buffer): Buffer {
  const parts: Buffer[] = [];
  for (let at = 0; at < bytes.length; at += MAX_DEFLATE_BLOCK_BYTES) {
    const block = bytes.subarray(at, at + MAX_DEFLATE_BLOCK_BYTES);
    const header = Buffer.alloc(DEFLATE_BLOCK_HEADER_SIZE);
    header.writeUInt16LE(block.length, 1);
    header.writeUInt16LE(MAX_DEFLATE_BLOCK_BYTES - block.length, 3);
    parts.push(header, block);
  }
  return Buffer.concat(parts);
}

/** Sends content as deflate data, and measures it into its entry on the way. */
async function* measuredData(
  content: ZipBytes,
  entry: CentralEntry,
): AsyncGenerator<Buffer, void, undefined> {
  for await (const chunk of content) {
    const blocks = deflateBlocks(chunk);
    entry.crc = crc32(chunk, entry.crc);
    entry.size += chunk.length;
    entry.compressedSize += blocks.length;
    yield blocks;
  }
  entry.compressedSize += FINAL_DEFLATE_BLOCK.length;
  yield FINAL_DEFLATE_BLOCK;
}

function assertZip32(offset: number): void {
  if (offset > MAX_ZIP32_BYTES)
    throw new Error("Archive exceeds the zip size limit");
}

function endRecord(count: number, size: number, offset: number): Buffer {
  const record = Buffer.alloc(END_RECORD_SIZE);
  record.writeUInt32LE(END_OF_CENTRAL_DIRECTORY_SIGNATURE, 0);
  record.writeUInt16LE(count, 8);
  record.writeUInt16LE(count, 10);
  record.writeUInt32LE(size, 12);
  record.writeUInt32LE(offset, 16);
  return record;
}

const NON_PORTABLE_CHARS = new Set([
  "<",
  ">",
  ":",
  '"',
  "/",
  "\\",
  "|",
  "?",
  "*",
]);
const MIN_PRINTABLE_CHAR_CODE = 32;
const TRAILING_DOTS_AND_SPACES = /[. ]+$/;
const WINDOWS_RESERVED_NAMES = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$/i;
const MAX_PORTABLE_LENGTH = 150;
const REPLACEMENT_CHAR = "_";
const HALF_CHARACTER_AT_END = /[\uD800-\uDBFF]$/;

function splitExtension(name: string): [string, string] {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ""];
}

function shorten(name: string): string {
  if (name.length <= MAX_PORTABLE_LENGTH) return name;
  const [base, extension] = splitExtension(name);
  const kept = extension.length < MAX_PORTABLE_LENGTH / 2 ? extension : "";
  const start = base
    .slice(0, MAX_PORTABLE_LENGTH - kept.length)
    .replace(HALF_CHARACTER_AT_END, "");
  return start.trimEnd() + kept;
}

/**
 * A name every operating system can extract: characters Windows refuses
 * become `_`, trailing dots and spaces go, reserved device names (`CON`,
 * `NUL`, …) get a `_` prefix and long names are shortened, extension kept.
 */
function portableChar(char: string): string {
  const isRefused =
    NON_PORTABLE_CHARS.has(char) ||
    char.charCodeAt(0) < MIN_PRINTABLE_CHAR_CODE;
  return isRefused ? REPLACEMENT_CHAR : char;
}

export function portableName(name: string): string {
  const cleaned = Array.from(name, portableChar)
    .join("")
    .replace(TRAILING_DOTS_AND_SPACES, "");
  const safe = WINDOWS_RESERVED_NAMES.test(cleaned)
    ? `${REPLACEMENT_CHAR}${cleaned}`
    : cleaned;
  return shorten(safe) || REPLACEMENT_CHAR;
}

/** The part every name `uniqueEntryName` tries for `name` keeps. */
export function entryStem(name: string): string {
  return splitExtension(portableName(name))[0];
}

/**
 * Gives every entry a distinct, portable name: `photo.jpg`, `photo (2).jpg`,
 * … inside `directory` (`Folder/Subfolder/`, empty at the top).
 */
export function uniqueEntryName(
  name: string,
  taken: Set<string>,
  directory = "",
): string {
  const portable = portableName(name);
  const [base, extension] = splitExtension(portable);
  let candidate = portable;
  let index = 1;
  while (taken.has(`${directory}${candidate}`.toLowerCase())) {
    index += 1;
    candidate = `${base} (${index})${extension}`;
  }
  const entry = `${directory}${candidate}`;
  taken.add(entry.toLowerCase());
  return entry;
}

/**
 * An uncompressed zip archive, chunk by chunk: files are already compressed
 * media. A file is opened once, when the reader has taken the previous chunks.
 */
export async function* zipArchive(
  sources: AsyncIterable<ZipSource>,
): AsyncGenerator<Buffer, void, undefined> {
  const entries: CentralEntry[] = [];
  let offset = 0;
  for await (const source of sources) {
    const isMeasured = "crc" in source;
    const { size, crc } = isMeasured ? source : { size: 0, crc: 0 };
    const entry: CentralEntry = {
      name: Buffer.from(source.name, "utf8"),
      ...(isMeasured ? STORED_FORMAT : DESCRIBED_AFTER_FORMAT),
      crc,
      compressedSize: size,
      size,
      offset,
      ...dosDateTime(source.modifiedAt),
    };
    const header = localHeader(entry);
    offset += header.length + size;
    assertZip32(offset);
    entries.push(entry);
    yield header;
    const content = await source.open();
    if (isMeasured) {
      yield* content;
    } else {
      yield* measuredData(content, entry);
      offset += entry.compressedSize + DATA_DESCRIPTOR_SIZE;
      assertZip32(offset);
      yield dataDescriptor(entry);
    }
  }
  const directory = Buffer.concat(entries.map(centralHeader));
  yield directory;
  yield endRecord(entries.length, directory.length, offset);
}
