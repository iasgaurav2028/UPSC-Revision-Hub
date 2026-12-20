// ╔══════════════════════════════════════════════════════════════════╗
// ║  KEYS.JS — keyboard control for the whole site                     ║
// ║                                                                    ║
// ║  Reading / notes                                                   ║
// ║    F            reading mode on / off                              ║
// ║    ←  →         previous / next topic                              ║
// ║    ↑  ↓         scroll          Space / Shift+Space / PgDn / PgUp  ║
// ║    Home / End   top / bottom of the page                           ║
// ║  Anywhere                                                          ║
// ║    H dashboard · / search · ? this help · Esc close / leave        ║
// ║  Taking a test                                                     ║
// ║    A B C D or 1 2 3 4  choose · Enter or → next / skip / submit    ║
// ║  Reviewing answers                                                 ║
// ║    ← →  previous / next question · R (results) review answers      ║
// ║                                                                    ║
// ║  Shortcuts never fire while you are typing in a box, while a       ║
// ║  dialog is open, or when Ctrl / ⌘ / Alt is held (so the browser's  ║
// ║  own Ctrl+F etc. keep working). The syllabus tree has its own      ║
// ║  arrow-key handling (tree.js) and is left alone.                   ║
// ╚══════════════════════════════════════════════════════════════════╝

// keys: a list; the word "or" renders as a separator between alternatives
const KEYBOARD_HELP = [
  {
    group: "Reading notes",
    rows: [
      [["F"], "Reading mode on / off"],
      [["←", "→"], "Previous / next topic"],
      [["↑", "↓"], "Scroll"],
      [["Space", "or", "Shift+Space"], "Page down / page up"],
      [["PgDn", "or", "PgUp"], "Page down / page up"],
      [["Home", "or", "End"], "Top / bottom of the notes"],
    ],
  },
  {
    group: "Anywhere",
    rows: [
      [["H"], "Go to the dashboard"],
      [["/"], "Search topics"],
      [["?"], "Show / hide this help"],
      [["Esc"], "Leave reading mode · close"],
    ],
  },
  {
    group: "While taking a test",
    rows: [
      [["A", "B", "C", "D", "or", "1", "2", "3", "4"], "Choose an answer"],
      [["Enter", "or", "→"], "Next / Skip / Submit"],
    ],
  },
  {
    group: "Reviewing your answers",
    rows: [
      [["←", "→"], "Previous / next question"],
      [["R"], "Review answers (on the result screen)"],
    ],
  },
  {
    group: "Syllabus tree (sidebar)",
    rows: [
      [["↑", "↓"], "Move between topics"],
      [["→", "←"], "Expand / collapse a folder"],
      [["Enter"], "Open the topic"],
    ],
  },
];

function openKeyboardHelp() {
  if (isAppDialogOpen()) return;
  const body = KEYBOARD_HELP.map(
    (g) =>
      `<div class="kbd-group"><div class="kbd-group-title">${esc(g.group)}</div>` +
      g.rows
        .map(
          ([keys, what]) =>
            `<div class="kbd-row"><span class="kbd-keys">${keys
              .map((k) =>
                k === "or"
                  ? `<span class="kbd-or">or</span>`
                  : `<kbd>${esc(k)}</kbd>`,
              )
              .join(
                "",
              )}</span><span class="kbd-what">${esc(what)}</span></div>`,
        )
        .join("") +
      `</div>`,
  ).join("");
  appInfo({
    icon: "⌨",
    title: "Keyboard shortcuts",
    bodyHtml: body,
    closeText: "Got it",
  });
}

const KEY_SCROLL_STEP = 90; // px per ↑ / ↓ press

// The notes area has CSS "scroll-behavior: smooth", which animates every scroll
// and lets a half-finished animation fight the next key press (quick ↓ ↓ ↓, or
// End right after Space, ended up short). So the keyboard drives the scroll
// position itself: arrows / Home / End jump instantly, page jumps run a short
// animation of our own, and ANY new key cancels the one still running.
let keyScrollAnim = 0;

