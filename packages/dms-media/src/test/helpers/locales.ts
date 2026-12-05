import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

const LOCALES = join(__dirname, "../../../frontend-vue/i18n/locales");
/** The locales the module ships. */
export const LOCALE_NAMES = ["en-GB", "fr-FR"];

type Messages = { [key: string]: string | Messages };
const messagesSchema: z.ZodType<Messages> = z.lazy(() =>
  z.record(z.string(), z.union([z.string(), messagesSchema])),
);

/** The dashboard catalog of a locale. */
export function catalog(locale: string): Messages {
  return messagesSchema.parse(
    JSON.parse(readFileSync(join(LOCALES, `media-${locale}.json`), "utf8")),
  );
}

/** The message a `$`-key names in a catalog, if it has one. */
export function lookup(messages: Messages, key: string): string | undefined {
  let node: Messages | string | undefined = messages;
  for (const segment of key.slice(1).split(".")) {
    const branch = messagesSchema.safeParse(node);
    node = branch.success ? branch.data[segment] : undefined;
  }
  const leaf = z.string().safeParse(node);
  return leaf.success ? leaf.data : undefined;
}
