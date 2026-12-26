// ╔══════════════════════════════════════════════════════════════════╗
// ║  ENGINE-TREE.JS — Sidebar: tree rendering & navigation views        ║
// ║                                                                    ║
// ║  Depends on engine-core.js (state, findNode, esc, colors).         ║
// ║  Contains: the nested tree renderer, sidebar nav tabs (Tree/       ║
// ║  Browse/Bookmarks/Favourites/Recent/History/Tracker/Timeline),     ║
// ║  and the list renderers for bookmarks/favourites/recents/history/  ║
// ║  tracker. Also the mobile drawer's tree-related handlers.          ║
// ╚══════════════════════════════════════════════════════════════════╝

function renderTree(nodes, depth, rootId) {
  let html = "";
  // Cap visual indent so deeply nested items (6-7 levels) never overflow
  // the sidebar — after depth 4, stop adding further indent.
  const cappedDepth = Math.min(depth, 4);
  const indentStep = 14;
  const rowPadding = 10 + cappedDepth * indentStep;

  for (const node of nodes) {
    const hasChildren = node.children && node.children.length > 0;
    const isExpanded = !!expanded[node.id];
    const isSelected = selectedId === node.id;
    const isLeaf = !!node.isLeaf && node.id !== "syllabus";
    const isDone = isLeaf && !!completed[node.id];
    const prog = !isLeaf ? subtreeProgress(node) : null;
    const currentRootId = depth === 0 ? node.id : rootId;
    const accentColor = getSubjectColor(currentRootId);

    html += `<div>`;
    html += `<div class="tree-row ${isSelected ? "selected" : ""}" role="treeitem" tabindex="-1" aria-level="${depth + 1}" aria-selected="${isSelected}"${hasChildren ? ` aria-expanded="${isExpanded}"` : ""} data-id="${node.id}" data-haschildren="${hasChildren}" data-isleaf="${node.id === "syllabus" ? "special" : isLeaf}" style="padding-left:${rowPadding}px; ${isSelected ? `border-left-color:${accentColor};` : ""}">`;
    html += `<span class="tree-chevron ${hasChildren ? (isExpanded ? "expanded" : "") : "hidden"}" style="${depth === 0 ? `color:${accentColor};` : ""}">▶</span>`;
    if (isLeaf) {
      html += `<span class="tree-check ${isDone ? "done" : ""}" data-checkid="${node.id}" style="${isDone ? `background:${accentColor};border-color:${accentColor};` : ""}">${isDone ? "✓" : ""}</span>`;
    } else {
      html += `<span class="tree-icon">${node.icon || ""}</span>`;
    }
    html += `<div class="tree-label-wrap">`;
    html += `<div class="tree-title ${depth === 0 ? "depth-0" : ""}">${node.title}</div>`;
    if (node.subtitle)
      html += `<div class="tree-subtitle">${node.subtitle}</div>`;
    if (node.pageRef) html += `<div class="tree-pageref">${node.pageRef}</div>`;
    // quiz status chip on its own line (a chip at the right edge squeezed the
    // titles of deeply nested topics in the narrow sidebar)
    if (isLeaf) html += tqBadgeHtml(node);
    html += `</div>`;
    if (prog && prog.total > 0) {
      html += `<div class="tree-progress-mini">${prog.done}/${prog.total}${tqGroupMiniHtml(node)}</div>`;
    }
    html += `</div>`;

    if (hasChildren) {
      // Fixed small margin for the connector line only — does NOT compound
      // across nesting levels (each child renders its own indent via padding).
      html += `<div class="tree-children ${isExpanded ? "" : "collapsed"}" role="group" style="margin-left:14px">`;
      html += renderTree(node.children, depth + 1, currentRootId);
      html += `</div>`;
    }
    html += `</div>`;
  }
  return html;
}

function refreshTree() {
  if (sidebarView !== "tree") return; // don't overwrite an alternate view
  const container = document.getElementById("treeContainer");
  // remember keyboard focus: the tree is re-drawn after every click / key press
  const focused = container.contains(document.activeElement)
    ? document.activeElement
    : null;
  const focusId =
    focused && focused.getAttribute ? focused.getAttribute("data-id") : null;
  container.innerHTML = renderTree(TREE_DATA, 0, null);
  container.setAttribute("role", "tree");
  container.setAttribute("aria-label", "Syllabus");
  attachTreeHandlers();
  // one tab stop for the whole tree (roving tabindex): the focused row, else
  // the selected row, else the first row
  const rowFor = (id) =>
    id ? container.querySelector(`.tree-row[data-id="${id}"]`) : null;
  const stop =
    rowFor(focusId) ||
    container.querySelector(".tree-row.selected") ||
    container.querySelector(".tree-row");
  if (stop) stop.setAttribute("tabindex", "0");
  if (focusId && rowFor(focusId))
    rowFor(focusId).focus({ preventScroll: true });
  refreshOverallProgress();
  tqUpdateNavBadge();
}

