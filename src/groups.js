/** @type {Record<string, { emoji: string, label: string, suffix: string }>} */
const PRESENTATION = {
  md: { emoji: "📝", label: "Markdown", suffix: " (.md)" },
  ts: { emoji: "📘", label: "TypeScript", suffix: " (.ts)" },
  tsx: { emoji: "⚛️", label: "TypeScript React", suffix: " (.tsx)" },
  js: { emoji: "📙", label: "JavaScript", suffix: " (.js)" },
  jsx: { emoji: "⚛️", label: "JavaScript React", suffix: " (.jsx)" },
  json: { emoji: "🧾", label: "JSON", suffix: " (.json)" },
  yml: { emoji: "⚙️", label: "YAML", suffix: " (.yml)" },
  yaml: { emoji: "⚙️", label: "YAML", suffix: " (.yaml)" },
  py: { emoji: "🐍", label: "Python", suffix: " (.py)" },
  html: { emoji: "🌐", label: "HTML", suffix: " (.html)" },
  css: { emoji: "🎨", label: "CSS", suffix: " (.css)" },
  scss: { emoji: "🎨", label: "SCSS", suffix: " (.scss)" },
  sh: { emoji: "🖥️", label: "Shell Script", suffix: " (.sh)" },
  ps1: { emoji: "🖥️", label: "PowerShell Script", suffix: " (.ps1)" },
  jpg: { emoji: "🖼️", label: "JPEG", suffix: " (.jpg/.jpeg)" },
  png: { emoji: "🖼️", label: "PNG", suffix: " (.png)" },
  svg: { emoji: "🖼️", label: "SVG", suffix: " (.svg)" },
  gif: { emoji: "🖼️", label: "GIF", suffix: " (.gif)" },
  webp: { emoji: "🖼️", label: "WebP", suffix: " (.webp)" },
  ico: { emoji: "🖼️", label: "Icon", suffix: " (.ico)" },
  "no-extension": { emoji: "📄", label: "No Extension", suffix: "" },
  dotfile: { emoji: "⚙️", label: "Dotfile", suffix: "" },
  unknown: { emoji: "📁", label: "Unknown", suffix: "" },
};

/**
 * @param {string} file
 */
export function fileTypeGroup(file) {
  const normalized = String(file).replaceAll("\\", "/");
  const slash = normalized.lastIndexOf("/");
  const base = slash >= 0 ? normalized.slice(slash + 1) : normalized;

  if (!base.includes(".")) {
    return "no-extension";
  }

  // Leading dot, no other dots (.gitignore)
  if (base.startsWith(".") && !base.slice(1).includes(".")) {
    return "dotfile";
  }

  const ext = base.slice(base.lastIndexOf(".") + 1).toLowerCase();
  if (!ext) return "unknown";
  if (ext === "jpeg") return "jpg";
  return ext;
}

/**
 * @param {string} key
 */
export function typePresentation(key) {
  const known = PRESENTATION[key];
  if (known) return known;
  return {
    emoji: "📁",
    label: String(key).toUpperCase(),
    suffix: ` (.${key})`,
  };
}

/**
 * @param {string} a
 * @param {string} b
 */
export function compareC(a, b) {
  return Buffer.compare(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
}

/**
 * @param {string[]} paths
 */
export function formatExtGroups(paths) {
  if (!paths.length) return "";

  /** @type {Map<string, string[]>} */
  const groups = new Map();
  for (const p of paths) {
    const key = fileTypeGroup(p);
    const list = groups.get(key);
    if (list) list.push(p);
    else groups.set(key, [p]);
  }

  const keys = [...groups.keys()].sort((a, b) => {
    const ca = groups.get(a)?.length ?? 0;
    const cb = groups.get(b)?.length ?? 0;
    if (cb !== ca) return cb - ca;
    return a < b ? -1 : a > b ? 1 : 0;
  });

  const blocks = [];
  for (const key of keys) {
    const files = (groups.get(key) ?? []).slice().sort(compareC);
    const { emoji, label, suffix } = typePresentation(key);
    const lines = [`  ${emoji} ${label}${suffix} — ${files.length}`];
    for (const f of files) {
      lines.push(`    ${f}`);
    }
    blocks.push(lines.join("\n"));
  }
  return blocks.join("\n\n");
}
