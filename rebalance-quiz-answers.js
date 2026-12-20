#!/usr/bin/env node
/**
 * rebalance-quiz-answers.js — ONE-TIME tool
 * ─────────────────────────────────────────────────────────────
 * Problem: in the quizzes the correct answer was usually option A or B
 * (B alone was ~51%, D only ~5%), so the answer could be guessed by
 * position. This tool moves the correct option so that A, B, C and D are
 * each correct about 25% of the time overall.
 *
 * It ONLY reorders the four options of a question (a swap) and updates
 * `correct` to match. Question text, wording of options and explanations
 * are never touched. A question is LEFT ALONE when its order matters:
 *   • an option refers to other options ("All of the above", "Both A and B",
 *     "None of these", "Neither", "Only ..." etc.)
 *   • the explanation refers to option letters ("option (b)")
 *   • options are numbers / years / dates in ascending or descending order
 *   • options are statement combinations ("1 and 2 only", "1, 2 and 3")
 *
 * USAGE (project root):
 *   node rebalance-quiz-answers.js --dry-run   preview the before/after
 *   node rebalance-quiz-answers.js             rewrite the quiz files
 *   node rebalance-quiz-answers.js --only part1/ch8   only a new chapter's quizzes
 *   node validate.js && node build-bundle.js
 *
 * Deterministic (fixed seed) and verified: after rewriting each file the
 * tool re-reads it and checks that every question still has the SAME
 * correct answer text, then restores the file if anything is off.
 * Run it once — running it again just reshuffles positions again.
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = __dirname;
const dataRoot = path.join(root, "js", "data");
const dryRun = process.argv.includes("--dry-run");
// --only <text>: touch ONLY quiz files whose path contains <text>, e.g.
//   node rebalance-quiz-answers.js --only part1/ch8        (a new chapter)
// so quizzes you already balanced are left exactly as they are.
const onlyIdx = process.argv.indexOf("--only");
const only = onlyIdx > -1 ? process.argv[onlyIdx + 1] : null;
const SEED = 20281;

// ── helpers ──────────────────────────────────────────────────────
function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(SEED);
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
function walk(d, out = []) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/^quiz-.*\.js$/.test(e.name) && d !== dataRoot) out.push(p);
  }
  return out;
}
function evalQuiz(src) {
  const m = src.match(/const (QUIZ_\w+)/);
  if (!m) throw new Error("no QUIZ_ const");
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(src + ";this.__q=" + m[1], ctx);
  return ctx.__q;
}

const REF =
  /\b(all of the above|none of the above|none of these|all of these|all of them|none of them|both|neither|above|any of these|only [a-d]\b|[a-d] and [a-d]\b)/i;
const LETTER_REF =
  /\b(option|choice)s?\s*\(?[a-dA-D1-4]\)?|\([a-dA-D]\)|\bstatement\s*[a-d]\b/i;
function nums(o) {
  const m = o.match(/-?\d[\d,]*\.?\d*/g);
  return m ? m.map((x) => parseFloat(x.replace(/,/g, ""))) : null;
}
function isSorted(opts) {
  const n = opts.map((o) => {
    const a = nums(o);
    return a && a[0];
  });
  if (n.some((x) => x == null || isNaN(x))) return false;
  let up = true;
  let down = true;
  for (let i = 1; i < n.length; i++) {
    if (n[i] <= n[i - 1]) up = false;
    if (n[i] >= n[i - 1]) down = false;
  }
  return up || down;
}
function mustStay(x) {
  if (x.options.length !== 4) return true;
  if (x.options.some((o) => REF.test(o))) return true;
  if (LETTER_REF.test(x.explain || "")) return true;
  if (isSorted(x.options)) return true;
  if (
    x.options.every(
      (o) => /^[\d\s,&and-]+(only)?$/i.test(o.trim()) && /\d/.test(o),
    )
  )
    return true;
  return false;
}