// Keyboard support for the syllabus tree (↑ ↓ Home End, → expands / enters,
// ← collapses / goes to parent, Enter or Space opens a topic).
(function () {
  const container = document.getElementById("treeContainer");
  const visibleRows = () =>
    Array.from(container.querySelectorAll(".tree-row")).filter(
      (r) => !r.closest(".tree-children.collapsed"),
    );
  const moveTo = (row) => {
    if (!row) return;
    container
      .querySelectorAll('.tree-row[tabindex="0"]')
      .forEach((r) => r.setAttribute("tabindex", "-1"));
    row.setAttribute("tabindex", "0");
    row.focus();
  };
  container.addEventListener("keydown", (e) => {
    const row = e.target.closest && e.target.closest(".tree-row");
    if (!row || sidebarView !== "tree") return;
    const rows = visibleRows();
    const i = rows.indexOf(row);
    const id = row.getAttribute("data-id");
    const hasChildren = row.getAttribute("data-haschildren") === "true";
    let handled = true;
    switch (e.key) {
      case "ArrowDown":
        moveTo(rows[Math.min(rows.length - 1, i + 1)]);
        break;
      case "ArrowUp":
        moveTo(rows[Math.max(0, i - 1)]);
        break;
      case "Home":
        moveTo(rows[0]);
        break;
      case "End":
        moveTo(rows[rows.length - 1]);
        break;
      case "ArrowRight":
        if (hasChildren && !expanded[id]) {
          expanded[id] = true;
          saveExpanded();
          refreshTree();
        } else if (hasChildren) moveTo(rows[i + 1]);
        break;
      case "ArrowLeft":
        if (hasChildren && expanded[id]) {
          expanded[id] = false;
          saveExpanded();
          refreshTree();
        } else {
          const group = row.closest(".tree-children");
          moveTo(group && group.previousElementSibling);
        }
        break;
      case "Enter":
      case " ":
        row.click();
        break;
      default:
        handled = false;
    }
    if (handled) e.preventDefault();
  });
})();

function refreshOverallProgress() {
  const p = overallProgress();
  document.getElementById("overallFill").style.width = p.pct + "%";
  document.getElementById("overallPct").textContent = p.pct + "%";
}

// ╔══════════════════════════════════════════════════════════╗
// ║  SIDEBAR VIEW SWITCHER — Tree / Bookmarks / Favourites /   ║
// ║  Recents / Revision History / Daily Tracker                ║
// ╚══════════════════════════════════════════════════════════╝
let sidebarView = "tree";

const SIDEBAR_VIEWS = [
  { id: "tree", label: "Tree", icon: "🌳" },
  { id: "browse", label: "Browse", icon: "🗂" },
  { id: "bookmarks", label: "Bookmarks", icon: "🔖" },
  { id: "favourites", label: "Favourites", icon: "⭐" },
  { id: "recents", label: "Recent", icon: "🕐" },
  { id: "history", label: "History", icon: "📋" },
  { id: "tracker", label: "Tracker", icon: "📅" },
  { id: "timeline", label: "Timeline", icon: "📈" },
  { id: "revise", label: "Revise", icon: "🔁" },
  { id: "quizzes", label: "Quizzes", icon: "📝" },
  { id: "tests", label: "Tests", icon: "🎲" },
  { id: "sync", label: "Sync", icon: "☁" },
];

function renderSidebarNav() {
  const nav = document.getElementById("sidebarNav");
  nav.innerHTML = SIDEBAR_VIEWS.map(
    (v) => `
    <button class="sidebar-nav-btn ${v.id === sidebarView ? "active" : ""}" data-view="${v.id}">${v.icon} ${v.label}${v.id === "revise" && srsDueCount() > 0 ? `<span class="nav-badge">${srsDueCount()}</span>` : ""}${v.id === "quizzes" && tqSummary().ready > 0 ? `<span class="nav-badge nav-badge-gold">${tqSummary().ready}</span>` : ""}</button>
  `,
  ).join("");
  nav.querySelectorAll(".sidebar-nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      sidebarView = btn.getAttribute("data-view");
      renderSidebarNav();
      switchSidebarView();
    });
  });
}

