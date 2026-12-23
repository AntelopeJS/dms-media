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
const DRAWER = { role: "dialog", name: "Details" };
const DETAILS_BUTTON = {
  role: "button",
  name: "Details panel",
  within: PICKER,
};

/**
 * Uploads small files into a folder, a PDF for each name in .pdf and an image for the others.
 *
 * @param {Ctx} ctx The journey context
 * @param {string} folderId The folder
 * @param {string[]} names The names of the files
 * @returns {Promise<void>}
 */
async function seedFiles(ctx, folderId, names) {
  const png = await image(ctx, { width: 9, height: 9 });
  for (const name of names) {
    const isPdf = name.endsWith(".pdf");
    await uploaded(ctx, {
      folderId,
      name,
      mimetype: isPdf ? "application/pdf" : "image/png",
      bytes: isPdf ? Buffer.from("%PDF-1.4\n%%EOF\n") : png,
    });
  }
}

/**
 * Reads the names of the files ticked in the picker, under the drawer when it is open.
 *
 * @param {Tab} tab The tab, with the picker open
 * @returns {Promise<string>} The names, separated by commas
 */
async function ticked(tab) {
  const labels = await tab.page
    .locator('[data-asset-id][aria-selected="true"]')
    .allTextContents();
  return labels.map((label) => label.match(/[abc]\.\w{3}/)?.[0]).join();
}

/**
 * Chooses the first file, steps to the second and the third in the details drawer, and checks that the first stays the only choice.
 *
 * @param {Ctx} ctx The journey context
 * @param {Tab} tab The tab, with the picker open on the three files
 * @param {[string, string, string]} names The names of the files, in order
 * @returns {Promise<void>}
 */
async function verifyStepsKeepTheChoice(ctx, tab, [first, second, third]) {
  const headed = (/** @type {string} */ name, /** @type {number} */ place) =>
    tab.shows(new RegExp(`${name}\\s+${place} of 3`), { timeoutMs: 10_000 });
  await tab.click({
    role: "option",
    name: new RegExp(`^${first}`),
    within: PICKER,
  });
  await tab.click(DETAILS_BUTTON);
  await tab.click({ role: "button", name: /Next/, within: DRAWER });
  const next = await headed(second, 2);
  const afterNext = await ticked(tab);
  await tab.press("j");
  const down = await headed(third, 3);
  const afterDown = await ticked(tab);
  await tab.press("k");
  const up = await headed(second, 2);
  await tab.press("Escape");
  await tab.visible(DRAWER, { hidden: true, timeoutMs: 10_000 });
  const afterClose = await ticked(tab);
  await ctx.verify(
    `the drawer steps from ${first} to ${second} and ${third}, and back`,
    [next, down, up],
  );
  await ctx.verify(`${first} stays the only file chosen`, [
    check("after the next button", afterNext === first, afterNext),
    check("after J", afterDown === first, afterDown),
    check("once the drawer closed", afterClose === first, afterClose),
  ]);
}

/** @type {{ id: string, title: string, entryPoint: string, run: (ctx: Ctx) => Promise<void> }} */
const aNarrowPickersDrawerKeepsTheChoice = {
  id: "a-narrow-pickers-drawer-keeps-the-choice",
  title:
    "in a picker narrower than 1000px, the details drawer's next button and J and K show the files around the chosen one, a refused file included, and the choice stays, of one file or of several",
  entryPoint: "/e2e-fields, PDF only and Projects pickers, details drawer",
  async run(/** @type {Ctx} */ ctx) {
    const folderName = ctx.unique("Mixed");
    const mixed = await createFolder(ctx, folderName);
    await seedFiles(ctx, mixed.id, ["a.pdf", "b.png", "c.pdf"]);
    const projects = await boundFolder(ctx, "verify.projects");
    await seedFiles(ctx, projects, ["a.png", "b.png", "c.png"]);
    const tab = await ctx.tab();
    await tab.page.setViewportSize({ width: 900, height: 900 });
    await tab.signIn("admin");
    await tab.goto("/e2e-fields");
    await waitForHydration(tab, 60_000);
    const pdfOpened = await openPicker(tab, "PDF only");
    await ctx.verify("the picker for one PDF opens", [
      check("the dialog", pdfOpened, pdfOpened),
    ]);
    await tab.click({
      role: "button",
      name: new RegExp(`^${folderName}`),
      within: PICKER,
    });
    await verifyStepsKeepTheChoice(ctx, tab, ["a.pdf", "b.png", "c.pdf"]);
    await tab.goto("/e2e-fields");
    await waitForHydration(tab, 60_000);
    const projectsOpened = await openPicker(tab, "Projects");
    await ctx.verify("the picker for several images opens", [
      check("the dialog", projectsOpened, projectsOpened),
    ]);
    await verifyStepsKeepTheChoice(ctx, tab, ["a.png", "b.png", "c.png"]);
    await tab.click({ role: "option", name: /^c\.png/, within: PICKER });
    await tab.click(DETAILS_BUTTON);
    await ctx.verify("the drawer sums up the two files chosen", [
      tab.shows(/2 files selected/, { timeoutMs: 10_000 }),
    ]);
    await tab.press("j");
    await tab.press("Escape");
    await tab.visible(DRAWER, { hidden: true, timeoutMs: 10_000 });
    const several = await ticked(tab);
    await ctx.verify("a.png and c.png stay chosen", [
      check("the files ticked", several === "a.png,c.png", several),
      tab.visible({ role: "button", name: /^Add 2 images/, within: PICKER }),
    ]);
  },
};

/**
 * Journeys of the details drawer in the media picker.
 *
 * @returns {{ id: string, title: string, entryPoint: string, run: (ctx: Ctx) => Promise<void> }[]} The journeys
 */
export function pickerDrawerJourneys() {
  return [aNarrowPickersDrawerKeepsTheChoice];
}