// literal strings inside an options array
const LIT = /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`/g;
const BLOCK = /options:\s*\[([\s\S]*?)\]\s*,\s*correct:\s*(\d)/g;

// ── pass 1: read everything, work out the target positions ───────
const files = walk(dataRoot)
  .filter((f) => !only || f.split(path.sep).join("/").includes(only))
  .sort();
if (only && !files.length) {
  console.error('No quiz files match --only "' + only + '"');
  process.exit(1);
}
const parsed = files.map((f) => {
  const src = fs.readFileSync(f, "utf8");
  return { f, src, quiz: evalQuiz(src) };
});

const slots = []; // movable questions: { fileIdx, qIdx }
const fixedCount = [0, 0, 0, 0];
parsed.forEach((p, fi) =>
  p.quiz.questions.forEach((x, qi) => {
    if (mustStay(x)) fixedCount[x.correct]++;
    else slots.push({ fi, qi });
  }),
);
const total = parsed.reduce((s, p) => s + p.quiz.questions.length, 0);
const want = [0, 0, 0, 0];
const base = Math.floor(total / 4);
for (let i = 0; i < 4; i++) want[i] = base + (i < total - base * 4 ? 1 : 0);
const need = want.map((w, i) => Math.max(0, w - fixedCount[i]));
// make the needs add up exactly to the number of movable questions
let diff = slots.length - need.reduce((a, b) => a + b, 0);
for (let i = 0; diff !== 0; i = (i + 1) % 4) {
  if (diff > 0) {
    need[i]++;
    diff--;
  } else if (need[i] > 0) {
    need[i]--;
    diff++;
  }
}
const targets = [];
need.forEach((n, pos) => {
  for (let i = 0; i < n; i++) targets.push(pos);
});
shuffle(targets);
shuffle(slots);

// Global counts are now exactly right. Next, make each INDIVIDUAL quiz
// balanced too: repeatedly swap the targets of two movable questions
// (in different quizzes) whenever that makes both quizzes closer to an
// even A/B/C/D split. Swaps keep the global totals unchanged.
const assign = new Map(); // "fi:qi" -> target position
slots.forEach((s, i) => assign.set(s.fi + ":" + s.qi, targets[i]));
{
  const cnt = parsed.map((p, fi) => {
    const c = [0, 0, 0, 0];
    p.quiz.questions.forEach((x, qi) => {
      const k = fi + ":" + qi;
      c[assign.has(k) ? assign.get(k) : x.correct]++;
    });
    return c;
  });
  const size = parsed.map((p) => p.quiz.questions.length);
  const dev2 = (c, n) => c.reduce((s, v) => s + (v - n / 4) * (v - n / 4), 0);
  const keys = slots.map((s) => s.fi + ":" + s.qi);
  for (let it = 0; it < 600000; it++) {
    const a = Math.floor(rand() * slots.length);
    const b = Math.floor(rand() * slots.length);
    const fa = slots[a].fi;
    const fb = slots[b].fi;
    const ta = assign.get(keys[a]);
    const tb = assign.get(keys[b]);
    if (fa === fb || ta === tb) continue;
    const ca = cnt[fa].slice();
    const cb = cnt[fb].slice();
    ca[ta]--;
    ca[tb]++;
    cb[tb]--;
    cb[ta]++;
    const delta =
      dev2(ca, size[fa]) +
      dev2(cb, size[fb]) -
      dev2(cnt[fa], size[fa]) -
      dev2(cnt[fb], size[fb]);
    if (delta < -1e-9) {
      assign.set(keys[a], tb);
      assign.set(keys[b], ta);
      cnt[fa] = ca;
      cnt[fb] = cb;
    }
  }
}

// Break up runs of 3+ identical positions inside one quiz file.
function seqOf(fi) {
  return parsed[fi].quiz.questions.map((x, qi) =>
    assign.has(fi + ":" + qi) ? assign.get(fi + ":" + qi) : x.correct,
  );
}
for (let fi = 0; fi < parsed.length; fi++) {
  for (let pass = 0; pass < 4; pass++) {
    const seq = seqOf(fi);
    for (let i = 2; i < seq.length; i++) {
      if (
        seq[i] === seq[i - 1] &&
        seq[i] === seq[i - 2] &&
        assign.has(fi + ":" + i)
      ) {
        // swap targets with another movable question in this file that differs
        for (let j = seq.length - 1; j >= 0; j--) {
          if (j !== i && assign.has(fi + ":" + j) && seq[j] !== seq[i]) {
            const a = assign.get(fi + ":" + i);
            assign.set(fi + ":" + i, assign.get(fi + ":" + j));
            assign.set(fi + ":" + j, a);
            seq[i] = assign.get(fi + ":" + i);
            seq[j] = assign.get(fi + ":" + j);
            break;
          }
        }
      }
    }
  }
}

// ── pass 2: rewrite files (verified) ─────────────────────────────
const after = [0, 0, 0, 0];
const before = [0, 0, 0, 0];
let changedQuestions = 0;
let changedFiles = 0;
let failed = 0;

parsed.forEach((p, fi) => {
  p.quiz.questions.forEach((x) => before[x.correct]++);
  let qi = -1;
  const out = p.src.replace(BLOCK, (whole, inner, corr) => {
    qi++;
    const key = fi + ":" + qi;
    if (!assign.has(key)) return whole;
    const t = assign.get(key);
    const c = parseInt(corr, 10);
    if (t === c) return whole;
    const lits = inner.match(LIT) || [];
    if (lits.length !== 4) return whole; // unexpected shape → leave alone
    const swapped = lits.slice();
    swapped[c] = lits[t];
    swapped[t] = lits[c];
    let k = 0;
    const newInner = inner.replace(LIT, () => swapped[k++]);
    return whole
      .replace(inner, newInner)
      .replace(/correct:\s*\d/, "correct: " + t);
  });

  if (out === p.src) {
    p.quiz.questions.forEach((x) => after[x.correct]++);
    return;
  }

  // verify: same number of questions, same correct-answer TEXT, same option sets
  let ok = true;
  let q2;
  try {
    q2 = evalQuiz(out);
  } catch (e) {
    ok = false;
  }
  if (ok && q2.questions.length === p.quiz.questions.length) {
    q2.questions.forEach((n, i) => {
      const o = p.quiz.questions[i];
      if (n.q !== o.q && JSON.stringify(n.q) !== JSON.stringify(o.q))
        ok = false;
      if (n.options[n.correct] !== o.options[o.correct]) ok = false;
      if (
        JSON.stringify([...n.options].sort()) !==
        JSON.stringify([...o.options].sort())
      )
        ok = false;
      if (n.explain !== o.explain) ok = false;
    });
  } else ok = false;

  if (!ok) {
    failed++;
    console.error(
      "❌ verification failed, file left unchanged: " +
        path.relative(root, p.f),
    );
    p.quiz.questions.forEach((x) => after[x.correct]++);
    return;
  }
  q2.questions.forEach((n, i) => {
    after[n.correct]++;
    if (n.correct !== p.quiz.questions[i].correct) changedQuestions++;
  });
  changedFiles++;
  if (!dryRun) fs.writeFileSync(p.f, out, "utf8");
});

const pct = (arr) =>
  arr
    .map(
      (n, i) =>
        "ABCD"[i] + " " + n + " (" + ((100 * n) / total).toFixed(1) + "%)",
    )
    .join("  ");
console.log(
  "Questions: " +
    total +
    "   (kept in place because order matters: " +
    (total - slots.length) +
    ")",
);
console.log("BEFORE  " + pct(before));
console.log("AFTER   " + pct(after));
console.log(
  (dryRun ? "DRY RUN — nothing written. Would change " : "Changed ") +
    changedQuestions +
    " question(s) in " +
    changedFiles +
    " file(s)" +
    (failed ? "   ⚠ " + failed + " file(s) skipped (see above)" : ""),
);
if (!dryRun && changedFiles)
  console.log("\nNext: node validate.js && node build-bundle.js");
