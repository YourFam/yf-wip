import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  destroy,
  git,
  lastCommitFiles,
  lastCommitMessage,
  lastCommitSubject,
  makeRepo,
  MINUS,
  noGit,
  porcelain,
  runCli,
  writeRel,
} from "./helpers.js";
import { CliError } from "../src/errors.js";
import { GIT_BIN } from "../src/git.js";

const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..", "src");

test("not a git repo → exit 1, no commit", () => {
  const dir = mkdtempSync(join(tmpdir(), "yf-wip-nogit-"));
  try {
    const r = runCli(["--all"], dir);
    assert.equal(r.code, 1);
    assert.match(r.err, /Not a git work tree\. Run this from a git repository\./);
    assert.ok(r.error instanceof CliError);
  } finally {
    destroy(dir);
  }
});

test("clean tree, all mode → Nothing to commit, exit 1", () => {
  const dir = makeRepo();
  try {
    const r = runCli(["--all"], dir);
    assert.equal(r.code, 1);
    assert.match(r.err, /Warning: Nothing to commit\./);
    assert.equal(lastCommitSubject(dir), "initial");
  } finally {
    destroy(dir);
  }
});

test("dirty unstaged file, all mode → add -A, commit, subject 🚧 1 file", () => {
  const dir = makeRepo();
  try {
    writeRel(dir, "note.md", "hello\n");
    const r = runCli(["--all"], dir);
    assert.equal(r.code, 0, r.err);
    const subject = lastCommitSubject(dir);
    assert.match(subject, /^🚧 1 file/);
    assert.match(subject, /\+/);
    assert.equal(lastCommitFiles(dir).includes("note.md"), true);
    const msg = lastCommitMessage(dir);
    assert.match(msg, /✨ New \(1\):/);
    assert.doesNotMatch(msg, /^feat:/m);
    assert.doesNotMatch(msg, /WHY/);
    assert.doesNotMatch(msg, /WHAT CHANGED/);
    const add = r.gitCalls.find((a) => a.includes("add"));
    assert.deepEqual(add, ["-c", "core.autocrlf=false", "add", "-A"]);
    const commit = r.gitCalls.find((a) => a.includes("commit"));
    assert.equal(commit[0], "-c");
    assert.equal(commit[1], "core.autocrlf=false");
    assert.equal(commit[2], "commit");
    assert.equal(commit[3], "-m");
  } finally {
    destroy(dir);
  }
});

test("--staged commits only staged path; unstaged stays dirty", () => {
  const dir = makeRepo();
  try {
    writeRel(dir, "staged.ts", "export const a = 1;\n");
    writeRel(dir, "dirty.ts", "export const b = 2;\n");
    git(dir, ["add", "staged.ts"]);
    const r = runCli(["--staged"], dir);
    assert.equal(r.code, 0, r.err);
    const files = lastCommitFiles(dir);
    assert.deepEqual(files, ["staged.ts"]);
    const status = porcelain(dir);
    assert.match(status, /dirty\.ts/);
    assert.doesNotMatch(status, /staged\.ts/);
    assert.equal(
      r.gitCalls.some((a) => a.includes("add")),
      false,
    );
  } finally {
    destroy(dir);
  }
});

test("--staged with empty index (dirty unstaged ok) → warning, no git add", () => {
  const dir = makeRepo();
  try {
    writeRel(dir, "loose.txt", "x\n");
    const r = runCli(["--staged"], dir);
    assert.equal(r.code, 1);
    assert.match(r.err, /Warning: No staged changes to commit\./);
    assert.equal(lastCommitSubject(dir), "initial");
    assert.match(porcelain(dir), /loose\.txt/);
    assert.equal(
      r.gitCalls.some((a) => a.includes("add")),
      false,
    );
  } finally {
    destroy(dir);
  }
});

test("subject uses 🚧, ·, unicode minus for deletes, 1 file vs N files", () => {
  const dir = makeRepo();
  try {
    writeRel(dir, "keep.md", "k\n");
    writeRel(dir, "gone.md", "g\n");
    git(dir, ["add", "-A"]);
    git(dir, ["commit", "-m", "seed"]);
    writeRel(dir, "keep.md", "k2\n");
    writeRel(dir, "new.ts", "n\n");
    git(dir, ["rm", "gone.md"]);
    git(dir, ["add", "keep.md", "new.ts"]);
    const r = runCli(["--staged"], dir);
    assert.equal(r.code, 0, r.err);
    const subject = lastCommitSubject(dir);
    assert.match(subject, /^🚧 3 files/);
    assert.match(subject, / · /);
    assert.match(subject, /\+1 new/);
    assert.match(subject, /~1 mod/);
    assert.equal(subject.includes(`${MINUS}1 del`), true);
    const msg = lastCommitMessage(dir);
    const mod = msg.indexOf("📝 Modified");
    const neu = msg.indexOf("✨ New");
    const del = msg.indexOf("🗑️ Deleted");
    assert.ok(mod >= 0 && neu > mod && del > neu);
  } finally {
    destroy(dir);
  }
});

test("jpeg and jpg share one group; .gitignore is dotfile", () => {
  const dir = makeRepo();
  try {
    writeRel(dir, "a.jpg", "j");
    writeRel(dir, "b.jpeg", "j");
    writeRel(dir, ".gitignore", "node_modules\n");
    const r = runCli(["--all"], dir);
    assert.equal(r.code, 0, r.err);
    const msg = lastCommitMessage(dir);
    assert.match(msg, /JPEG \(\.jpg\/\.jpeg\) — 2/);
    assert.match(msg, /⚙️ Dotfile — 1/);
    assert.match(msg, /\.gitignore/);
    assert.doesNotMatch(msg, /no-extension/);
  } finally {
    destroy(dir);
  }
});

