# UPSC Revision Hub

Static revision site (GitHub Pages): notes, quizzes, progress tracker, spaced revision, cloud sync, offline mode.

## Features

- **🔁 Revise** — completed topics return after 1, 3, 7, 21, 60, 120 days. Quiz < 60% brings a topic back tomorrow.
- **☁ Sync** — progress is saved to a private GitHub Gist (classic token, `gist` scope) so every browser shows the same data. Top-bar dot shows sync status.
- **📥 Offline** — installable (PWA); _Sync tab → Save all notes offline_ caches everything.
- **Search filters** — All / Not done / Done / Has quiz / Due; multi-word search.
- **🎲 Random chapter tests** — 10/15/20/30 random questions from any chapter's existing quizzes (Tests tab, dashboard button, or the "Chapter test" button on a topic page). Spread across topics, unseen questions first.
- **📝 Exam-style quizzes** — topic quizzes and chapter tests run like a real online MCQ exam: one question at a time, a 60-second timer per question, no Prev button, no right/wrong colours or explanations while you answer, a **Submit** button on the last question. **Review answers** (with explanations and the topic of each question) appears only on the result screen after you submit. When time runs out the pick you made is kept (or the question is marked unanswered) and the test moves on by itself; tapping outside the quiz window, pressing Esc or the × while a test is running, and tapping outside / pressing Esc on the result or review screen all open an in-app confirmation dialog (js/engine/dialog.js, `appConfirm()`) instead of closing by accident; the timer pauses while it is open. Change `QUIZ_SECONDS_PER_QUESTION` in `js/engine/practice.js` (or add `seconds: 90` to one question) to adjust.
- **📱 Responsive** — phones, tablets, laptops, 4K/ultrawide, portrait + landscape + "Desktop site" mode. The sidebar is a slide-in drawer on screens ≤ 860px wide, short landscape screens, and small touch screens even in Chrome's "Desktop site" mode; it is docked otherwise. The dashboard lays itself out by the width of its own pane (container queries), so it stays tidy beside a docked sidebar too. All rules live in `css/adaptive.css` (the same drawer query is `DRAWER_MQ` in `js/engine/app.js` — keep both in sync).
- **🖥 Big test window on laptops/desktops** — the quiz window grows with the screen (up to 1040px) and its text scales with width _and_ height (e.g. 22px questions on a 1366×768 laptop, 27px on 1080p) while still fitting the whole question and options.
- **↩ Notes without losing your results** — on the result or review screen, "Open notes" parks the quiz window instead of closing it; a "↩ Back to results / review" button stays at the bottom of every notes page until you tap it, dismiss it (✕) or start another quiz.
- **🔎 Readable on every screen** — a type scale (`css/adaptive.css` §14) keeps all text ≥ 11.5px on laptops and ≥ 12px on phones, with 15px reading text and a 17.5px quiz question on touch screens. A phone using Chrome/Safari **"Desktop site"** mode (page laid out ~980px wide, shrunk ~0.4×) is detected by a snippet at the top of `index.html` and shown through `phone.html`, which runs the real site in a frame exactly as wide as the phone's screen and scales it up — so it looks like the normal phone version. Laptops, tablets and normal phone mode are unaffected.
- **◀ ▶ note arrows** only appear on note pages (hidden on the dashboard, overview, timeline and browse views).
- **🛠 Fix my mistakes** — every question you get wrong / skip / run out of time on (topic quiz or chapter test) goes into a mistake bank (`js/engine/mistakes.js`). The dashboard button and the top row of the Tests tab retest exactly those questions, most-missed first. Get a banked question right twice in a row (in any quiz) and it leaves the bank. Synced and exported with the rest of your progress.
- **⚡ Light & shareable** — big images are WebP (first visit ≈ 0.7 MB instead of 3 MB); the link shows a title + preview card in WhatsApp/Telegram (`images/social-card.jpg`, Open Graph tags in `index.html`).
- **♿ Accessible** — page landmarks, a level-1 heading on every page, and a keyboard-navigable syllabus tree (↑ ↓ ← → Home End, Enter). Passes an automated axe-core audit with no violations.
- **⌨ Keyboard control** (`js/engine/keys.js`, press **?** for the list): **F** reading mode · **← →** previous / next topic · **↑ ↓** scroll · **Space / Shift+Space / PgDn / PgUp** page · **Home / End** top / bottom · **H** dashboard · **/** search · **Esc** leave. In a test: **A–D or 1–4** choose, **Enter or →** next/skip/submit; in review **← →** move. Shortcuts pause while you type, while a dialog is open, or with Ctrl/⌘/Alt held. Clicking the note that is already open now keeps it open instead of jumping to the dashboard.
- **📝 Quiz status** (`js/engine/quizstatus.js`) — see at a glance which topic quizzes are taken and which are pending: a gold "📝 Quiz pending" chip in the tree for topics whose notes are marked done but whose quiz isn't taken, green/neutral/red "✓ Quiz 92%" chips for taken ones, "📝 3/13" counts on every folder, a "Take the quiz [pending]" / "Retake quiz · best 92%" button on each note page, a dashboard button, and the **📝 Quizzes** tab (filters: Read·quiz pending / Not taken / Below 60% / Taken / All, with ▶ Quiz and Notes buttons and "Take next pending quiz"). "Taken" = you finished that topic's own quiz; chapter tests and mistake retests don't count.
- **Balanced answers** — the correct option is A/B/C/D about 25% each (`rebalance-quiz-answers.js`, already applied; for a new chapter run `node rebalance-quiz-answers.js --only part1/ch8` so older quizzes aren't reshuffled).

## Folder layout

```
js/data/<subject>/.../<chapter>/data/      notes   (one DATA_* file per topic / Act)
js/data/<subject>/.../<chapter>/quizzes/   quizzes (quiz-*.js, QUIZ_* files)
js/engine/                                 app code (edit these, never bundle.js)
js/bundle.js, js/content/                  GENERATED — do not edit
```

## Everyday workflow

1. Edit files under `js/data/` (or add a topic: `node new-topic.js --help`).
2. Push to `main`. GitHub Actions runs `validate.js`, rebuilds `bundle.js` + `js/content/`
   and commits them back. If validation fails the live site is left untouched — see the Actions tab.
3. (Optional, local) `node validate.js` and `node build-bundle.js` do the same thing.

## Add a topic

```
node new-topic.js --folder js/data/quickrecall/polity --after DATA_qr_rti_act \
  --id qr-lokpal --title "Lokpal & Lokayuktas" --icon "⚖"
```

Creates the note + quiz files, adds the topic to the tree and registers the quiz.

## Cloud sync setup (once per browser)

GitHub → Settings → Developer settings → Personal access tokens → **Tokens (classic)** →
tick only `gist` → paste into the site's **☁ Sync** tab. Never commit the token.
