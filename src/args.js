import { CliError } from "./errors.js";

/**
 * @typedef {object} ParsedArgs
 * @property {boolean} help
 * @property {boolean} version
 * @property {boolean} printAlias
 * @property {"all" | "staged"} mode
 */

/**
 * @param {string[]} argv process.argv
 * @returns {ParsedArgs}
 */
export function parseArgs(argv) {
  const args = argv.slice(2);
  let help = false;
  let version = false;
  let printAlias = false;
  let staged = false;
  let all = false;

  for (const a of args) {
    if (a === "--help" || a === "-h") {
      help = true;
    } else if (a === "--version" || a === "-V") {
      version = true;
    } else if (a === "--print-alias") {
      printAlias = true;
    } else if (a === "--staged" || a === "-s") {
      staged = true;
    } else if (a === "--all" || a === "-a") {
      all = true;
    } else if (a.startsWith("-")) {
      throw new CliError(`Unknown flag: ${a}\nSee yf-wip --help`);
    } else {
      throw new CliError(`Unknown argument: ${a}\nSee yf-wip --help`);
    }
  }

  if (staged && all) {
    throw new CliError(`Use either --all or --staged, not both.\nSee yf-wip --help`);
  }

  if (!help && !version && !printAlias && !staged && !all) {
    throw new CliError(`Missing mode: use --all or --staged.\nSee yf-wip --help`);
  }

  return {
    help,
    version,
    printAlias,
    mode: staged ? "staged" : "all",
  };
}

export function helpText() {
  return `yf-wip — WIP git commit from file counts (no AI)

Usage:
  yf-wip --all           git add -A, then WIP-commit the index
  yf-wip --staged        WIP-commit the current index only (no git add)
  yf-wip --print-alias   Print git ca / git cs alias lines (does not write gitconfig)
  yf-wip --help
  yf-wip --version

Modes (exactly one per run):
  --all, -a              All: add -A then commit
  --staged, -s           Staged only (do not git add)

Standard:
  --print-alias          Print alias.ca / alias.cs lines; no git
  --help, -h             Usage (no git)
  --version, -V          Version (no git)

yf-wip with no arguments fails. Unknown flags abort before git.

Does not run your test suite. No GitHub token. No LLM. Node 20+.`;
}

export function printAliasText() {
  return `git config --global alias.ca "!npx --yes @yourfam/yf-wip --all"
git config --global alias.cs "!npx --yes @yourfam/yf-wip --staged"`;
}