function switchSidebarView() {
  const container = document.getElementById("treeContainer");
  if (sidebarView !== "tree") {
    // the other panels are plain lists / forms, not the syllabus tree
    container.removeAttribute("role");
    container.removeAttribute("aria-label");
  }
  if (sidebarView === "tree") {
    refreshTree();
    return;
  }
  if (sidebarView === "bookmarks") {
    renderBookmarksList(container);
    return;
  }
  if (sidebarView === "favourites") {
    renderFavouritesList(container);
    return;
  }
  if (sidebarView === "recents") {
    renderRecentsList(container);
    return;
  }
  if (sidebarView === "history") {
    renderHistoryList(container);
    return;
  }
  if (sidebarView === "tracker") {
    renderTrackerView(container);
    return;
  }
  if (sidebarView === "quizzes") {
    renderQuizzesInto(container);
    return;
  }
  if (sidebarView === "tests") {
    renderTestsInto(container);
    return;
  }
  if (sidebarView === "revise") {
    renderDueInto(container, 50);
    return;
  }
  if (sidebarView === "sync") {
    renderSyncPanel(container);
    return;
  }
  if (sidebarView === "timeline") {
    container.innerHTML = `<div class="side-list-empty">📈 Timeline opened in the main panel.<br>Tap any point on the timeline to view its notes.</div>`;
    selectedId = null;
    renderTimelineView();
    closeMobileDrawer();
    pushHistory();
    return;
  }
  if (sidebarView === "browse") {
    container.innerHTML = `<div class="side-list-empty">🗂 Browse view opened in the main panel.<br>Switch between Cards, List, and Grid layouts there.</div>`;
    selectedId = null;
    renderBrowseAllView();
    closeMobileDrawer();
    pushHistory();
    return;
  }
}

function openNoteFromSideList(id) {
  selectAndReveal(id);
  closeMobileDrawer();
}

function timeAgo(ts) {
  const diffMs = Date.now() - ts;
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return mins + "m ago";
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return hrs + "h ago";
  const days = Math.floor(hrs / 24);
  if (days < 30) return days + "d ago";
  return new Date(ts).toLocaleDateString();
}

function renderBookmarksList(container) {
  const ids = Object.keys(bookmarked).filter((id) => bookmarked[id]);
  if (ids.length === 0) {
    container.innerHTML = `<div class="side-list-empty">📑 No bookmarks yet.<br>Tap the bookmark icon on any note to save it here.</div>`;
    return;
  }
  container.innerHTML =
    `<div class="side-list">` +
    ids
      .map((id) => {
        const node = findNode(TREE_DATA, id);
        if (!node) return "";
        return `<div class="side-list-item" data-openid="${id}">
      <div class="side-list-title">🔖 ${esc(node.title)}</div>
      <div class="side-list-meta">${esc(findPath(TREE_DATA, id, []).slice(0, -1).join(" › ") || "")}</div>
    </div>`;
      })
      .join("") +
    `</div>`;
  attachSideListHandlers(container);
}

function renderFavouritesList(container) {
  const ids = Object.keys(favourited).filter((id) => favourited[id]);
  if (ids.length === 0) {
    container.innerHTML = `<div class="side-list-empty">⭐ No favourite topics yet.<br>Tap the star icon on any note to mark it as a favourite.</div>`;
    return;
  }
  container.innerHTML =
    `<div class="side-list">` +
    ids
      .map((id) => {
        const node = findNode(TREE_DATA, id);
        if (!node) return "";
        return `<div class="side-list-item" data-openid="${id}">
      <div class="side-list-title">⭐ ${esc(node.title)}</div>
      <div class="side-list-meta">${esc(findPath(TREE_DATA, id, []).slice(0, -1).join(" › ") || "")}</div>
    </div>`;
      })
      .join("") +
    `</div>`;
  attachSideListHandlers(container);
}

