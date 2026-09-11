import { formatExtGroups } from "./groups.js";

const MINUS = "\u2212";

/**
 * @param {{ modified: string[], added: string[], deleted: string[] }} files
 */
export function buildMessage(files) {
  const modified = files.modified;
  const added = files.added;
  const deleted = files.deleted;
  const mc = modified.length;
  const nc = added.length;
  const dc = deleted.length;
  const total = mc + nc + dc;

  let subject = total === 1 ? "🚧 1 file" : `🚧 ${total} files`;
  if (nc > 0) subject += ` · +${nc} new`;
  if (mc > 0) subject += ` · ~${mc} mod`;
  if (dc > 0) subject += ` · ${MINUS}${dc} del`;

  /** @type {string[]} */
  const sections = [];
  if (mc > 0) {
    sections.push(`📝 Modified (${mc}):\n${formatExtGroups(modified)}`);
  }
  if (nc > 0) {
    sections.push(`✨ New (${nc}):\n${formatExtGroups(added)}`);
  }
  if (dc > 0) {
    sections.push(`🗑️ Deleted (${dc}):\n${formatExtGroups(deleted)}`);
  }

  const body = sections.join("\n\n");
  return `${subject}\n\n${body}\n`;
}
