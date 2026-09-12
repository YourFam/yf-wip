import assert from "node:assert/strict";
import { test } from "node:test";
import { helpText, parseArgs, printAliasText } from "../src/args.js";
import { CliError } from "../src/errors.js";

const sh = (...rest) => ["node", "yf-wip", ...rest];

function throwsMessage(fn, re) {
  assert.throws(fn, (err) => {
    assert.ok(err instanceof CliError);
    assert.equal(err.exitCode, 1);
    assert.match(err.message, re);
    assert.match(err.message, /yf-wip --help/);
    return true;
  });
}

test("bare argv is all mode", () => {
  const a = parseArgs(sh());
  assert.equal(a.mode, "all");
  assert.equal(a.help, false);
  assert.equal(a.version, false);
  assert.equal(a.printAlias, false);
});

test("--all and -a are all mode", () => {
  for (const flag of ["--all", "-a"]) {
    const a = parseArgs(sh(flag));
    assert.equal(a.mode, "all", flag);
  }
});

test("--staged and -s are staged mode", () => {
  for (const flag of ["--staged", "-s"]) {
    const a = parseArgs(sh(flag));
    assert.equal(a.mode, "staged", flag);
  }
});

test("--all and --staged together abort", () => {
  throwsMessage(() => parseArgs(sh("--all", "--staged")), /Use either --all or --staged, not both/);
  throwsMessage(() => parseArgs(sh("-a", "-s")), /Use either --all or --staged, not both/);
});

test("help and version", () => {
  assert.equal(parseArgs(sh("--help")).help, true);
  assert.equal(parseArgs(sh("-h")).help, true);
  assert.equal(parseArgs(sh("--version")).version, true);
  assert.equal(parseArgs(sh("-V")).version, true);
});

test("--print-alias", () => {
  const a = parseArgs(sh("--print-alias"));
  assert.equal(a.printAlias, true);
  assert.match(printAliasText(), /alias\.ca/);
  assert.match(printAliasText(), /alias\.cs/);
  assert.match(printAliasText(), /@yourfam\/yf-wip/);
  assert.match(printAliasText(), /--staged/);
});

test("unknown flag", () => {
  throwsMessage(() => parseArgs(sh("--message")), /Unknown flag: --message/);
  throwsMessage(() => parseArgs(sh("--dry-run")), /Unknown flag: --dry-run/);
});

test("unknown positional", () => {
  throwsMessage(() => parseArgs(sh("ca")), /Unknown argument: ca/);
});

test("help text names the command and modes", () => {
  const t = helpText();
  assert.match(t, /^yf-wip /);
  assert.match(t, /--all/);
  assert.match(t, /--staged/);
  assert.match(t, /--print-alias/);
  assert.doesNotMatch(t, /There is no --all flag/);
  assert.doesNotMatch(t, /git-scripts/);
  assert.doesNotMatch(t, /Friend one-liners/);
});
