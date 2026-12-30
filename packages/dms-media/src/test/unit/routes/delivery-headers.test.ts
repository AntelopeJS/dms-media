import { expect } from "chai";
import {
  attachmentDisposition,
  contentDisposition,
  contentSecurityPolicy,
  normalizedMimetype,
} from "../../../routes/media/delivery-headers";

describe("[unit] routes/media/delivery-headers — active content", () => {
  it("sandboxes SVG but keeps it inline", () => {
    expect(contentSecurityPolicy("image/svg+xml")).to.equal("sandbox");
    expect(contentDisposition("image/svg+xml", "logo.svg")).to.match(
      /^inline;/,
    );
  });

  it("downloads HTML whatever its parameters", () => {
    expect(contentDisposition("text/html; charset=utf-8", "a.html")).to.match(
      /^attachment;/,
    );
    expect(contentSecurityPolicy("TEXT/HTML")).to.equal("sandbox");
  });

  for (const mimetype of [
    "image/SVG+XML; charset=utf-8",
    "image/svg+xml x",
    "image/svg+xml\tx",
    "image/svg+xml(x",
    "image/svg+xml,",
  ]) {
    it(`reads ${JSON.stringify(mimetype)} as an SVG`, () => {
      expect(normalizedMimetype(mimetype)).to.equal("image/svg+xml");
      expect(contentSecurityPolicy(mimetype)).to.equal("sandbox");
      expect(contentDisposition(mimetype, "logo.svg")).to.match(/^inline;/);
    });
  }

  for (const mimetype of [
    "image/png, image/svg+xml",
    "image/svg+xml, image/png",
    "image/x;a=b,text/html",
    "image/x,multipart/x-mixed-replace",
  ]) {
    it(`downloads ${JSON.stringify(mimetype)}, which names two types, as bytes`, () => {
      expect(normalizedMimetype(mimetype)).to.equal("application/octet-stream");
      expect(contentSecurityPolicy(mimetype)).to.equal("sandbox");
      expect(contentDisposition(mimetype, "a.png")).to.match(/^attachment;/);
    });
  }

  for (const mimetype of [
    "text/html x",
    "text/xsl",
    "application/rss+xml",
    "application/mathml+xml",
    "multipart/x-mixed-replace; boundary=b",
  ]) {
    it(`downloads a ${mimetype} document`, () => {
      expect(contentSecurityPolicy(mimetype)).to.equal("sandbox");
      expect(contentDisposition(mimetype, "a.xml")).to.match(/^attachment;/);
    });
  }

  for (const mimetype of [
    "video/webm;codecs=vp8,opus",
    'video/mp4; codecs="avc1.4d401e, mp4a.40.2"',
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ]) {
    it(`leaves ${mimetype} to the storage`, () => {
      expect(contentSecurityPolicy(mimetype)).to.equal(undefined);
    });
  }

  it("leaves images alone and encodes non-ASCII names", () => {
    expect(contentSecurityPolicy("image/jpeg")).to.equal(undefined);
    expect(contentDisposition("image/jpeg", "Été (1).jpg")).to.equal(
      `inline; filename="Ete (1).jpg"; filename*=UTF-8''%C3%89t%C3%A9%20%281%29.jpg`,
    );
    expect(attachmentDisposition("Été (1).zip")).to.equal(
      `attachment; filename="Ete (1).zip"; filename*=UTF-8''%C3%89t%C3%A9%20%281%29.zip`,
    );
  });
});
