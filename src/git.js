import { spawnSync } from "node:child_process";
import { CliError } from "./errors.js";

export const GIT_BIN = "git";

/**
 * @param {string} cwd
 * @param {string[]} args
 * @param {{ allowFail?: boolean, env?: NodeJS.ProcessEnv }} [opts]
 * @returns {string | { status: number, stdout: string, stderr: string }}
 */
export function defaultGit(cwd, args, opts = {}) {
  const result = spawnSync(GIT_BIN, args, {
    cwd,
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
    windowsHide: true,
    env: opts.env,
  });
  const stdout = result.stdout ?? "";
  const stderr = result.stderr ?? "";
  if (opts.allowFail) {
    return {
      status: result.error ? 1 : (result.status ?? 1),
      stdout,
      stderr,
    };
  }
  if (result.error) {
    if (result.error.code === "ENOENT") {
      throw new CliError("git was not found on PATH.");
    }
    throw new CliError(result.error.message);
  }
  if (result.status !== 0) {
    const err = (stderr || stdout).trim();
    throw new CliError(err || `git ${args.join(" ")} failed`, result.status ?? 1);
  }
  return stdout;
}

/**
 * @param {unknown} result
 */
export function failStatus(result) {
  if (result && typeof result === "object" && "status" in result) {
    return /** @type {{ status: number }} */ (result).status;
  }
  return 0;
}

/**
 * @param {unknown} result
 */
export function gitStdout(result) {
  if (typeof result === "string") return result;
  if (result && typeof result === "object" && "stdout" in result) {
    return String(/** @type {{ stdout: string }} */ (result).stdout);
  }
  return "";
}

/**
 * @param {unknown} result
 */
export function gitStderr(result) {
  if (result && typeof result === "object" && "stderr" in result) {
    return String(/** @type {{ stderr: string }} */ (result).stderr);
  }
  return "";
}

/**
 * Hide Git CRLF warning lines (`will be replaced by`).
 * @param {string} stderr
 */
export function filterCrlfStderr(stderr) {
  if (!stderr) return "";
  const text = String(stderr);
  const endsWithNl = text.endsWith("\n") || text.endsWith("\r\n");
  const kept = text.split(/\r?\n/).filter((line) => !line.includes("will be replaced by"));
  while (kept.length > 0 && kept[kept.length - 1] === "") {
    kept.pop();
  }
  if (kept.length === 0) return "";
  return kept.join("\n") + (endsWithNl ? "\n" : "");
}

/**
 * @param {string} stdout
 * @returns {string[]}
 */
export function parseNameOnly(stdout) {
  return String(stdout)
    .split(/\r?\n/)
    .filter((line) => line.length > 0);
}

/**
 * @param {string} cwd
 * @param {(cwd: string, args: string[], opts?: { allowFail?: boolean }) => unknown} git
 */
export function ensureGitRepo(cwd, git) {
  try {
    const result = git(cwd, ["rev-parse", "--is-inside-work-tree"], { allowFail: true });
    const status = failStatus(result);
    const stdout = gitStdout(result);
    if (status !== 0 || stdout.trim() !== "true") {
      throw new CliError("Not a git work tree. Run this from a git repository.");
    }
  } catch (err) {
    if (err instanceof CliError) throw err;
    throw new CliError("Not a git work tree. Run this from a git repository.");
  }
}