function renderRecentsList(container) {
  if (recents.length === 0) {
    container.innerHTML = `<div class="side-list-empty">🕐 Nothing opened yet.<br>Topics you view will show up here — pick up where you left off.</div>`;
    return;
  }
  container.innerHTML =
    `<div class="side-list">` +
    `<div class="side-list-item" data-openid="${recents[0].id}" style="background:rgba(201,168,76,0.08)">
      <div class="side-list-title">▶ Continue Reading: ${esc(recents[0].title)}</div>
      <div class="side-list-meta">${timeAgo(recents[0].ts)}</div>
    </div>` +
    recents
      .slice(1)
      .map(
        (r) => `
    <div class="side-list-item" data-openid="${r.id}">
      <div class="side-list-title">${esc(r.title)}</div>
      <div class="side-list-meta">${timeAgo(r.ts)}</div>
    </div>`,
      )
      .join("") +
    `</div>`;
  attachSideListHandlers(container);
}

function renderHistoryList(container) {
  if (revisionHistory.length === 0) {
    container.innerHTML = `<div class="side-list-empty">📋 No revision history yet.<br>Marking topics done or completing quizzes will log activity here.</div>`;
    return;
  }
  container.innerHTML =
    `<div class="side-list">` +
    revisionHistory
      .slice(0, 60)
      .map(
        (r) => `
    <div class="side-list-item" data-openid="${r.id}">
      <div class="side-list-title">${esc(r.title)}</div>
      <div class="side-list-meta">${esc(r.action)} &nbsp;·&nbsp; ${timeAgo(r.ts)}</div>
    </div>`,
      )
      .join("") +
    `</div>`;
  attachSideListHandlers(container);
}

function renderTrackerView(container) {
  const days = Object.keys(dailyTracker).sort().reverse().slice(0, 30);
  if (days.length === 0) {
    container.innerHTML = `<div class="side-list-empty">📅 No activity tracked yet.<br>Open any topic today to start your daily streak.</div>`;
    return;
  }
  const maxCount = Math.max(...days.map((d) => dailyTracker[d].count), 1);
  container.innerHTML =
    `<div class="tracker-cal">` +
    days
      .map((d) => {
        const info = dailyTracker[d];
        const pct = Math.round((info.count / maxCount) * 100);
        return `<div class="tracker-day-row" style="flex-direction:column;align-items:stretch">
      <div style="display:flex;justify-content:space-between">
        <span class="tracker-day-date">${esc(d)}</span>
        <span class="tracker-day-count">${info.count} topic${info.count !== 1 ? "s" : ""}</span>
      </div>
      <div class="tracker-bar-track"><div class="tracker-bar-fill" style="width:${pct}%"></div></div>
    </div>`;
      })
      .join("") +
    `</div>`;
}

function attachSideListHandlers(container) {
  container.querySelectorAll(".side-list-item").forEach((item) => {
    item.addEventListener("click", () => {
      openNoteFromSideList(item.getAttribute("data-openid"));
    });
  });
}

function attachTreeHandlers() {
  document.querySelectorAll(".tree-check").forEach((chk) => {
    chk.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = chk.getAttribute("data-checkid");
      completed[id] = !completed[id];
      saveCompleted();
      refreshTree();
      if (selectedId === id) renderNotes(); // update mark-done button state if viewing this note
    });
  });

  document.querySelectorAll(".tree-row").forEach((row) => {
    row.addEventListener("click", () => {
      const id = row.getAttribute("data-id");
      const hasChildren = row.getAttribute("data-haschildren") === "true";
      const isLeafAttr = row.getAttribute("data-isleaf");

      if (hasChildren) {
        expanded[id] = !expanded[id];
        saveExpanded();
      }
      if (isLeafAttr === "true" || isLeafAttr === "special") {
        if (selectedId === id) {
          // already open: just bring it back to the top (clicking it used to
          // un-select it and drop you on the dashboard)
          const sc = document.querySelector(".notes-scroll");
          if (sc && sc.scrollTo) sc.scrollTo({ top: 0, behavior: "smooth" });
          closeMobileDrawer();
        } else {
          selectedId = id;
          renderNotes();
          closeMobileDrawer();
          pushHistory();
        }
      }
      refreshTree();
    });
  });
}

// ╔══════════════════════════════════════════════════════════╗
// ║  SEARCH                                                   ║
// ╚══════════════════════════════════════════════════════════╝
const searchInput = document.getElementById("searchInput");
const searchResults = document.getElementById("searchResults");

const SEARCH_FILTERS = [
  { id: "all", label: "All" },
  { id: "todo", label: "Not done" },
  { id: "done", label: "Done" },
  { id: "quiz", label: "Has quiz" },
  { id: "due", label: "Due" },
];
let searchFilter = "all";

