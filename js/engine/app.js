// ╔══════════════════════════════════════════════════════════════════╗
// ║  ENGINE-APP.JS — Final wiring: DOM refs, mobile drawer, reading    ║
// ║  mode, and the app's init calls                                    ║
// ║                                                                    ║
// ║  Loaded LAST — depends on every other engine module being defined  ║
// ║  already. Grabs the top-level DOM element references, wires up     ║
// ║  the mobile drawer and full-screen reading mode toggles, and       ║
// ║  finally calls refreshTree() + renderNotes() to paint the first    ║
// ║  screen.                                                           ║
// ╚══════════════════════════════════════════════════════════════════╝

// ── Layout mode ──────────────────────────────────────────────────────
// The sidebar is a slide-in DRAWER on phones/small tablets (≤ 860px wide)
// and on any short landscape screen (phone rotated sideways, or a phone
// using "desktop site" mode) — otherwise it is DOCKED beside the content.
// The 3rd clause catches a TOUCH device whose physical screen is small even when
// the browser pretends to be a desktop (Chrome "Desktop site" lays the page out
// ~980px wide, but screen.width stays ~412) — there a docked sidebar would waste
// a third of an already tiny view.
// The same query is repeated in css/adaptive.css; keep the two in sync.
const DRAWER_MQ =
  "(max-width: 860px), (max-height: 520px) and (orientation: landscape), (max-device-width: 1000px) and (pointer: coarse)";
const drawerMql = window.matchMedia(DRAWER_MQ);
function isDrawerMode() {
  return drawerMql.matches;
}

const sidebar = document.getElementById("sidebar");
const overlay = document.getElementById("overlay");
const menuBtn = document.getElementById("menuBtn");
const closeDrawerBtn = document.getElementById("closeDrawer");

function openMobileDrawer() {
  sidebar.classList.add("open");
  overlay.classList.add("active");
}
function closeMobileDrawer() {
  sidebar.classList.remove("open");
  overlay.classList.remove("active");
}

// Make the sidebar visible regardless of screen size: on phones (≤680px)
// slide the drawer in; on larger screens un-collapse the docked sidebar.
// Used e.g. when a dashboard card is clicked so the revealed tree is visible.
function openSidebar() {
  if (isDrawerMode()) {
    openMobileDrawer();
  } else {
    document.querySelector(".app").classList.remove("sidebar-collapsed");
  }
}

// Hide the sidebar regardless of screen size. Always clear the drawer state
// (harmless on desktop — it just removes classes that aren't set), and add
// the docked-collapse class only on larger screens. Doing the drawer-close
// unconditionally guarantees the mobile ☰ closes the drawer even if the
// viewport width sits near the breakpoint.
function closeSidebar() {
  closeMobileDrawer();
  if (!isDrawerMode()) {
    document.querySelector(".app").classList.add("sidebar-collapsed");
  }
}

// The topbar ☰ button does double duty: on phones (≤680px) it opens the
// slide-in drawer; on larger screens it collapses/expands the docked sidebar.
function toggleSidebar() {
  if (isDrawerMode()) {
    if (sidebar.classList.contains("open")) closeMobileDrawer();
    else openMobileDrawer();
  } else {
    document.querySelector(".app").classList.toggle("sidebar-collapsed");
  }
}

menuBtn.addEventListener("click", toggleSidebar);
closeDrawerBtn.addEventListener("click", closeSidebar);
overlay.addEventListener("click", closeMobileDrawer);

// Rotating the device (or resizing the window) can switch between the
// drawer and the docked sidebar. Reset the drawer state on every switch so
// an open drawer / dimmed overlay is never left behind, and re-centre the
// selected topic in the sidebar after the new size settles.
function onLayoutModeChange() {
  closeMobileDrawer();
  const app = document.querySelector(".app");
  // a docked sidebar that was collapsed on a big screen stays collapsed;
  // entering drawer mode never leaves the layout in a half-collapsed state
  if (isDrawerMode()) app.classList.remove("sidebar-collapsed");
}
if (drawerMql.addEventListener)
  drawerMql.addEventListener("change", onLayoutModeChange);
