import { waitForHydration } from "../../chooser.mjs";
import { createFolder, uploaded } from "../../library.mjs";
import { check, image } from "../../media.mjs";
import { boundFolder } from "../folders.mjs";
import { openPicker } from "./picker-uploads.mjs";

/**
 * @typedef {import("../../media.mjs").Ctx} Ctx
 * @typedef {import("../../media.mjs").Tab} Tab
 */

const PICKER = { role: "dialog", name: "Choose from the library" };

/**
 * Uploads a.png into the folder linked to the Projects field, and b.png and c.png into its subfolder.
 *
 * @param {Ctx} ctx The journey context
 * @returns {Promise<string>} The name of the subfolder
 */
async function seedTwoFolders(ctx) {
  const projects = await boundFolder(ctx, "verify.projects");
  const name = ctx.unique("Elsewhere");
  const folder = await createFolder(ctx, name, { parentId: projects });
  for (const [file, folderId] of [
    ["a.png", projects],
    ["b.png", folder.id],
    ["c.png", folder.id],
  ])
    await uploaded(ctx, {
      folderId: String(folderId),
      name: String(file),
      mimetype: "image/png",
      bytes: await image(ctx, { width: 9, height: 9 }),
    });
  return name;
}

/**
 * Checks that the open preview shows a.png alone, then closes it and checks that a.png is still the choice.
 *
 * @param {Ctx} ctx The journey context
 * @param {Tab} tab The tab, with the preview open
 * @param {string} opener What opened the preview
 * @returns {Promise<void>}
 */
async function verifyLonePreview(ctx, tab, opener) {
  await ctx.verify(`${opener} previews a.png alone`, [
    tab.shows(/a\.png\s+1 of 1\b/, { timeoutMs: 10_000 }),
  ]);
  await tab.press("Escape");
  const closed = await tab.visible(
    { role: "button", name: /^Add image/, within: PICKER },
    { timeoutMs: 10_000 },
  );
  await ctx.verify("a.png is still chosen once the preview closed", [
    closed,
    tab.shows(/a\.png/, { timeoutMs: 5000 }),
  ]);
}

/** @type {{ id: string, title: string, entryPoint: string, run: (ctx: Ctx) => Promise<void> }} */
const thePickerPreviewsTheChosenFile = {
  id: "the-picker-previews-the-chosen-file",
  title:
    "with another folder open, Space and the details panel's button preview the file chosen in the picker, alone, and closing a preview keeps the choice, of one file or of several",
  entryPoint: "/e2e-fields, Projects picker, Preview",
  async run(/** @type {Ctx} */ ctx) {
    const elsewhere = await seedTwoFolders(ctx);
    const tab = await ctx.tab();
    await tab.signIn("admin");
    await tab.goto("/e2e-fields");
    await waitForHydration(tab, 60_000);
    const opened = await openPicker(tab, "Projects");
    await ctx.verify("the picker opens", [check("the dialog", opened, opened)]);
    const card = {
      role: "button",
      name: new RegExp(`^${elsewhere}`),
      within: PICKER,
    };
    const listed = { role: "option", name: /^b\.png/, within: PICKER };
    await tab.click({ role: "option", name: /^a\.png/, within: PICKER });
    await tab.click(card);
    await ctx.verify("a click on the other folder's card opens it", [
      tab.visible(listed, { timeoutMs: 20_000 }),
    ]);
    await tab.click({
      role: "button",
      name: "Preview",
      exact: true,
      within: PICKER,
    });
    await verifyLonePreview(ctx, tab, "the details panel's button");
    await tab.press("Control+ArrowUp");
    await tab.press("Space", card);
    await ctx.verify("Space on the card opens the folder, not a preview", [
      tab.visible(listed, { timeoutMs: 20_000 }),
    ]);
    await tab.press("Space");
    await verifyLonePreview(ctx, tab, "Space");
    await tab.click(listed);
    await tab
      .locator({ role: "option", name: /^c\.png/, within: PICKER })
      .click({ button: "right" });
    await tab.click({ role: "menuitem", name: /^Preview/ });
    await ctx.verify("the menu of c.png previews it among its folder's files", [
      tab.shows(/c\.png\s+2 of 2\b/, { timeoutMs: 10_000 }),
    ]);
    await tab.press("ArrowLeft");
    await ctx.verify("← moves the preview to b.png", [
      tab.shows(/b\.png\s+1 of 2\b/, { timeoutMs: 10_000 }),
    ]);
    await tab.press("Escape");
    await ctx.verify("a.png and b.png are still chosen", [
      tab.visible(
        { role: "button", name: /^Add 2 images/, within: PICKER },
        { timeoutMs: 10_000 },
      ),
    ]);
  },
};

/**
 * Journeys of the preview in the media picker.
 *
 * @returns {{ id: string, title: string, entryPoint: string, run: (ctx: Ctx) => Promise<void> }[]} The journeys
 */
export function pickerPreviewJourneys() {
  return [thePickerPreviewsTheChosenFile];
}