test("--print-alias prints alias.ca and alias.cs, no git, no gitconfig write", () => {
  const r = runCli(["--print-alias"], "/no-such-repo", { git: noGit() });
  assert.equal(r.code, 0);
  assert.match(r.out, /alias\.ca/);
  assert.match(r.out, /alias\.cs/);
  assert.match(r.out, /npx --yes @yourfam\/yf-wip --all/);
  assert.match(r.out, /--staged/);
  assert.doesNotMatch(r.out, /git-scripts/);
  assert.equal(r.gitCalls.length, 0);
});

test("--help / --version do not call git", () => {
  const help = runCli(["--help"], "/no-such-repo", { git: noGit() });
  assert.equal(help.code, 0);
  assert.match(help.out, /yf-wip/);
  const ver = runCli(["--version"], "/no-such-repo", { git: noGit(), version: "0.1.0" });
  assert.equal(ver.code, 0);
  assert.match(ver.out, /0\.1\.0/);
});

test("bare argv → exit 1, no git", () => {
  const r = runCli([], "/no-such-repo", { git: noGit() });
  assert.equal(r.code, 1);
  assert.match(r.err, /Missing mode: use --all or --staged/);
  assert.equal(r.gitCalls.length, 0);
});

test("--all and -a add -A then commit", () => {
  for (const flag of ["--all", "-a"]) {
    const dir = makeRepo();
    try {
      writeRel(dir, "note.md", "hello\n");
      const r = runCli([flag], dir);
      assert.equal(r.code, 0, `${flag}: ${r.err}`);
      assert.match(lastCommitSubject(dir), /^🚧 1 file/);
      const add = r.gitCalls.find((a) => a.includes("add"));
      assert.deepEqual(add, ["-c", "core.autocrlf=false", "add", "-A"]);
    } finally {
      destroy(dir);
    }
  }
});

test("unknown flag → exit 1, no git", () => {
  const r = runCli(["--message"], "/no-such-repo", { git: noGit() });
  assert.equal(r.code, 1);
  assert.match(r.err, /Unknown flag: --message/);
});

test("--all with --staged → exit 1, no git", () => {
  const r = runCli(["--all", "--staged"], "/no-such-repo", { git: noGit() });
  assert.equal(r.code, 1);
  assert.match(r.err, /Use either --all or --staged, not both/);
});

test("core.autocrlf=false on add and commit (fake git)", () => {
  /** @type {string[][]} */
  const calls = [];
  const gitFn = (_cwd, args, opts = {}) => {
    calls.push([...args]);
    const key = args.join(" ");
    if (key.includes("rev-parse --is-inside-work-tree")) {
      return opts.allowFail ? { status: 0, stdout: "true\n", stderr: "" } : "true\n";
    }
    if (args.includes("add")) {
      return opts.allowFail ? { status: 0, stdout: "", stderr: "" } : "";
    }
    if (args.includes("--quiet")) {
      return { status: 1, stdout: "", stderr: "" };
    }
    if (args.includes("--name-only") && args.includes("MRT")) {
      return "a.ts\n";
    }
    if (args.includes("--name-only")) {
      return "";
    }
    if (args.includes("commit")) {
      return opts.allowFail ? { status: 0, stdout: "[main abc] ok\n", stderr: "" } : "";
    }
    return opts.allowFail ? { status: 0, stdout: "", stderr: "" } : "";
  };
  const r = runCli(["--all"], "/repo", { git: gitFn });
  assert.equal(r.code, 0, r.err);
  const add = calls.find((a) => a.includes("add"));
  const commit = calls.find((a) => a.includes("commit"));
  assert.deepEqual(add.slice(0, 4), ["-c", "core.autocrlf=false", "add", "-A"]);
  assert.deepEqual(commit.slice(0, 4), ["-c", "core.autocrlf=false", "commit", "-m"]);
});

test("does not spawn bash", () => {
  assert.equal(GIT_BIN, "git");
  const files = ["args.js", "errors.js", "git.js", "groups.js", "index.js", "message.js"];
  for (const f of files) {
    const text = readFileSync(join(srcDir, f), "utf8");
    assert.doesNotMatch(text, /\bbash\b/, f);
    assert.doesNotMatch(text, /spawnSync\(\s*["']bash["']/);
    assert.doesNotMatch(text, /execFile\(\s*["']bash["']/);
  }
  const gitSrc = readFileSync(join(srcDir, "git.js"), "utf8");
  assert.match(gitSrc, /spawnSync\(\s*GIT_BIN/);
});

test("filters CRLF 'will be replaced by' from git stderr", () => {
  const gitFn = (_cwd, args, opts = {}) => {
    const key = args.join(" ");
    if (key.includes("rev-parse --is-inside-work-tree")) {
      return { status: 0, stdout: "true\n", stderr: "" };
    }
    if (args.includes("add")) {
      return {
        status: 0,
        stdout: "",
        stderr: "warning: LF will be replaced by CRLF in a.ts\n",
      };
    }
    if (args.includes("--quiet")) {
      return { status: 1, stdout: "", stderr: "" };
    }
    if (args.includes("--name-only") && args.includes("MRT")) {
      return "a.ts\n";
    }
    if (args.includes("--name-only")) {
      return "";
    }
    if (args.includes("commit")) {
      return {
        status: 0,
        stdout: "[main abc] ok\n",
        stderr: "warning: LF will be replaced by CRLF in a.ts\nother error\n",
      };
    }
    return opts.allowFail ? { status: 0, stdout: "", stderr: "" } : "";
  };
  const r = runCli(["--all"], "/repo", { git: gitFn });
  assert.equal(r.code, 0);
  assert.doesNotMatch(r.err, /will be replaced by/);
  assert.match(r.err, /other error/);
});
