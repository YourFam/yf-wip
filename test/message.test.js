import assert from "node:assert/strict";
import { test } from "node:test";
import { buildMessage } from "../src/message.js";
import { MINUS } from "./helpers.js";

test("subject 1 file vs N files; parts only when non-zero", () => {
  const one = buildMessage({
    modified: ["a.ts"],
    added: [],
    deleted: [],
  });
  assert.match(one, /^🚧 1 file · ~1 mod\n/);
  assert.doesNotMatch(one, /new/);
  assert.doesNotMatch(one, /del/);

  const many = buildMessage({
    modified: ["a.ts", "b.ts"],
    added: ["n.md"],
    deleted: ["gone.txt"],
  });
  assert.match(many, new RegExp(`^🚧 4 files · \\+1 new · ~2 mod · ${MINUS}1 del\\n`));
});

test("body section order Modified → New → Deleted; omit empty", () => {
  const msg = buildMessage({
    modified: ["a.ts"],
    added: ["n.md"],
    deleted: ["gone.txt"],
  });
  const mod = msg.indexOf("📝 Modified (1):");
  const neu = msg.indexOf("✨ New (1):");
  const del = msg.indexOf("🗑️ Deleted (1):");
  assert.ok(mod >= 0 && neu > mod && del > neu);

  const noDel = buildMessage({
    modified: ["a.ts"],
    added: ["n.md"],
    deleted: [],
  });
  assert.doesNotMatch(noDel, /Deleted/);

  const onlyNew = buildMessage({
    modified: [],
    added: ["n.md"],
    deleted: [],
  });
  assert.doesNotMatch(onlyNew, /Modified/);
  assert.doesNotMatch(onlyNew, /Deleted/);
  assert.match(onlyNew, /✨ New \(1\):/);
});

test("message is not conventional-commits and has no WHY/WHAT CHANGED", () => {
  const msg = buildMessage({
    modified: ["src/index.js"],
    added: [],
    deleted: [],
  });
  assert.doesNotMatch(msg, /^feat:/m);
  assert.doesNotMatch(msg, /^fix:/m);
  assert.doesNotMatch(msg, /WHY/);
  assert.doesNotMatch(msg, /WHAT CHANGED/);
  assert.match(msg, /🚧/);
  assert.match(msg, / · /);
});

test("unicode minus for deletes", () => {
  const msg = buildMessage({
    modified: [],
    added: [],
    deleted: ["x.txt"],
  });
  assert.equal(msg.includes(MINUS), true);
  assert.equal(msg.includes(" -1 del"), false);
  assert.match(msg, /^🚧 1 file/);
});