else if (drawerMql.addListener) drawerMql.addListener(onLayoutModeChange); // old Safari

// Esc closes an open drawer.
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && sidebar.classList.contains("open"))
    closeMobileDrawer();
});

// Swipe the open drawer to the left to close it (ignores horizontally
// scrollable strips inside the sidebar so they can still be dragged).
(function () {
  let x0 = 0;
  let y0 = 0;
  let tracking = false;
  sidebar.addEventListener(
    "touchstart",
    (e) => {
      tracking =
        sidebar.classList.contains("open") &&
        !e.target.closest(".sidebar-nav, .search-filters");
      if (tracking) {
        x0 = e.touches[0].clientX;
        y0 = e.touches[0].clientY;
      }
    },
    { passive: true },
  );
  sidebar.addEventListener(
    "touchend",
    (e) => {
      if (!tracking) return;
      tracking = false;
      const t = e.changedTouches[0];
      if (t.clientX - x0 < -70 && Math.abs(t.clientY - y0) < 45)
        closeMobileDrawer();
    },
    { passive: true },
  );
})();

// ╔══════════════════════════════════════════════════════════╗
// ║  HOME / DASHBOARD navigation                              ║
// ║  Return to the dashboard from anywhere without reloading. ║
// ╚══════════════════════════════════════════════════════════╝
function goHome() {
  selectedId = null;
  if (typeof hideNoteNavBar === "function") hideNoteNavBar();
  // Reset the sidebar to the tree view and clear any note selection.
  if (typeof sidebarView !== "undefined") {
    sidebarView = "tree";
    if (typeof renderSidebarNav === "function") renderSidebarNav();
    if (typeof refreshTree === "function") refreshTree();
  }
  renderDashboard();
  pushHistory();
  const ns = document.querySelector(".notes-scroll");
  if (ns) ns.scrollTop = 0;
  // On phones, close the drawer so the dashboard is visible.
  if (isDrawerMode()) closeMobileDrawer();
}

// Sidebar brand (logo + title) acts as a Home button (ignore the ☰ button).
const brandEl = document.querySelector(".brand");
if (brandEl) {
  brandEl.addEventListener("click", (e) => {
    if (e.target.closest("#closeDrawer")) return;
    goHome();
  });
}

// Topbar Home button.
const homeBtn = document.getElementById("homeBtn");
if (homeBtn) homeBtn.addEventListener("click", goHome);

// ╔══════════════════════════════════════════════════════════╗
// ║  FULL-SCREEN READING MODE                                 ║
// ╚══════════════════════════════════════════════════════════╝
const appEl = document.querySelector(".app");
const readingModeBtn = document.getElementById("readingModeBtn");
const exitReadingBtn = document.getElementById("exitReadingBtn");

// Reading mode changes text size / width, so keep the reader at the same
// RELATIVE place in the page instead of jumping to the top (matters now that
// F toggles it mid-read).
function keepReadingPlace(change) {
  const sc = document.querySelector(".notes-scroll");
  const range = () => Math.max(0, sc.scrollHeight - sc.clientHeight);
  const ratio = range() ? sc.scrollTop / range() : 0;
  const restore = () => {
    const top = ratio * range();
    if (sc.scrollTo)
      sc.scrollTo({ top, behavior: "instant" }); // ignore the CSS smooth-scroll
    else sc.scrollTop = top;
  };
  change();
  requestAnimationFrame(restore);
  setTimeout(restore, 450); // again once the layout transition has finished
}

function enterReadingMode() {
  keepReadingPlace(() => appEl.classList.add("reading-mode"));
  closeMobileDrawer();
  // Best-effort true browser fullscreen; silently ignore if unsupported/blocked
  // (e.g. some mobile browsers or iframes disallow it) — the CSS-based
  // distraction-free layout above still applies either way.
  const el = document.documentElement;
  if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
  else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
}