function renderSearchFilters() {
  const el = document.getElementById("searchFilters");
  if (!el) return;
  el.innerHTML = SEARCH_FILTERS.map(
    (f) =>
      `<button class="search-chip ${f.id === searchFilter ? "active" : ""}" data-sf="${f.id}">${f.label}</button>`,
  ).join("");
  el.querySelectorAll(".search-chip").forEach((b) =>
    b.addEventListener("click", () => {
      searchFilter = b.getAttribute("data-sf");
      renderSearchFilters();
      runSearch();
    }),
  );
}

function searchFilterPass(item) {
  if (searchFilter === "todo") return !completed[item.id];
  if (searchFilter === "done") return !!completed[item.id];
  if (searchFilter === "quiz") return item.hasQuiz;
  if (searchFilter === "due")
    return srsDueItems().some((d) => d.id === item.id);
  return true;
}

searchInput.addEventListener("input", runSearch);
renderSearchFilters();

function runSearch() {
  const q = searchInput.value.trim().toLowerCase();
  if (!q && searchFilter === "all") {
    searchResults.classList.remove("active");
    searchResults.innerHTML = "";
    return;
  }
  // every word typed must appear in the title or its path (any order)
  const terms = q.split(/\s+/).filter(Boolean);
  const matches = SEARCH_INDEX.filter((item) => {
    if (!searchFilterPass(item)) return false;
    const hay = (item.title + " " + item.path).toLowerCase();
    return terms.every((t) => hay.includes(t));
  }).slice(0, 15);
  if (matches.length === 0) {
    searchResults.innerHTML = `<div class="search-empty">No matching topics found</div>`;
  } else {
    searchResults.innerHTML = matches
      .map(
        (m) => `
      <div class="search-result-item" data-searchid="${m.id}">
        <div class="search-result-title">${m.title}</div>
        <div class="search-result-path">${m.path}</div>
      </div>`,
      )
      .join("");
  }
  searchResults.classList.add("active");

  document.querySelectorAll(".search-result-item").forEach((item) => {
    item.addEventListener("click", () => {
      const id = item.getAttribute("data-searchid");
      selectAndReveal(id);
      searchInput.value = "";
      searchResults.classList.remove("active");
      closeMobileDrawer();
    });
  });
}

document.addEventListener("click", (e) => {
  if (!e.target.closest(".search-wrap"))
    searchResults.classList.remove("active");
});

// Expand all ancestors of a node and select it
function selectAndReveal(id) {
  function expandAncestors(nodes, targetId, ancestors) {
    for (const n of nodes) {
      if (n.id === targetId) {
        ancestors.forEach((a) => (expanded[a] = true));
        return true;
      }
      if (
        n.children &&
        expandAncestors(n.children, targetId, [...ancestors, n.id])
      )
        return true;
    }
    return false;
  }
  expandAncestors(TREE_DATA, id, []);
  saveExpanded();
  selectedId = id;
  refreshTree();
  renderNotes();
  pushHistory();
  // On phones, close the drawer after opening a topic so the note is visible.
  if (isDrawerMode() && sidebar.classList.contains("open")) {
    closeMobileDrawer();
  }
}

// Smoothly scroll the sidebar tree so the given node's row is near the top
// of the tree container (used e.g. after clicking a dashboard card, so the
// revealed subject slides into view rather than being below the fold).
function scrollTreeToNode(id) {
  requestAnimationFrame(() => {
    const container = document.querySelector(".tree-container");
    if (!container) return;
    const row = container.querySelector(`.tree-row[data-id="${id}"]`);
    if (!row) return;
    // On short screens the whole sidebar is the scroller (the tree itself
    // doesn't scroll), so pick whichever of the two can actually scroll.
    const scrollable = (el) =>
      el.scrollHeight > el.clientHeight + 1 &&
      /auto|scroll/.test(getComputedStyle(el).overflowY);
    const scroller = scrollable(container)
      ? container
      : document.getElementById("sidebar");
    const cRect = scroller.getBoundingClientRect();
    const rRect = row.getBoundingClientRect();
    const top = scroller.scrollTop + (rRect.top - cRect.top) - 8;
    scroller.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  });
}

// ╔══════════════════════════════════════════════════════════╗
// ║  NOTES / DASHBOARD RENDERING                              ║
// ╚══════════════════════════════════════════════════════════╝