function jumpNotesTo(top) {
  const sc = document.querySelector(".notes-scroll");
  if (!sc) return;
  if (sc.scrollTo) sc.scrollTo({ top, behavior: "instant" });
  else sc.scrollTop = top;
}
function notesScrollBy(dy, animate) {
  const sc = document.querySelector(".notes-scroll");
  if (!sc) return;
  const id = ++keyScrollAnim; // cancels any running animation
  const start = sc.scrollTop;
  const target = Math.max(
    0,
    Math.min(sc.scrollHeight - sc.clientHeight, start + dy),
  );
  if (!animate || typeof requestAnimationFrame !== "function") {
    jumpNotesTo(target);
    return;
  }
  const t0 = performance.now();
  const dur = 240;
  (function step(now) {
    if (id !== keyScrollAnim) return;
    const p = Math.min(1, (now - t0) / dur);
    jumpNotesTo(start + (target - start) * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(step);
  })(t0);
}
function notesScrollTo(top) {
  keyScrollAnim++;
  jumpNotesTo(top);
}

// ── while a quiz window is open ──────────────────────────────────
function handleQuizKeys(e, onButton) {
  const key = e.key;
  const phase = quizState.phase;
  const click = (id) => {
    const b = document.getElementById(id);
    if (b && !b.disabled) {
      b.click();
      e.preventDefault();
    }
  };
  if (phase === "taking") {
    let i = -1;
    if (key.length === 1) {
      i = "abcd".indexOf(key.toLowerCase());
      if (i < 0) i = "1234".indexOf(key);
    }
    if (i >= 0) {
      const opt = document.querySelectorAll(".quiz-option")[i];
      if (opt) {
        opt.click();
        e.preventDefault();
      }
      return;
    }
    if (key === "ArrowRight" || (key === "Enter" && !onButton))
      click("quizNextBtn");
  } else if (phase === "review") {
    if (key === "ArrowLeft") click("quizPrevBtn");
    else if (key === "ArrowRight" || (key === "Enter" && !onButton))
      click("quizNextBtn");
  } else if (phase === "done") {
    if (key === "r" || key === "R") click("quizReviewBtn");
  }
}

// ── the normal pages ─────────────────────────────────────────────
function handleAppKeys(e, t) {
  const key = e.key;
  const inTree = !!(t.closest && t.closest("#treeContainer .tree-row"));
  const inSidebar = !!(t.closest && t.closest("#sidebar"));
  const interactive = !!(
    t.closest &&
    t.closest("button, a, summary, [role='button'], input, select, textarea")
  );
  const drawerOpen = document
    .getElementById("sidebar")
    .classList.contains("open");
  const prevent = () => e.preventDefault();

  if (key === "?") {
    prevent();
    openKeyboardHelp();
    return;
  }
  if (key === "/") {
    prevent();
    if (
      typeof isDrawerMode === "function" &&
      isDrawerMode() &&
      typeof openSidebar === "function"
    )
      openSidebar();
    requestAnimationFrame(() => {
      const si = document.getElementById("searchInput");
      if (si) si.focus();
    });
    return;
  }
  if (key === "f" || key === "F") {
    prevent();
    toggleReadingMode();
    return;
  }
  if ((key === "h" || key === "H") && !drawerOpen) {
    prevent();
    goHome();
    return;
  }
  if (inTree || drawerOpen) return; // the tree / open drawer keep their own arrows

  if (key === "ArrowLeft" || key === "ArrowRight") {
    const b = document.getElementById(
      key === "ArrowLeft" ? "noteNavPrevBtn" : "noteNavNextBtn",
    );
    if (b && b.classList.contains("active") && !b.disabled) {
      prevent();
      b.click();
    }
    return;
  }
  if (inSidebar) return; // ↑ ↓ / paging inside the sidebar scroll the sidebar

  const page = () => document.querySelector(".notes-scroll").clientHeight * 0.9;
  switch (key) {
    case "ArrowDown":
      prevent();
      notesScrollBy(KEY_SCROLL_STEP, false);
      break;
    case "ArrowUp":
      prevent();
      notesScrollBy(-KEY_SCROLL_STEP, false);
      break;
    case "PageDown":
      prevent();
      notesScrollBy(page(), true);
      break;
    case "PageUp":
      prevent();
      notesScrollBy(-page(), true);
      break;
    case " ":
      if (interactive) return; // Space on a focused button must still press it
      prevent();
      notesScrollBy(e.shiftKey ? -page() : page(), true);
      break;
    case "Home":
      prevent();
      notesScrollTo(0);
      break;
    case "End":
      prevent();
      notesScrollTo(document.querySelector(".notes-scroll").scrollHeight);
      break;
  }
}

document.addEventListener("keydown", (e) => {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.isComposing)
    return;
  if (isAppDialogOpen()) return; // a dialog owns the keyboard
  const t = e.target;
  if (!t || !t.closest) return;
  if (
    t.closest(
      "input, textarea, select, [contenteditable='true'], [contenteditable='']",
    )
  )
    return;

  if (document.getElementById("quizOverlay").classList.contains("active")) {
    handleQuizKeys(e, !!t.closest("button, a"));
    return;
  }
  if (document.querySelector(".chapter-complete-overlay.active")) return; // its own buttons
  handleAppKeys(e, t);
});

const kbdHelpBtn = document.getElementById("kbdHelpBtn");
if (kbdHelpBtn) kbdHelpBtn.addEventListener("click", openKeyboardHelp);
