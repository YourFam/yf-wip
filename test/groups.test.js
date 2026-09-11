import assert from "node:assert/strict";
import { test } from "node:test";
import { fileTypeGroup, formatExtGroups, typePresentation } from "../src/groups.js";

test("no-extension, dotfile, jpeg→jpg, unknown ext", () => {
  assert.equal(fileTypeGroup("Makefile"), "no-extension");
  assert.equal(fileTypeGroup("path/to/LICENSE"), "no-extension");
  assert.equal(fileTypeGroup(".gitignore"), "dotfile");
  assert.equal(fileTypeGroup("dir/.gitignore"), "dotfile");
  assert.equal(fileTypeGroup("pic.JPEG"), "jpg");
  assert.equal(fileTypeGroup("pic.jpg"), "jpg");
  assert.equal(fileTypeGroup("pic.jpeg"), "jpg");
  assert.equal(fileTypeGroup("a.tsx"), "tsx");
  assert.equal(fileTypeGroup("foo.bar"), "bar");
  assert.equal(fileTypeGroup("windows\\dir\\file.MD"), "md");
});

test(".env.local is extension local, not dotfile", () => {
  assert.equal(fileTypeGroup(".env.local"), "local");
});

test("presentation table", () => {
  assert.equal(typePresentation("md").emoji, "📝");
  assert.equal(typePresentation("md").label, "Markdown");
  assert.equal(typePresentation("md").suffix, " (.md)");
  assert.equal(typePresentation("jpg").suffix, " (.jpg/.jpeg)");
  assert.equal(typePresentation("no-extension").suffix, "");
  assert.equal(typePresentation("dotfile").label, "Dotfile");
  assert.equal(typePresentation("unknown").label, "Unknown");
  const other = typePresentation("toml");
  assert.equal(other.emoji, "📁");
  assert.equal(other.label, "TOML");
  assert.equal(other.suffix, " (.toml)");
});

test("groups sort by count desc then key asc; paths C-sorted", () => {
  const text = formatExtGroups(["b.ts", "a.ts", "z.md", "pic.jpg", "pic.jpeg"]);
  const tsIdx = text.indexOf("TypeScript");
  const jpegIdx = text.indexOf("JPEG");
  const mdIdx = text.indexOf("Markdown");
  // count desc, then key asc: jpg and ts both 2 → jpg < ts, then md (1)
  assert.ok(jpegIdx >= 0 && tsIdx > jpegIdx && mdIdx > tsIdx);
  assert.match(text, /📘 TypeScript \(\.ts\) — 2/);
  assert.match(text, /🖼️ JPEG \(\.jpg\/\.jpeg\) — 2/);
  const tsBlock = text.slice(tsIdx, mdIdx);
  assert.ok(tsBlock.indexOf("a.ts") < tsBlock.indexOf("b.ts"));
});
