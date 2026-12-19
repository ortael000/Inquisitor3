// Tests the rules that decide whether a fetched text is kept, cleaned, rejected, or flagged.
import assert from "node:assert/strict";
import { test } from "node:test";
import { validateFullText } from "../validateFullText.ts";

const item = {
  title: "Nvidia halts China shipments of some AI chips",
  summaryEn: "Nvidia halted shipments of compliant accelerators to China because of new export rules.",
  language: "en",
};
const paragraph = "Nvidia has halted shipments of accelerators to China after new export rules, people familiar said today.";
const article = Array.from({ length: 9 }, () => paragraph).join("\n");

test("keeps a normal article unchanged", () => {
  assert.deepEqual(validateFullText(article, item), { text: article, rejectReason: null, flagged: false, overlap: 7 / 9 });
});

test("rejects a short text unless it holds the title", () => {
  const teaser = `Takeaways by Bloomberg AI\n${paragraph}`;
  assert.equal(validateFullText(teaser, item).rejectReason, "too short without title");
  assert.equal(validateFullText(teaser, item).text, null);
  const short = `NVIDIA halts China shipments of some AI chips!\n${paragraph}`;
  assert.equal(validateFullText(short, item).text, short);
});

test("removes a leading banner and menu and keeps the article", () => {
  const banner = [
    "Skip to main content", "Markets", "[Sign in](https://example.com/account/login?next=a-very-long-address-that-goes-on)",
    "We use cookies", "Accept all",
  ].join("\n");
  assert.equal(validateFullText(`${banner}\n${article}`, item).text, article);
});

test("rejects a banner with too little behind it, even with the title", () => {
  const text = `Accept all cookies\nSubscribe\n${item.title}\n${paragraph}`;
  assert.equal(validateFullText(text, item).rejectReason, "banner without content");
  assert.equal(validateFullText("Menu\nSign in\nSubscribe to our newsletter", item).rejectReason, "banner without content");
});

test("leaves a banner word inside the article alone", () => {
  const text = `${article}\nSubscribe to our newsletter`;
  assert.equal(validateFullText(text, item).text, text);
});

test("flags an unrelated text without removing it", () => {
  const other = "The bakery on the corner sells bread and cakes to the whole neighbourhood every single morning. ".repeat(10);
  const result = validateFullText(other, item);
  assert.equal(result.flagged, true);
  assert.equal(result.text, other.trim());
  assert.ok(result.overlap < 0.25);
});

test("never flags a text that is not in English", () => {
  const french = "La boulangerie du coin vend du pain et des gâteaux à tout le quartier chaque matin. ".repeat(12);
  const result = validateFullText(french, { ...item, language: "fr" });
  assert.equal(result.flagged, false);
  assert.equal(result.text, french.trim());
});
