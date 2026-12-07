import type { JsonSchema } from "@antelopejs/interface-dms-automation";
import { expect } from "chai";
import {
  MEDIA_ACTIONS,
  MEDIA_DATA_NODES,
  MEDIA_TRIGGERS,
} from "../../../automation";
import { catalog, LOCALE_NAMES, lookup } from "../../helpers/locales";

const KEY_PREFIX = "$dms_media.automation.";

/** Every title and description of a schema, its nested ones included. */
function schemaTexts(schema: JsonSchema | undefined): string[] {
  if (!schema) return [];
  return [
    schema.title,
    schema.description,
    ...Object.values(schema.properties ?? {}).flatMap(schemaTexts),
    ...schemaTexts(schema.items),
  ].filter((text): text is string => text !== undefined);
}

const NODES = [
  ...MEDIA_TRIGGERS.map((node) => ({
    id: node.id,
    texts: [
      node.name,
      node.description,
      ...schemaTexts(node.configSchema),
      ...schemaTexts(node.outputSchema),
    ],
  })),
  ...[...MEDIA_ACTIONS, ...MEDIA_DATA_NODES].map((node) => ({
    id: node.id,
    texts: [
      node.name,
      node.description,
      ...schemaTexts(node.inputSchema),
      ...schemaTexts(node.outputSchema),
    ],
  })),
];

describe("[unit] media automation node texts", () => {
  it("names every node text by a $dms_media.automation key, never an English literal", () => {
    for (const node of NODES)
      for (const text of node.texts)
        expect(text.startsWith(KEY_PREFIX), `${node.id}: ${text}`).to.equal(
          true,
        );
  });

  it("finds each key of a node text in every locale the module ships", () => {
    for (const locale of LOCALE_NAMES) {
      const messages = catalog(locale);
      for (const node of NODES)
        for (const key of node.texts)
          expect(
            lookup(messages, key),
            `${locale} ${node.id}: ${key}`,
          ).to.not.equal(undefined);
    }
  });

  it("labels every setting and input field, so the builder shows no field by its raw name", () => {
    const fields = [
      ...MEDIA_TRIGGERS.map((node) => node.configSchema),
      ...[...MEDIA_ACTIONS, ...MEDIA_DATA_NODES].map(
        (node) => node.inputSchema,
      ),
    ].flatMap((schema) => Object.entries(schema.properties ?? {}));
    for (const [field, property] of fields)
      expect(property.title, field).to.match(
        /^\$dms_media\.automation\.labels\./,
      );
  });

  it("labels every data category in every locale, so the editor shows no raw category id", () => {
    for (const locale of LOCALE_NAMES)
      for (const node of MEDIA_DATA_NODES)
        expect(
          lookup(
            catalog(locale),
            `$dms_media.automation.dataCategories.${node.category}`,
          ),
          `${locale} ${node.id}: ${node.category}`,
        ).to.be.a("string");
  });
});
