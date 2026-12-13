#!/usr/bin/env node
/**
 * new-topic.js — scaffold a new note + quiz and wire them in.
 * ─────────────────────────────────────────────────────────────
 * Creates correctly-shaped files (no missing commas / wrong keys),
 * inserts the topic into the tree, and registers its quiz.
 *
 * USAGE
 *   node new-topic.js --folder js/data/quickrecall/polity \
 *        --after DATA_qr_rti_act \
 *        --id qr-lokpal --title "Lokpal & Lokayuktas" \
 *        --subtitle "Anti-corruption bodies" --icon "⚖"
 *
 *   --folder   chapter/topic folder (files go in <folder>/data and
 *              <folder>/quizzes, created if missing)
 *   --after    an EXISTING sibling's DATA_ constant; the new topic is
 *              added right after it in the same children list
 *   --id       unique topic id, e.g. qr-lokpal
 *   --title    topic title        (--subtitle, --icon optional)
 *
 * Then: fill in the generated files, run `node validate.js`, push.
 * (GitHub Actions rebuilds bundle.js for you.)
 */
const fs = require("fs");
const path = require("path");

function arg(name, fallback) {
  const i = process.argv.indexOf("--" + name);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}
const folder = arg("folder");
const after = arg("after");
const id = arg("id");
const title = arg("title");
const subtitle = arg("subtitle", "");
const icon = arg("icon", "📘");

if (!folder || !after || !id || !title) {
  console.error(
    'Usage: node new-topic.js --folder <dir> --after <DATA_sibling> --id <topic-id> --title "<Title>"',
  );
  process.exit(1);
}
if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) {
  console.error("❌ --id must be lowercase letters, digits and dashes only.");
  process.exit(1);
}

const root = __dirname;
const dataRoot = path.join(root, "js", "data");
const slug = id.replace(/^qr-/, "");
const ident = id.replace(/-/g, "_");
const DATA_NAME = "DATA_" + ident;
const QUIZ_NAME = "QUIZ_" + ident;

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith(".js")) out.push(p);
  }
  return out;
}
const all = walk(dataRoot);
const allText = all.map((f) => [f, fs.readFileSync(f, "utf8")]);

if (
  allText.some(
    ([, t]) => t.includes(DATA_NAME + " ") || t.includes(`id: "${id}"`),
  )
) {
  console.error(`❌ A topic with id "${id}" already exists.`);
  process.exit(1);
}

// 1) find the sibling's line inside a children list
const siblingRe = new RegExp(`^([ \\t]*)${after}[ \\t]*,[ \\t]*$`, "m");
const host = allText.find(([, t]) => siblingRe.test(t));
if (!host) {
  console.error(`❌ Could not find "${after},"" in any js/data file.`);
  process.exit(1);
}

// 2) the quiz registry
const qaPath = path.join(dataRoot, "quiz-assembly.js");
let qa = fs.readFileSync(qaPath, "utf8");
const qaClose = qa.lastIndexOf("};");
if (qaClose < 0) {
  console.error("❌ quiz-assembly.js has an unexpected shape.");
  process.exit(1);
}

// 3) write the new files
const dir = path.resolve(root, folder);
fs.mkdirSync(path.join(dir, "data"), { recursive: true });
fs.mkdirSync(path.join(dir, "quizzes"), { recursive: true });
const dataFile = path.join(dir, "data", slug + ".js");
const quizFile = path.join(dir, "quizzes", "quiz-" + slug + ".js");
if (fs.existsSync(dataFile) || fs.existsSync(quizFile)) {
  console.error("❌ Target files already exist — pick another --id.");
  process.exit(1);
}
const q = (s) => JSON.stringify(s);
fs.writeFileSync(
  dataFile,
  `const ${DATA_NAME} = {
  id: ${q(id)},
  title: ${q(title)},
  subtitle: ${q(subtitle)},
  icon: ${q(icon)},
  isLeaf: true,
  notes: {
    era: "",
    significance: [
      "Why this topic matters for UPSC",
    ],
    features: [
      {
        key: "First key point",
        main: "Main explanation…",
        note: "Optional extra note.",
      },
    ],
    traps: [
      {
        label: "Common trap",
        lines: ["What students usually get wrong."],
      },
    ],
    mainsAngle:
      "A short Mains-style analysis paragraph.",
    mainsTheme: "One-line theme for Mains answers",
    recall: ["Memory hook"],
  },
};
`,
);
fs.writeFileSync(
  quizFile,
  `const ${QUIZ_NAME} = {
  title: ${q(title)},
  questions: [
    {
      q: "Question text?",
      options: ["Option A", "Option B", "Option C", "Option D"],
      correct: 0, // index of the right option (0 = first)
      explain: "Why this answer is correct.",
    },
  ],
};
`,
);

// 4) wire into the tree and the quiz registry
const [hostPath, hostText] = host;
fs.writeFileSync(
  hostPath,
  hostText.replace(siblingRe, (m, indent) => `${m}\n${indent}${DATA_NAME},`),
);
qa = qa.slice(0, qaClose) + `  ${q(id)}: ${QUIZ_NAME},\n` + qa.slice(qaClose);
fs.writeFileSync(qaPath, qa);

const rel = (p) => path.relative(root, p).split(path.sep).join("/");
console.log("✅ Created  " + rel(dataFile));
console.log("✅ Created  " + rel(quizFile));
console.log("✅ Added to tree:   " + rel(hostPath) + "  (after " + after + ")");
console.log("✅ Registered quiz: js/data/quiz-assembly.js");
console.log(
  "\nNext: edit the two new files, then `node validate.js` and push.",
);
