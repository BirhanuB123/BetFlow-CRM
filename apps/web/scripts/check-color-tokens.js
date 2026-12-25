/**
 * Color token lint guard.
 *
 * Fails when a source file introduces a raw palette color instead of a theme
 * token (bg-primary, text-success, bg-warning/10, bg-destructive, …).
 *
 * Two classes of violation are detected:
 *   1. Named Tailwind palette scales   — bg-indigo-500, text-zinc-400, …
 *   2. Arbitrary hex color utilities   — bg-[#233b66], text-[#fff], …
 *
 * Historical note: the previous version of this script terminated the hex
 * alternative with `\b`. Because `]` and the following `"` are both non-word
 * characters that boundary never matched, so hex utilities were never reported.
 * Fixing it surfaced ~900 pre-existing violations, which are recorded in
 * color-baseline.json so the guard fails only on NEW violations. Clean up a
 * file's baseline entries whenever you touch it, then run with
 * `--update-baseline` to shrink the baseline.
 */

const fs = require('fs');
const path = require('path');

const SRC_DIR = path.join(__dirname, '..', 'src');
const BASELINE_PATH = path.join(__dirname, 'color-baseline.json');
const UPDATE_BASELINE = process.argv.includes('--update-baseline');

// Files whose whole job is to define the tokens or map variants onto them.
const EXEMPT_FILES = new Set([
  'globals.css',
  'button.tsx',
  'badge.tsx',
  'status-pill.tsx',
]);

// Chromatic scales all map onto an existing semantic token, plus the off-brand
// neutrals (zinc/gray/neutral/stone) that should be `slate` or a token.
//
// `slate` itself is deliberately NOT listed: it is this codebase's house neutral
// for surfaces and body text, and the theme has no neutral token scale to
// replace it with yet. Introducing one is a separate piece of work — until then,
// flagging every `text-slate-500` would be noise, not signal.
const PALETTE = [
  'gray', 'zinc', 'neutral', 'stone',
  'red', 'orange', 'amber', 'yellow', 'lime', 'green', 'emerald', 'teal',
  'cyan', 'sky', 'blue', 'indigo', 'violet', 'purple', 'fuchsia', 'pink', 'rose',
];

const PREFIX = '(?:[a-z-]+:)*(?:bg|text|border|divide|ring|outline|accent|caret|shadow|from|to|via|fill|stroke|decoration|placeholder)';

// 1. Named palette scales, e.g. `bg-indigo-500`, `hover:text-zinc-400/80`.
const NAMED_RE = new RegExp(
  `\\b(${PREFIX}-(?:${PALETTE.join('|')})-[0-9]{2,3}(?:\\/[0-9]{1,3})?)\\b`,
  'g',
);

// 2. Arbitrary hex utilities, e.g. `bg-[#233b66]`. Deliberately NOT terminated
//    by \b — the closing bracket is a non-word character.
const HEX_RE = new RegExp(
  `\\b(${PREFIX}-\\[#[0-9a-fA-F]{3,8}\\])`,
  'g',
);

function collectFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectFiles(full, out);
    else if (/\.(tsx|ts|css)$/.test(entry.name)) out.push(full);
  }
  return out;
}

function scan() {
  /** @type {Map<string, Map<string, number>>} relPath -> utility -> count */
  const found = new Map();
  /** @type {Array<{file: string, line: number, utility: string}>} */
  const occurrences = [];

  for (const filePath of collectFiles(SRC_DIR)) {
    if (EXEMPT_FILES.has(path.basename(filePath))) continue;

    const rel = path.relative(SRC_DIR, filePath).split(path.sep).join('/');
    const lines = fs.readFileSync(filePath, 'utf8').split('\n');

    lines.forEach((line, index) => {
      for (const regex of [NAMED_RE, HEX_RE]) {
        regex.lastIndex = 0;
        let match;
        while ((match = regex.exec(line)) !== null) {
          const utility = match[1];
          if (!found.has(rel)) found.set(rel, new Map());
          const perFile = found.get(rel);
          perFile.set(utility, (perFile.get(utility) ?? 0) + 1);
          occurrences.push({ file: rel, line: index + 1, utility });
        }
      }
    });
  }

  return { found, occurrences };
}

function loadBaseline() {
  if (!fs.existsSync(BASELINE_PATH)) return {};
  try {
    return JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf8')).files ?? {};
  } catch {
    console.error(`⚠️  Could not parse ${path.basename(BASELINE_PATH)}; treating baseline as empty.`);
    return {};
  }
}

function writeBaseline(found) {
  const files = {};
  for (const rel of [...found.keys()].sort()) {
    const perFile = found.get(rel);
    files[rel] = Object.fromEntries([...perFile.entries()].sort(([a], [b]) => a.localeCompare(b)));
  }
  const total = [...found.values()].reduce(
    (sum, perFile) => sum + [...perFile.values()].reduce((a, b) => a + b, 0),
    0,
  );
  fs.writeFileSync(
    BASELINE_PATH,
    `${JSON.stringify({ note: 'Pre-existing raw color utilities, allowed until the file is migrated to theme tokens. Shrink this file; never grow it. Regenerate with: npm run lint:colors -- --update-baseline', total, files }, null, 2)}\n`,
  );
  console.log(`📌 Baseline written: ${total} allowed occurrences across ${found.size} files.`);
}

const { found, occurrences } = scan();

if (UPDATE_BASELINE) {
  writeBaseline(found);
  process.exit(0);
}

const baseline = loadBaseline();

// Allow up to the baselined count for each file/utility pair; anything beyond
// that count — or any pair absent from the baseline — is a new violation.
const seen = new Map();
const violations = occurrences.filter(({ file, utility }) => {
  const allowed = baseline[file]?.[utility] ?? 0;
  if (allowed === 0) return true;
  const key = `${file}|${utility}`;
  const n = (seen.get(key) ?? 0) + 1;
  seen.set(key, n);
  return n > allowed;
});

if (violations.length > 0) {
  for (const { file, line, utility } of violations) {
    console.error(
      `❌ [Color Token Violation] ${file}:${line} — raw color "${utility}". Use a design token (bg-primary, text-success, bg-warning/10, bg-destructive) or a <Badge> variant.`,
    );
  }
  console.error(
    `\n❌ ${violations.length} new color token violation(s). Color lint check failed.`,
  );
  console.error(
    'If you intentionally need a raw color, prefer adding a token in globals.css.',
  );
  process.exit(1);
}

const baselined = Object.values(baseline).reduce(
  (sum, perFile) => sum + Object.values(perFile).reduce((a, b) => a + b, 0),
  0,
);
console.log(
  `✅ Color token guard passed — 0 new raw color utilities (${baselined} pre-existing occurrences still baselined).`,
);
process.exit(0);
