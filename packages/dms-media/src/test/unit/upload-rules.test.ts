import { expect } from "chai";
import { configureMediaModule } from "../../config";
import { suggestFreeNames } from "../../upload-names";
import {
  expectedImageFormat,
  isUploadTypeAllowed,
  mimetypeMatches,
} from "../../upload-policy";

describe("[unit] upload rules — free names and accepted types", () => {
  after(() => {
    configureMediaModule({});
  });

  it("numbers duplicates from (2), ignoring case and earlier files of the batch", () => {
    expect(
      suggestFreeNames(
        ["photo.jpg", "photo (2).jpg"],
        ["PHOTO.jpg", "photo.jpg", "new.jpg", "new.jpg", "README"],
      ),
    ).to.deep.equal([
      "PHOTO (3).jpg",
      "photo (4).jpg",
      null,
      "new (2).jpg",
      null,
    ]);
  });

  it("continues an existing copy number and keeps names without extension", () => {
    expect(
      suggestFreeNames(["shot (2).png", "notes"], ["shot (2).png", "notes"]),
    ).to.deep.equal(["shot (3).png", "notes (2)"]);
  });

  it("numbers a copy of a name that ends in a number too long to count from", () => {
    const longest = "x (999999999).jpg";
    const tooLong = "x (9007199254740992).jpg";
    expect(
      suggestFreeNames([longest, tooLong], [longest, tooLong, tooLong]),
    ).to.deep.equal([
      "x (1000000000).jpg",
      "x (9007199254740992) (2).jpg",
      "x (9007199254740992) (3).jpg",
    ]);
  });

  it("matches mimetypes exactly or by prefix, ignoring case and parameters", () => {
    expect(mimetypeMatches("IMAGE/PNG", ["image/*"])).to.equal(true);
    expect(
      mimetypeMatches("text/plain; charset=utf-8", ["text/plain"]),
    ).to.equal(true);
    expect(mimetypeMatches("application/pdf", ["image/*"])).to.equal(false);
    expect(mimetypeMatches("application/pdf", ["*/*"])).to.equal(true);
  });

  it("refuses HTML and PHP by type or extension, whatever the configuration", () => {
    configureMediaModule({ allowedMimetypes: ["text/*", "application/*"] });
    expect(isUploadTypeAllowed("page.txt", "text/html")).to.equal(false);
    expect(isUploadTypeAllowed("page.HTML", "text/plain")).to.equal(false);
    expect(isUploadTypeAllowed("doc.xhtml", "application/xml")).to.equal(false);
    expect(isUploadTypeAllowed("shell.php", "text/plain")).to.equal(false);
    expect(isUploadTypeAllowed("shell.PHTML", "image/jpeg")).to.equal(false);
    expect(isUploadTypeAllowed("shell.txt", "application/x-php")).to.equal(
      false,
    );
    expect(isUploadTypeAllowed("notes.txt", "text/plain")).to.equal(true);
    configureMediaModule({});
    expect(
      isUploadTypeAllowed("setup.exe", "application/x-msdownload"),
    ).to.equal(false);
    expect(
      isUploadTypeAllowed(
        "deck.pptx",
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      ),
    ).to.equal(true);
  });

  it("refuses a type that names several, or HTML before a space, and keeps codec lists", () => {
    configureMediaModule({
      allowedMimetypes: ["image/*", "text/*", "video/*"],
    });
    for (const mimetype of [
      "image/x,text/html",
      "image/png, image/svg+xml",
      "image/x;a=b,text/html",
      "text/html x",
    ])
      expect(isUploadTypeAllowed("a.png", mimetype), mimetype).to.equal(false);
    for (const mimetype of [
      "video/webm;codecs=vp8,opus",
      'video/mp4; codecs="avc1.4d401e, mp4a.40.2"',
    ])
      expect(isUploadTypeAllowed("a.webm", mimetype), mimetype).to.equal(true);
    configureMediaModule({});
  });

  it("expects a decodable format only for raster types sharp reads", () => {
    expect(expectedImageFormat("image/png")).to.equal("png");
    expect(expectedImageFormat("image/svg+xml")).to.equal(undefined);
    expect(expectedImageFormat("image/x-icon")).to.equal(undefined);
  });

  it("expects no decodable format for a type named like an Object.prototype member", () => {
    for (const mimetype of [
      "constructor",
      "toString",
      "__proto__",
      "Constructor; x=y",
    ]) {
      expect(expectedImageFormat(mimetype), mimetype).to.equal(undefined);
    }
  });
});
