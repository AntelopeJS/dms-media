import { buffer } from "node:stream/consumers";
import { crc32, createInflateRaw, inflateRawSync } from "node:zlib";

const END_SIGNATURE = Buffer.from([0x50, 0x4b, 0x05, 0x06]);
const END_ENTRY_COUNT_OFFSET = 10;
const END_DIRECTORY_OFFSET = 16;
const END_RECORD_SIZE = 22;
const CENTRAL_HEADER_SIZE = 46;
const CENTRAL_METHOD_OFFSET = 10;
const CENTRAL_COMPRESSED_SIZE_OFFSET = 20;
const CENTRAL_NAME_LENGTH_OFFSET = 28;
const CENTRAL_EXTRA_LENGTH_OFFSET = 30;
const CENTRAL_COMMENT_LENGTH_OFFSET = 32;
const CENTRAL_LOCAL_OFFSET = 42;
const LOCAL_HEADER_SIZE = 30;
const LOCAL_NAME_LENGTH_OFFSET = 26;
const LOCAL_EXTRA_LENGTH_OFFSET = 28;
const METHOD_DEFLATE = 8;
const LOCAL_SIGNATURE = 0x04034b50;
const LOCAL_FLAGS_OFFSET = 6;
const LOCAL_METHOD_OFFSET = 8;
const LOCAL_CRC_OFFSET = 14;
const CENTRAL_FLAGS_OFFSET = 8;
const CENTRAL_CRC_OFFSET = 16;
const DESCRIPTOR_FLAG = 0x0008;
const DESCRIPTOR_SIGNATURE = 0x08074b50;
const DESCRIPTOR_SIZE = 16;

/** One file of a zip archive: its path inside the archive and its uncompressed bytes. */
export interface ZipEntry {
  name: string;
  bytes: Buffer;
}

/** The entries of a zip archive, read from its central directory. */
export function readZip(zip: Buffer): ZipEntry[] {
  const end = zip.lastIndexOf(END_SIGNATURE);
  if (end < 0) return [];
  const count = zip.readUInt16LE(end + END_ENTRY_COUNT_OFFSET);
  let offset = zip.readUInt32LE(end + END_DIRECTORY_OFFSET);
  const entries: ZipEntry[] = [];
  for (let index = 0; index < count; index += 1) {
    const nameLength = zip.readUInt16LE(offset + CENTRAL_NAME_LENGTH_OFFSET);
    const extraLength = zip.readUInt16LE(offset + CENTRAL_EXTRA_LENGTH_OFFSET);
    const commentLength = zip.readUInt16LE(
      offset + CENTRAL_COMMENT_LENGTH_OFFSET,
    );
    const local = zip.readUInt32LE(offset + CENTRAL_LOCAL_OFFSET);
    const dataStart =
      local +
      LOCAL_HEADER_SIZE +
      zip.readUInt16LE(local + LOCAL_NAME_LENGTH_OFFSET) +
      zip.readUInt16LE(local + LOCAL_EXTRA_LENGTH_OFFSET);
    const compressed = zip.subarray(
      dataStart,
      dataStart + zip.readUInt32LE(offset + CENTRAL_COMPRESSED_SIZE_OFFSET),
    );
    const isDeflated =
      zip.readUInt16LE(offset + CENTRAL_METHOD_OFFSET) === METHOD_DEFLATE;
    const nameStart = offset + CENTRAL_HEADER_SIZE;
    entries.push({
      name: zip.toString("utf8", nameStart, nameStart + nameLength),
      bytes: isDeflated ? inflateRawSync(compressed) : Buffer.from(compressed),
    });
    offset = nameStart + nameLength + extraLength + commentLength;
  }
  return entries;
}

/** The entry names of a zip archive. */
export function zipEntryNames(zip: Buffer): string[] {
  return readZip(zip).map((entry) => entry.name);
}

/** What an archive tells of one file. */
interface ZipRecord {
  name: string;
  offset: number;
  flags: number;
  method: number;
  crc: number;
  compressedSize: number;
  size: number;
}

interface WalkedZip {
  entries: ZipEntry[];
  /** Measured on the bytes read. */
  actual: ZipRecord[];
  /** Written in the header before the bytes, or in the descriptor after them. */
  around: ZipRecord[];
  /** Written in the central directory. */
  directory: ZipRecord[];
}

function readSizes(
  zip: Buffer,
  offset: number,
): Pick<ZipRecord, "crc" | "compressedSize" | "size"> {
  return {
    crc: zip.readUInt32LE(offset),
    compressedSize: zip.readUInt32LE(offset + 4),
    size: zip.readUInt32LE(offset + 8),
  };
}

function readDirectory(zip: Buffer): ZipRecord[] {
  const end = zip.length - END_RECORD_SIZE;
  const records: ZipRecord[] = [];
  let offset = zip.readUInt32LE(end + END_DIRECTORY_OFFSET);
  while (offset < end) {
    const nameStart = offset + CENTRAL_HEADER_SIZE;
    const nameEnd =
      nameStart + zip.readUInt16LE(offset + CENTRAL_NAME_LENGTH_OFFSET);
    records.push({
      name: zip.toString("utf8", nameStart, nameEnd),
      offset: zip.readUInt32LE(offset + CENTRAL_LOCAL_OFFSET),
      flags: zip.readUInt16LE(offset + CENTRAL_FLAGS_OFFSET),
      method: zip.readUInt16LE(offset + CENTRAL_METHOD_OFFSET),
      ...readSizes(zip, offset + CENTRAL_CRC_OFFSET),
    });
    offset = nameEnd;
  }
  return records;
}

/**
 * Reads an archive from its first byte on, as a reader that cannot seek does:
 * deflated data tells where it ends, and its descriptor follows.
 */
export async function walkZip(zip: Buffer): Promise<WalkedZip> {
  const walked: WalkedZip = {
    entries: [],
    actual: [],
    around: [],
    directory: readDirectory(zip),
  };
  let offset = 0;
  while (zip.readUInt32LE(offset) === LOCAL_SIGNATURE) {
    const nameStart = offset + LOCAL_HEADER_SIZE;
    const dataStart =
      nameStart + zip.readUInt16LE(offset + LOCAL_NAME_LENGTH_OFFSET);
    const head = {
      name: zip.toString("utf8", nameStart, dataStart),
      offset,
      flags: zip.readUInt16LE(offset + LOCAL_FLAGS_OFFSET),
      method: zip.readUInt16LE(offset + LOCAL_METHOD_OFFSET),
    };
    let sizes = readSizes(zip, offset + LOCAL_CRC_OFFSET);
    let dataEnd = dataStart + sizes.compressedSize;
    let bytes = zip.subarray(dataStart, dataEnd);
    if (head.flags & DESCRIPTOR_FLAG) {
      const inflate = createInflateRaw();
      inflate.end(zip.subarray(dataStart));
      bytes = await buffer(inflate);
      dataEnd = dataStart + inflate.bytesWritten;
      if (zip.readUInt32LE(dataEnd) !== DESCRIPTOR_SIGNATURE)
        throw new Error(`No descriptor after ${head.name}`);
      sizes = readSizes(zip, dataEnd + 4);
    }
    walked.entries.push({ name: head.name, bytes });
    walked.around.push({ ...head, ...sizes });
    walked.actual.push({
      ...head,
      crc: crc32(bytes),
      compressedSize: dataEnd - dataStart,
      size: bytes.length,
    });
    offset = head.flags & DESCRIPTOR_FLAG ? dataEnd + DESCRIPTOR_SIZE : dataEnd;
  }
  return walked;
}
