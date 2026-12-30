const TYPE_SEPARATOR = ",";
const TYPE_END = /[\s;(]/;
const FALLBACK_MIMETYPE = "application/octet-stream";
const SVG_TYPE = "image/svg+xml";
const XML_SUFFIX = "+xml";
const SANDBOX_POLICY = "sandbox";
const PRINTABLE_ASCII = /^[\x20-\x7e]$/;
const QUOTED_STRING_SPECIALS = new Set(['"', "\\"]);
const ASCII_REPLACEMENT = "_";
const COMBINING_MARKS = /\p{Mn}/gu;

type Disposition = "inline" | "attachment";

/** Types a browser opens as a page, with those that end in `+xml`. */
const PAGE_TYPES = new Set([
  "text/html",
  "text/xml",
  "text/xsl",
  "application/xml",
  "multipart/x-mixed-replace",
]);

/**
 * The types a stored one names, as browsers read a `Content-Type`: a comma
 * starts another type, and a space, `;` or `(` ends one.
 */
export function namedTypes(mimetype: string): string[] {
  return mimetype
    .split(TYPE_SEPARATOR)
    .map((part) => part.trim().split(TYPE_END)[0]?.toLowerCase() ?? "")
    .filter((type) => type.includes("/"));
}

/** The one type a stored one names, without parameters; bytes when it names none or several. */
export function normalizedMimetype(mimetype: string): string {
  const [type, other] = namedTypes(mimetype);
  return type && !other ? type : FALLBACK_MIMETYPE;
}

/**
 * How a file a browser would run as a page of the API origin is served, or
 * `undefined` for any other. SVG stays inline (it is an image) but sandboxed;
 * documents are only ever downloaded. So is a file of several types, since
 * browsers differ on which one they open.
 */
function activeDisposition(mimetype: string): Disposition | undefined {
  const type = normalizedMimetype(mimetype);
  if (type === SVG_TYPE) return "inline";
  const isPage = PAGE_TYPES.has(type) || type.endsWith(XML_SUFFIX);
  return isPage || namedTypes(mimetype).length > 1 ? "attachment" : undefined;
}

export function isActiveContent(mimetype: string): boolean {
  return activeDisposition(mimetype) !== undefined;
}

function asciiFilename(filename: string): string {
  return Array.from(filename.normalize("NFKD").replace(COMBINING_MARKS, ""))
    .map((character) =>
      PRINTABLE_ASCII.test(character) && !QUOTED_STRING_SPECIALS.has(character)
        ? character
        : ASCII_REPLACEMENT,
    )
    .join("");
}

function formatDisposition(disposition: Disposition, filename: string): string {
  const extended = encodeURIComponent(filename).replace(
    /['()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `${disposition}; filename="${asciiFilename(filename)}"; filename*=UTF-8''${extended}`;
}

export function contentDisposition(mimetype: string, filename: string): string {
  return formatDisposition(activeDisposition(mimetype) ?? "inline", filename);
}

export function attachmentDisposition(filename: string): string {
  return formatDisposition("attachment", filename);
}

/** Scripts inside an active file never run with the API origin's privileges. */
export function contentSecurityPolicy(mimetype: string): string | undefined {
  return isActiveContent(mimetype) ? SANDBOX_POLICY : undefined;
}
