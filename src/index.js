import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { helpText, parseArgs, printAliasText } from "./args.js";
import { CliError } from "./errors.js";
import {
  defaultGit,
  ensureGitRepo,
  failStatus,
  filterCrlfStderr,
  gitStderr,
  gitStdout,
  parseNameOnly,
} from "./git.js";
import { buildMessage } from "./message.js";

const pkg = JSON.parse(
  readFileSync(
    path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "package.json"),
    "utf8",
  ),
);

const ADD_ARGS = ["-c", "core.autocrlf=false", "add", "-A"];
const COMMIT_PREFIX = ["-c", "core.autocrlf=false", "commit", "-m"];

function defaultDeps() {
  return {
    cwd: process.cwd(),
    version: pkg.version,
    git: defaultGit,
    log: (msg) => console.log(msg),
    err: (msg) => console.error(msg),
    write: (s) => process.stdout.write(s),
    writeErr: (s) => process.stderr.write(s),
  };
}

/**
 * @param {unknown} result
 * @param {ReturnType<typeof defaultDeps>} deps
 */
function emitGitIo(result, deps) {
  const stdout = gitStdout(result);
  if (stdout) deps.write(stdout);
  const stderr = filterCrlfStderr(gitStderr(result));
  if (stderr) deps.writeErr(stderr);
}

/**
 * @param {string[]} argv
 * @param {Partial<ReturnType<typeof defaultDeps>>} [overrides]
 * @returns {number}
 */
export function main(argv, overrides = {}) {
  const deps = { ...defaultDeps(), ...overrides };
  const args = parseArgs(argv);

  if (args.help) {
    deps.log(helpText());
    return 0;
  }
  if (args.version) {
    deps.log(deps.version);
    return 0;
  }
  if (args.printAlias) {
    deps.log(printAliasText());
    return 0;
  }

  const cwd = deps.cwd;
  ensureGitRepo(cwd, deps.git);

  if (args.mode === "all") {
    const addResult = deps.git(cwd, ADD_ARGS, { allowFail: true });
    emitGitIo(addResult, deps);
    const addStatus = failStatus(addResult);
    if (addStatus !== 0) {
      return addStatus;
    }
  }

  const quiet = deps.git(cwd, ["diff", "--cached", "--quiet"], { allowFail: true });
  const quietStatus = failStatus(quiet);
  if (quietStatus !== 0 && quietStatus !== 1) {
    emitGitIo(quiet, deps);
    const err = gitStderr(quiet).trim() || gitStdout(quiet).trim();
    throw new CliError(err || "git diff --cached --quiet failed", quietStatus);
  }
  if (quietStatus === 0) {
    deps.err(
      args.mode === "all"
        ? "Warning: Nothing to commit."
        : "Warning: No staged changes to commit.",
    );
    return 1;
  }

  const modified = parseNameOnly(
    gitStdout(deps.git(cwd, ["diff", "--cached", "--name-only", "--diff-filter=MRT"])),
  );
  const added = parseNameOnly(
    gitStdout(deps.git(cwd, ["diff", "--cached", "--name-only", "--diff-filter=AC"])),
  );
  const deleted = parseNameOnly(
    gitStdout(deps.git(cwd, ["diff", "--cached", "--name-only", "--diff-filter=D"])),
  );

  const msg = buildMessage({ modified, added, deleted });
  const commitResult = deps.git(cwd, [...COMMIT_PREFIX, msg], { allowFail: true });
  emitGitIo(commitResult, deps);
  const commitStatus = failStatus(commitResult);
  if (commitStatus !== 0) {
    return commitStatus;
  }
  return 0;
}

/**
 * @param {string[]} argv
 */
export function run(argv) {
  try {
    const code = main(argv);
    process.exit(typeof code === "number" ? code : 0);
  } catch (err) {
    const message = err instanceof CliError ? err.message : err.message || String(err);
    console.error(message);
    process.exit(err instanceof CliError ? err.exitCode : 1);
  }
}
