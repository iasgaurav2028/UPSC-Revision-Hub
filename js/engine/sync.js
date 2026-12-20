// ╔══════════════════════════════════════════════════════════════════╗
// ║  SYNC.JS — Cross-browser progress sync + backup/restore            ║
// ║                                                                    ║
// ║  Progress used to live only in this browser's localStorage, so     ║
// ║  clearing site data (or opening another browser) meant 0%. This    ║
// ║  module mirrors every progress key to a private GitHub Gist and    ║
// ║  pulls it back on load, so every browser shows the same progress.  ║
// ║                                                                    ║
// ║  Setup (once per browser): sidebar → ☁ Sync → paste a GitHub       ║
// ║  token with ONLY the "gist" scope. After that it's automatic.      ║
// ║                                                                    ║
// ║  Optional zero-setup viewing: put your Gist ID into                ║
// ║  PUBLIC_GIST_ID below and every browser loads your progress        ║
// ║  read-only with no token (a token is only needed to SAVE).         ║
// ╚══════════════════════════════════════════════════════════════════╝

const PUBLIC_GIST_ID = ""; // ← paste your Gist ID here (shown in ☁ Sync panel)

const SYNC_KEYS = [
  "upsc-completed",
  "upsc-bookmarked",
  "upsc-favourited",
  "upsc-recents",
  "upsc-revision-history",
  "upsc-daily-tracker",
  "upsc-quiz-results",
  "upsc-srs",
  "upsc-test-results",
  "upsc-test-seen",
  "upsc-mistakes",
];
const SYNC_FILE = "upsc-progress.json";
const SYNC_DESC = "UPSC Revision Hub — progress (auto-generated)";
const SYNC_CFG_KEY = "upsc-sync-config"; // { token, gistId }
const SYNC_META_KEY = "upsc-sync-meta"; // { updatedAt }

let syncStatus = "Not connected";
let syncTimer = null;
let syncBusy = false;

function syncCfg() {
  try {
    const c = JSON.parse(localStorage.getItem(SYNC_CFG_KEY) || "{}");
    if (!c.gistId && PUBLIC_GIST_ID) c.gistId = PUBLIC_GIST_ID;
    return c;
  } catch (e) {
    return PUBLIC_GIST_ID ? { gistId: PUBLIC_GIST_ID } : {};
  }
}
function setSyncCfg(c) {
  try {
    localStorage.setItem(SYNC_CFG_KEY, JSON.stringify(c));
  } catch (e) {}
}
function syncMeta() {
  try {
    return JSON.parse(localStorage.getItem(SYNC_META_KEY) || "{}");
  } catch (e) {
    return {};
  }
}
function setSyncMeta(m) {
  try {
    localStorage.setItem(SYNC_META_KEY, JSON.stringify(m));
  } catch (e) {}
}

function syncStateOf(s) {
  if (/^Not connected/.test(s)) return "off";
  if (/read-only/.test(s)) return "ro";
  if (/Syncing|Connecting|pending|reloading/.test(s)) return "busy";
  if (/✓|Up to date/.test(s)) return "ok";
  return "err";
}

function setSyncStatus(s) {
  syncStatus = s;
  const el = document.getElementById("syncStatusLine");
  if (el) el.textContent = s;
  const dot = document.getElementById("syncDot");
  if (dot) {
    dot.setAttribute("data-state", syncStateOf(s));
    dot.title = "Cloud sync: " + s;
  }
}

// ── Snapshot / apply ──────────────────────────────────────────────
function readLocalData() {
  const data = {};
  SYNC_KEYS.forEach((k) => {
    try {
      const v = localStorage.getItem(k);
      if (v) data[k] = JSON.parse(v);
    } catch (e) {}
  });
  return data;
}
function hasLocalProgress() {
  const d = readLocalData();
  return Object.keys(d).some((k) => {
    const v = d[k];
    return Array.isArray(v) ? v.length > 0 : Object.keys(v || {}).length > 0;
  });
}
function writeLocalData(data) {
  SYNC_KEYS.forEach((k) => {
    try {
      if (data[k] !== undefined)
        localStorage.setItem(k, JSON.stringify(data[k]));
    } catch (e) {}
  });
}

