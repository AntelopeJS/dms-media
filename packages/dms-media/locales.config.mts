import {
  defineLocaleChecks,
  type Catalogs,
} from "@antelopejs/tooling-configs/locales";
import { existsSync } from "node:fs";

/**
 * What one line of an overview KPI card holds at four columns (183px of 12px
 * text at 1440px wide): a detail on two lines makes the cards taller than their
 * skeleton, and every block below moves when they land.
 */
const KPI_DETAIL_MAX_LENGTH = 32;
const KPI_DETAILS = [
  "files_detail",
  "storage_detail",
  "storage_quota_detail",
  "public_share",
  "missing_alt_none",
  "missing_alt_public",
].map((detail) => `dms_media.overview.kpis.${detail}`);
/** The widest values a detail is written with. */
const WIDEST = new Map([
  ["files", "99,999"],
  ["percent", "100"],
  ["quota", "100 GB"],
]);

/**
 * The shared check takes `library.t("a.b")` for a plain string, which `a.b.c`
 * satisfies. A call needs the message of its own key.
 */
const TRANSLATE_CALLS = {
  in: "frontend-vue/app",
  pattern: /\bt\(\s*["'](dms_media\.[a-z0-9_.-]+)["']/g,
  keys: (key: string) => [key],
};

/** The catalogs the frontend layer registers, by file name. */
function* missingCatalogs() {
  for (const locale of ["en-GB", "fr-FR"]) {
    const file = `frontend-vue/i18n/locales/media-${locale}.json`;
    if (!existsSync(new URL(file, import.meta.url))) yield `${file} is missing`;
  }
}

function* longDetails(catalogs: Catalogs) {
  for (const [locale, messages] of catalogs)
    for (const key of KPI_DETAILS)
      for (const form of (messages.get(key) ?? "").split(" | ")) {
        const text = form.replace(
          /\{(\w+)\}/g,
          (_, name: string) => WIDEST.get(name) ?? name,
        );
        if (text.length > KPI_DETAIL_MAX_LENGTH)
          yield `${locale}: "${key}" writes "${text}", longer than ${KPI_DETAIL_MAX_LENGTH} characters`;
      }
}

export default defineLocaleChecks({
  keys: [TRANSLATE_CALLS],
  required: [{ keys: KPI_DETAILS, reason: "an overview KPI shows it" }],
  *check(catalogs) {
    yield* missingCatalogs();
    yield* longDetails(catalogs);
  },
});