function exitReadingMode() {
  keepReadingPlace(() => appEl.classList.remove("reading-mode"));
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  } else if (document.webkitFullscreenElement) {
    document.webkitExitFullscreen();
  }
}

function toggleReadingMode() {
  if (appEl.classList.contains("reading-mode")) exitReadingMode();
  else enterReadingMode();
}

readingModeBtn.addEventListener("click", enterReadingMode);
exitReadingBtn.addEventListener("click", exitReadingMode);

// Keep in sync if user exits browser fullscreen via Esc/back gesture directly
document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement) appEl.classList.remove("reading-mode");
});

// Escape key also exits our CSS reading mode even without native fullscreen
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && appEl.classList.contains("reading-mode"))
    exitReadingMode();
});

// ╔══════════════════════════════════════════════════════════╗
// ║  BROWSER HISTORY (Back/Forward between viewed notes)      ║
// ║                                                            ║
// ║  This is a single-page app; without this, the browser's    ║
// ║  Back button (or Android back gesture) would leave the     ║
// ║  site. We push a history entry whenever the main panel     ║
// ║  view changes — opening a note, or switching to the        ║
// ║  dashboard / timeline / browse — so Back returns to the    ║
// ║  previously viewed note instead of closing the site.       ║
// ║  pushState is called WITHOUT a URL change, so this also     ║
// ║  works when index.html is opened directly from disk.       ║
// ╚══════════════════════════════════════════════════════════╝
let __suppressHistory = false; // true while restoring a state (avoid re-push)

function currentViewState() {
  if (selectedId) return { view: "note", id: selectedId };
  if (sidebarView === "timeline") return { view: "timeline" };
  if (sidebarView === "browse") return { view: "browse" };
  return { view: "dashboard" };
}

function sameView(a, b) {
  return !!a && !!b && a.view === b.view && a.id === b.id;
}

// Record the current view as a new browser-history entry (skipped while
// we're restoring a state, and de-duplicated against the current entry).
function pushHistory() {
  if (__suppressHistory) return;
  const s = currentViewState();
  if (sameView(history.state, s)) return;
  try {
    history.pushState(s, "");
  } catch (err) {
    /* pushState blocked in rare sandboxed contexts — safe to ignore */
  }
}

// Restore a view from a history entry (on Back/Forward) WITHOUT pushing a
// new entry.
function applyViewState(state) {
  __suppressHistory = true;
  try {
    const s = state || { view: "dashboard" };
    if (s.view === "note" && s.id) {
      if (sidebarView !== "tree") {
        sidebarView = "tree";
        renderSidebarNav();
      }
      selectAndReveal(s.id);
    } else if (s.view === "timeline") {
      sidebarView = "timeline";
      renderSidebarNav();
      switchSidebarView();
    } else if (s.view === "browse") {
      sidebarView = "browse";
      renderSidebarNav();
      switchSidebarView();
    } else {
      if (sidebarView !== "tree") {
        sidebarView = "tree";
        renderSidebarNav();
      }
      selectedId = null;
      refreshTree();
      renderNotes();
    }
  } finally {
    __suppressHistory = false;
  }
}

window.addEventListener("popstate", (e) => {
  applyViewState(e.state);
});

// ╔══════════════════════════════════════════════════════════╗
// ║  INIT                                                     ║
// ╚══════════════════════════════════════════════════════════╝
// Clean up stale keys from older versions of this site (tree-expand
// state used to be saved; it no longer is, so remove any leftovers).
try {
  localStorage.removeItem("upsc-tree-expanded");
  localStorage.removeItem("upsc-tree-state");
} catch (err) {}

srsReconcile(true); // schedule revision for topics completed earlier
refreshTree();
renderSidebarNav();
renderNotes();

// Seed the initial history entry (the dashboard) so the first Back press
// returns here rather than immediately leaving the site.
history.replaceState(currentViewState(), "");

// Pull/push progress to the cloud so every browser shows the same data.
initSync();