// Non-destructive merge of two progress snapshots (used on first
// connect / import, when we can't tell which side is "newer").
function mergeData(a, b) {
  const out = {};
  ["upsc-completed", "upsc-bookmarked", "upsc-favourited"].forEach((k) => {
    const m = Object.assign({}, a[k] || {}, b[k] || {});
    Object.keys(m).forEach((id) => {
      if (!m[id]) delete m[id];
    });
    out[k] = m;
  });
  const byTs = (arr, keyFn) => {
    const seen = {};
    arr.forEach((x) => {
      const key = keyFn(x);
      if (!seen[key] || (x.ts || 0) > (seen[key].ts || 0)) seen[key] = x;
    });
    return Object.values(seen).sort((x, y) => (y.ts || 0) - (x.ts || 0));
  };
  out["upsc-recents"] = byTs(
    [].concat(a["upsc-recents"] || [], b["upsc-recents"] || []),
    (x) => x.id,
  ).slice(0, 20);
  out["upsc-revision-history"] = byTs(
    [].concat(
      a["upsc-revision-history"] || [],
      b["upsc-revision-history"] || [],
    ),
    (x) => x.id + "|" + x.ts + "|" + x.action,
  ).slice(0, 2000);
  const dt = {};
  [a["upsc-daily-tracker"] || {}, b["upsc-daily-tracker"] || {}].forEach((t) =>
    Object.keys(t).forEach((d) => (dt[d] = Math.max(dt[d] || 0, t[d] || 0))),
  );
  out["upsc-daily-tracker"] = dt;
  const qa = a["upsc-quiz-results"] || {};
  const qb = b["upsc-quiz-results"] || {};
  const qr = {};
  new Set([...Object.keys(qa), ...Object.keys(qb)]).forEach((id) => {
    const x = qa[id];
    const y = qb[id];
    if (!x || !y) {
      qr[id] = x || y;
      return;
    }
    const latest = (x.ts || 0) >= (y.ts || 0) ? x : y;
    qr[id] = Object.assign({}, latest, {
      bestPct: Math.max(x.bestPct || 0, y.bestPct || 0),
      attempts: Math.max(x.attempts || 0, y.attempts || 0),
    });
  });
  out["upsc-quiz-results"] = qr;
  const sa = a["upsc-srs"] || {};
  const sb = b["upsc-srs"] || {};
  const sr = {};
  new Set([...Object.keys(sa), ...Object.keys(sb)]).forEach((id) => {
    const x = sa[id];
    const y = sb[id];
    sr[id] = !x || !y ? x || y : (x.last || 0) >= (y.last || 0) ? x : y;
  });
  out["upsc-srs"] = sr;
  const ra = a["upsc-test-results"] || {};
  const rb = b["upsc-test-results"] || {};
  const tr = {};
  new Set([...Object.keys(ra), ...Object.keys(rb)]).forEach((id) => {
    const x = ra[id];
    const y = rb[id];
    if (!x || !y) {
      tr[id] = x || y;
      return;
    }
    const latest = (x.ts || 0) >= (y.ts || 0) ? x : y;
    tr[id] = Object.assign({}, latest, {
      bestPct: Math.max(x.bestPct || 0, y.bestPct || 0),
      attempts: Math.max(x.attempts || 0, y.attempts || 0),
    });
  });
  out["upsc-test-results"] = tr;
  const ua = a["upsc-test-seen"] || {};
  const ub = b["upsc-test-seen"] || {};
  const ts = {};
  new Set([...Object.keys(ua), ...Object.keys(ub)]).forEach((id) => {
    ts[id] = Array.from(new Set([].concat(ua[id] || [], ub[id] || []))).slice(
      -4000,
    );
  });
  out["upsc-test-seen"] = ts;
  // mistake bank: union; if both sides have an entry keep the most recent one
  // (with the larger miss count)
  const ma = a["upsc-mistakes"] || {};
  const mb = b["upsc-mistakes"] || {};
  const mm = {};
  new Set([...Object.keys(ma), ...Object.keys(mb)]).forEach((k) => {
    const x = ma[k];
    const y = mb[k];
    if (!x || !y) {
      mm[k] = x || y;
      return;
    }
    const latest = (x.ts || 0) >= (y.ts || 0) ? x : y;
    mm[k] = Object.assign({}, latest, { w: Math.max(x.w || 1, y.w || 1) });
  });
  out["upsc-mistakes"] = mm;
  return out;
}

