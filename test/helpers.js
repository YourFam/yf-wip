import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";
import { main } from "../src/index.js";
import { defaultGit } from "../src/git.js";
import { CliError } from "../src/errors.js";

export const MINUS = "\u2212";

function gitEnv() {
  return {
    ...process.env,
    GIT_AUTHOR_NAME: "Test",
    GIT_AUTHOR_EMAIL: "test@example.com",
    GIT_COMMITTER_NAME: "Test",
    GIT_COMMITTER_EMAIL: "test@example.com",
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_GLOBAL: process.platform === "win32" ? "NUL" : "/dev/null",
    GIT_CONFIG_COUNT: "1",
    GIT_CONFIG_KEY_0: "commit.gpgsign",
    GIT_CONFIG_VALUE_0: "false",
  };
}

/**
 * @param {string} cwd
 * @param {string[]} args
 */
export function git(cwd, args) {
  const result = spawnSync("git", args, {
    cwd,
    encoding: "utf8",
    windowsHide: true,
    env: gitEnv(),
  });
  if (result.status !== 0) {
    throw new Error((result.stderr || result.stdout || `git ${args.join(" ")} failed`).trim());
  }
  return result.stdout;
}

export function makeRepo() {
  const dir = mkdtempSync(join(tmpdir(), "yf-wip-"));
  git(dir, ["init", "-b", "main"]);
  git(dir, ["config", "user.name", "Test"]);
  git(dir, ["config", "user.email", "test@example.com"]);
  git(dir, ["config", "commit.gpgsign", "false"]);
  writeFileSync(join(dir, "README.md"), "root\n");
  git(dir, ["add", "README.md"]);
  git(dir, ["commit", "-m", "initial"]);
  return dir;
}

/**
 * @param {string} dir
 * @param {string} rel
 * @param {string} content
 */
export function writeRel(dir, rel, content) {
  const full = join(dir, rel);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, content);
}

/**
 * @param {string} dir
 */
export function destroy(dir) {
  try {
    rmSync(dir, { recursive: true, force: true });
  } catch {
    // Windows can briefly lock .git
  }
}

/**
 * @param {string[]} argv
 * @param {string} cwd
 * @param {object} [extra]
 */
export function runCli(argv, cwd, extra = {}) {
  const out = [];
  const err = [];
  /** @type {string[][]} */
  const gitCalls = [];
  const gitFn =
    extra.git ||
    ((c, args, opts = {}) => {
      gitCalls.push([...args]);
      return defaultGit(c, args, { ...opts, env: gitEnv() });
    });

  try {
    const code = main(["node", "yf-wip", ...argv], {
      cwd,
      version: extra.version || "0.1.0",
      git: gitFn,
      log: (m) => out.push(String(m)),
      err: (m) => err.push(String(m)),
      write: (s) => out.push(String(s)),
      writeErr: (s) => err.push(String(s)),
    });
    return {
      code: code ?? 0,
      out: out.join(""),
      err: err.join("\n"),
      gitCalls,
    };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return {
      code: e instanceof CliError ? e.exitCode : 1,
      out: out.join(""),
      err: message,
      error: e,
      gitCalls,
    };
  }
}

export function noGit() {
  return () => {
    throw new Error("git should not be called");
  };
}

export function lastCommitMessage(dir) {
  return git(dir, ["log", "-1", "--format=%B"]);
}

export function lastCommitSubject(dir) {
  return git(dir, ["log", "-1", "--format=%s"]).trim();
}

export function lastCommitFiles(dir) {
  return git(dir, ["diff-tree", "--no-commit-id", "--name-only", "-r", "HEAD"])
    .split(/\r?\n/)
    .filter(Boolean);
}

export function porcelain(dir) {
  return git(dir, ["status", "--porcelain"]);
}
