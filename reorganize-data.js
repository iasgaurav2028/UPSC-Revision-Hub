#!/usr/bin/env node
/**
 * reorganize-data.js
 * ─────────────────────────────────────────────────────────────
 * ONE-TIME migration. Splits every content folder that mixes notes
 * and quizzes into two sub-folders:
 *
 *   BEFORE                                AFTER
 *   ch2/                                  ch2/
 *     ch2.js                                data/
 *     objectives-resolution.js                ch2.js
 *     quiz-obj-resolution.js                  objectives-resolution.js
 *     quiz-ca-working.js                    quizzes/
 *     ...                                     quiz-obj-resolution.js
 *                                             quiz-ca-working.js
 *
 * RULES
 *   - A folder is split only if it directly contains at least one
 *     quiz-*.js file. Folders with no quizzes are left alone.
 *   - quiz-*.js files  → <folder>/quizzes/
 *     every other .js  → <folder>/data/
 *   - The root js/data/ folder (quiz-assembly.js, tree-assembly.js)
 *     is never touched.
 *   - Safe to re-run: already-split folders are skipped.
 *
 * USAGE (from the project root):
 *   node reorganize-data.js --dry-run   ← preview, moves nothing
 *   node reorganize-data.js             ← do it
 *   node build-bundle.js                ← rebuild (output is unchanged)
 *   node validate.js                    ← optional integrity check
 *
 * Uses plain renames, so `git add -A` records them as moves.
 */

const fs = require("fs");
const path = require("path");

const dataDir = path.join(__dirname, "js", "data");
const dryRun = process.argv.includes("--dry-run");
const SKIP_DIRS = new Set(["data", "quizzes"]);

let movedData = 0;
let movedQuiz = 0;
let foldersSplit = 0;

function isQuizFile(name) {
  return /^quiz-.*\.js$/.test(name);
}

function processDir(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  // Recurse into real sub-folders first (never into data/ or quizzes/).
  for (const e of entries) {
    if (e.isDirectory() && !SKIP_DIRS.has(e.name)) {
      processDir(path.join(dir, e.name));
    }
  }

  // Never split the root js/data folder itself.
  if (path.resolve(dir) === path.resolve(dataDir)) return;

  const files = entries.filter((e) => e.isFile() && e.name.endsWith(".js"));
  if (!files.some((f) => isQuizFile(f.name))) return;

  const rel = path.relative(dataDir, dir).split(path.sep).join("/");
  console.log(`\n📁 ${rel}`);
  foldersSplit++;

  const dataSub = path.join(dir, "data");
  const quizSub = path.join(dir, "quizzes");
  if (!dryRun) {
    fs.mkdirSync(dataSub, { recursive: true });
    fs.mkdirSync(quizSub, { recursive: true });
  }

  for (const f of files) {
    const isQuiz = isQuizFile(f.name);
    const target = path.join(isQuiz ? quizSub : dataSub, f.name);
    if (fs.existsSync(target)) {
      console.error(`   ❌ ${target} already exists — skipped ${f.name}`);
      continue;
    }
    console.log(`   ${isQuiz ? "quizzes/" : "data/    "} ← ${f.name}`);
    if (!dryRun) fs.renameSync(path.join(dir, f.name), target);
    if (isQuiz) movedQuiz++;
    else movedData++;
  }
}

if (!fs.existsSync(dataDir)) {
  console.error("❌ js/data/ not found. Run this from the project root.");
  process.exit(1);
}

processDir(dataDir);

console.log(
  `\n${dryRun ? "🔍 DRY RUN — nothing was moved.\n   Would split" : "✅ Split"} ${foldersSplit} folder(s): ` +
    `${movedData} file(s) → data/, ${movedQuiz} file(s) → quizzes/.`,
);
if (!dryRun && foldersSplit > 0) {
  console.log("\nNext: node build-bundle.js   (then commit & push)");
}