// ── GitHub Gist API ───────────────────────────────────────────────
async function gh(path, opts, token) {
  const headers = { Accept: "application/vnd.github+json" };
  if (token) headers.Authorization = "Bearer " + token;
  if (opts && opts.body) headers["Content-Type"] = "application/json";
  const res = await fetch(
    "https://api.github.com" + path,
    Object.assign({ headers, cache: "no-store" }, opts || {}),
  );
  if (!res.ok) {
    const err = new Error("GitHub " + res.status);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

async function findGist(token) {
  for (let page = 1; page <= 5; page++) {
    const list = await gh("/gists?per_page=100&page=" + page, {}, token);
    const hit = list.find((g) => g.description === SYNC_DESC);
    if (hit) return hit.id;
    if (list.length < 100) break;
  }
  return null;
}

async function fetchRemote(cfg) {
  const g = await gh("/gists/" + cfg.gistId, {}, cfg.token);
  const f = g.files && g.files[SYNC_FILE];
  if (!f) return null;
  let text = f.content;
  if (f.truncated) text = await (await fetch(f.raw_url)).text();
  return JSON.parse(text);
}

function buildPayload(updatedAt) {
  return {
    app: "upsc-revision-hub",
    version: 1,
    updatedAt,
    data: readLocalData(),
  };
}

async function pushRemote(cfg, updatedAt) {
  const content = JSON.stringify(buildPayload(updatedAt));
  const files = {};
  files[SYNC_FILE] = { content };
  await gh(
    "/gists/" + cfg.gistId,
    { method: "PATCH", body: JSON.stringify({ files }) },
    cfg.token,
  );
}

// ── Public API used by the rest of the app ────────────────────────
// Called from every save*() in core.js whenever progress changes.
function scheduleSync() {
  setSyncMeta({ updatedAt: Date.now() });
  const cfg = syncCfg();
  if (!cfg.token || !cfg.gistId) return;
  setSyncStatus("Changes pending…");
  clearTimeout(syncTimer);
  syncTimer = setTimeout(syncNow, 2500);
}

async function syncNow(opts) {
  const cfg = syncCfg();
  if (!cfg.gistId) return;
  if (syncBusy) return;
  syncBusy = true;
  const manual = opts && opts.manual;
  try {
    setSyncStatus("Syncing…");
    const remote = await fetchRemote(cfg);
    const localTs = syncMeta().updatedAt || 0;
    const remoteTs = remote ? remote.updatedAt || 0 : 0;

    // Remote is newer (or this browser is fresh/cleared) → pull.
    if (remote && remote.data && remoteTs > localTs) {
      let data = remote.data;
      if (localTs === 0 && hasLocalProgress()) {
        // Never synced here but has progress → merge, don't clobber.
        data = mergeData(readLocalData(), remote.data);
        writeLocalData(data);
        const ts = Date.now();
        setSyncMeta({ updatedAt: ts });
        if (cfg.token) await pushRemote(cfg, ts);
      } else {
        writeLocalData(data);
        setSyncMeta({ updatedAt: remoteTs });
      }
      setSyncStatus("Restored from cloud ✓ — reloading…");
      setTimeout(() => location.reload(), 400);
      return;
    }

    // Local is newer (or cloud empty) → push (needs a token).
    if (cfg.token && (localTs > remoteTs || !remote)) {
      const ts = localTs || Date.now();
      await pushRemote(cfg, ts);
      setSyncMeta({ updatedAt: ts });
      setSyncStatus("Saved to cloud ✓ " + new Date().toLocaleTimeString());
    } else if (!cfg.token) {
      setSyncStatus("Loaded (read-only — add a token to save changes)");
    } else {
      setSyncStatus("Up to date ✓ " + new Date().toLocaleTimeString());
    }
  } catch (e) {
    setSyncStatus(
      e.status === 401
        ? "Token rejected by GitHub — reconnect"
        : e.status === 404
          ? "Gist not found / token lacks 'gist' scope"
          : "Offline or GitHub unreachable — will retry",
    );
  } finally {
    syncBusy = false;
  }
}

async function connectSync(token, gistIdInput) {
  token = (token || "").trim();
  gistIdInput = (gistIdInput || "").trim();
  if (!token && !gistIdInput) {
    setSyncStatus("Paste a token (or a Gist ID for read-only)");
    return;
  }
  try {
    setSyncStatus("Connecting…");
    let gistId = gistIdInput || PUBLIC_GIST_ID || null;
    if (token && !gistId) gistId = await findGist(token);
    if (!gistId) {
      // First ever connect: create a private gist with current progress.
      const files = {};
      files[SYNC_FILE] = { content: JSON.stringify(buildPayload(Date.now())) };
      const g = await gh(
        "/gists",
        {
          method: "POST",
          body: JSON.stringify({
            description: SYNC_DESC,
            public: false,
            files,
          }),
        },
        token,
      );
      gistId = g.id;
      setSyncMeta({ updatedAt: Date.now() });
    }
    setSyncCfg({ token: token || undefined, gistId });
    await syncNow({ manual: true });
    renderSyncPanel(document.getElementById("treeContainer"));
  } catch (e) {
    setSyncStatus(
      e.status === 401
        ? "GitHub rejected this token"
        : e.status === 403 || e.status === 404
          ? "Token needs the 'gist' scope (use a classic token)"
          : "Could not connect — check internet",
    );
  }
}

function disconnectSync() {
  try {
    localStorage.removeItem(SYNC_CFG_KEY);
  } catch (e) {}
  setSyncStatus("Not connected");
  renderSyncPanel(document.getElementById("treeContainer"));
}

// ── File backup / restore ─────────────────────────────────────────
function exportBackup() {
  const blob = new Blob([JSON.stringify(buildPayload(Date.now()), null, 1)], {
    type: "application/json",
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download =
    "upsc-progress-" + new Date().toISOString().slice(0, 10) + ".json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function importBackup(file) {
  const r = new FileReader();
  r.onload = () => {
    try {
      const p = JSON.parse(r.result);
      if (!p || !p.data) throw new Error("bad file");
      const merged = mergeData(readLocalData(), p.data);
      writeLocalData(merged);
      setSyncMeta({ updatedAt: Date.now() });
      setSyncStatus("Backup imported ✓ — reloading…");
      const cfg = syncCfg();
      const done = () => setTimeout(() => location.reload(), 500);
      if (cfg.token && cfg.gistId) {
        pushRemote(cfg, syncMeta().updatedAt).then(done, done);
      } else done();
    } catch (e) {
      setSyncStatus("That file isn't a valid progress backup");
    }
  };
  r.readAsText(file);
}

// ── Offline: fetch every notes file once so the service worker caches it
async function cacheAllForOffline() {
  const note = document.getElementById("offlineNote");
  const say = (t) => note && (note.textContent = t);
  if (!("serviceWorker" in navigator) || !navigator.serviceWorker.controller) {
    say(
      "Offline mode switches on after the next page reload — reload once, then try again.",
    );
    return;
  }
  const chunks = new Set();
  (function walk(nodes) {
    nodes.forEach((n) => {
      if (n.chunk) chunks.add(n.chunk);
      if (n.children) walk(n.children);
    });
  })(TREE_DATA);
  const urls = [...chunks].map((c) => "js/content/" + c + ".js");
  if (!urls.length) {
    say("Nothing to download.");
    return;
  }
  let done = 0;
  let failed = 0;
  for (let i = 0; i < urls.length; i += 6) {
    await Promise.all(
      urls.slice(i, i + 6).map((u) =>
        fetch(u).then(
          (r) => {
            if (!r.ok) failed++;
            done++;
          },
          () => {
            failed++;
            done++;
          },
        ),
      ),
    );
    say("Saving… " + done + "/" + urls.length);
  }
  say(
    failed
      ? "Saved " +
          (urls.length - failed) +
          " of " +
          urls.length +
          " — check your connection and retry."
      : "✓ All " +
          urls.length +
          " note files saved — the site now works offline.",
  );
}

// ── Sidebar panel ─────────────────────────────────────────────────
function renderSyncPanel(container) {
  if (!container) return;
  const cfg = syncCfg();
  const connected = !!cfg.gistId;
  const canWrite = !!cfg.token;
  container.innerHTML = `
  <div class="sync-panel">
    <div class="sync-title">☁ Cloud sync</div>
    <div class="sync-status" id="syncStatusLine">${esc(syncStatus)}</div>
    ${
      connected
        ? `<div class="sync-help">Progress ${canWrite ? "auto-saves to" : "loads from"} your private Gist.<br>Gist ID: <code>${esc(cfg.gistId)}</code></div>
           <div class="sync-row">
             <button class="sync-btn" id="syncNowBtn">Sync now</button>
             <button class="sync-btn sync-danger" id="syncDiscBtn">Disconnect</button>
           </div>`
        : `<div class="sync-help">Open the site in any browser and see the same progress. One-time setup:<br>
           1. GitHub → Settings → Developer settings → <b>Personal access tokens → Tokens (classic)</b><br>
           2. Generate new token, tick <b>only “gist”</b><br>
           3. Paste it below.</div>`
    }
    ${
      !canWrite
        ? `<input class="sync-input" id="syncTokenIn" type="password" placeholder="GitHub token (gist scope)" autocomplete="off" />`
        : ""
    }
    ${
      !connected
        ? `<input class="sync-input" id="syncGistIn" type="text" placeholder="Gist ID (optional — read-only)" autocomplete="off" />`
        : ""
    }
    ${
      !canWrite
        ? `<div class="sync-row"><button class="sync-btn sync-primary" id="syncConnBtn">${connected ? "Add token to save" : "Connect"}</button></div>`
        : ""
    }
    <div class="sync-title" style="margin-top:16px">📥 Offline use</div>
    <div class="sync-help">Open notes are cached automatically. To read everything with no internet (metro, travel), save it all once.</div>
    <div class="sync-row"><button class="sync-btn" id="offlineBtn">Save all notes offline</button></div>
    <div class="sync-note" id="offlineNote"></div>
    <div class="sync-title" style="margin-top:16px">💾 File backup</div>
    <div class="sync-help">Download your progress as a file, or restore one (merged into current progress).</div>
    <div class="sync-row">
      <button class="sync-btn" id="syncExpBtn">Export</button>
      <button class="sync-btn" id="syncImpBtn">Import</button>
      <input type="file" id="syncImpFile" accept="application/json,.json" style="display:none" />
    </div>
  </div>`;
  const $ = (id) => document.getElementById(id);
  if ($("syncNowBtn"))
    $("syncNowBtn").onclick = () => syncNow({ manual: true });
  if ($("syncDiscBtn")) $("syncDiscBtn").onclick = disconnectSync;
  if ($("syncConnBtn"))
    $("syncConnBtn").onclick = () =>
      connectSync(
        $("syncTokenIn") && $("syncTokenIn").value,
        $("syncGistIn") && $("syncGistIn").value,
      );
  $("offlineBtn").onclick = cacheAllForOffline;
  $("syncExpBtn").onclick = exportBackup;
  $("syncImpBtn").onclick = () => $("syncImpFile").click();
  $("syncImpFile").onchange = (e) => {
    if (e.target.files[0]) importBackup(e.target.files[0]);
  };
}

// ── Startup ───────────────────────────────────────────────────────
function initSync() {
  try {
    // Ask the browser not to evict our storage under pressure.
    if (navigator.storage && navigator.storage.persist)
      navigator.storage.persist();
  } catch (e) {}
  const dot = document.getElementById("syncDot");
  if (dot) {
    dot.addEventListener("click", () => {
      sidebarView = "sync";
      renderSidebarNav();
      switchSidebarView();
      if (typeof openSidebar === "function") openSidebar();
    });
  }
  const cfg = syncCfg();
  setSyncStatus(cfg.gistId ? "Syncing…" : "Not connected");
  if (cfg.gistId) {
    syncNow();
    // Flush pending changes when the tab is hidden / closed.
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden" && cfg.token && syncTimer) {
        clearTimeout(syncTimer);
        syncTimer = null;
        syncNow();
      }
    });
  }
}
