// ╔══════════════════════════════════════════════════════════════════╗
// ║  DIALOG.JS — one reusable, on-brand confirmation dialog            ║
// ║                                                                    ║
// ║  Replaces the browser's plain window.confirm() popup.              ║
// ║                                                                    ║
// ║    appConfirm({                                                    ║
// ║      title, message, note?,            text                        ║
// ║      confirmText, cancelText,          button labels               ║
// ║      tone: "danger" | "warn",          colour of the confirm button║
// ║      icon: "⚠"                         emoji in the round badge    ║
// ║    }).then((ok) => { … })              ok === true → confirm button║
// ║                                                                    ║
// ║  The SAFE choice (cancel) is focused by default, Esc and a tap on  ║
// ║  the dark backdrop also mean "cancel", Tab stays inside the dialog ║
// ║  and focus returns to where it was when the dialog closes.         ║
// ╚══════════════════════════════════════════════════════════════════╝

let __appDialog = null; // { el, resolve, prevFocus }

function isAppDialogOpen() {
  return !!__appDialog;
}

function appConfirm(opts) {
  opts = opts || {};
  if (__appDialog) closeAppDialog(false); // never stack two dialogs

  return new Promise((resolve) => {
    const tone = opts.tone === "warn" ? "warn" : "danger";
    const el = document.createElement("div");
    el.className = "app-dialog-backdrop";
    el.id = "appDialog";
    el.innerHTML = `
      <div class="app-dialog tone-${tone}" role="alertdialog" aria-modal="true"
           aria-labelledby="appDialogTitle" aria-describedby="appDialogMsg">
        <div class="app-dialog-icon" aria-hidden="true">${esc(opts.icon || "⚠")}</div>
        <h2 class="app-dialog-title" id="appDialogTitle">${esc(opts.title || "Are you sure?")}</h2>
        <p class="app-dialog-msg" id="appDialogMsg">${esc(opts.message || "")}</p>
        ${opts.note ? `<p class="app-dialog-note">${esc(opts.note)}</p>` : ""}
        <div class="app-dialog-actions">
          <button type="button" class="app-dialog-btn primary" data-dlg="cancel">${esc(opts.cancelText || "Cancel")}</button>
          <button type="button" class="app-dialog-btn ${tone}" data-dlg="ok">${esc(opts.confirmText || "OK")}</button>
        </div>
      </div>`;
    document.body.appendChild(el);

    const state = {
      el,
      resolve,
      prevFocus: document.activeElement,
      onKey: null,
    };
    __appDialog = state;

    // a tap on the dark area around the dialog = "stay" (the safe answer)
    el.addEventListener("click", (e) => {
      if (e.target === el) closeAppDialog(false);
    });
    el.querySelectorAll("[data-dlg]").forEach((b) =>
      b.addEventListener("click", () =>
        closeAppDialog(b.getAttribute("data-dlg") === "ok"),
      ),
    );

    // keyboard: Esc = cancel, Tab cycles between the two buttons
    state.onKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closeAppDialog(false);
      } else if (e.key === "Tab") {
        const btns = Array.from(el.querySelectorAll(".app-dialog-btn"));
        const i = btns.indexOf(document.activeElement);
        e.preventDefault();
        btns[(i + (e.shiftKey ? btns.length - 1 : 1)) % btns.length].focus();
      }
    };
    document.addEventListener("keydown", state.onKey, true);

    const safe = el.querySelector('[data-dlg="cancel"]');
    if (safe) safe.focus({ preventScroll: true });
  });
}

function closeAppDialog(ok) {
  const d = __appDialog;
  if (!d) return;
  __appDialog = null;
  document.removeEventListener("keydown", d.onKey, true);
  d.el.classList.add("closing");
  setTimeout(() => d.el.remove(), 160);
  try {
    if (d.prevFocus && d.prevFocus.focus)
      d.prevFocus.focus({ preventScroll: true });
  } catch (err) {}
  d.resolve(!!ok);
}

// A plain information dialog with one "Close" button (used for the keyboard
// shortcuts help). `bodyHtml` is trusted markup built by the app itself.
function appInfo(opts) {
  opts = opts || {};
  if (__appDialog) closeAppDialog(false);
  return new Promise((resolve) => {
    const el = document.createElement("div");
    el.className = "app-dialog-backdrop";
    el.id = "appDialog";
    el.innerHTML = `
      <div class="app-dialog app-dialog-wide tone-warn" role="dialog" aria-modal="true" aria-labelledby="appDialogTitle">
        <div class="app-dialog-icon" aria-hidden="true">${esc(opts.icon || "ℹ")}</div>
        <h2 class="app-dialog-title" id="appDialogTitle">${esc(opts.title || "")}</h2>
        <div class="app-dialog-body">${opts.bodyHtml || ""}</div>
        <div class="app-dialog-actions">
          <button type="button" class="app-dialog-btn primary" data-dlg="cancel">${esc(opts.closeText || "Close")}</button>
        </div>
      </div>`;
    document.body.appendChild(el);
    const state = {
      el,
      resolve,
      prevFocus: document.activeElement,
      onKey: null,
    };
    __appDialog = state;
    el.addEventListener("click", (e) => {
      if (e.target === el) closeAppDialog(false);
    });
    el.querySelector("[data-dlg]").addEventListener("click", () =>
      closeAppDialog(false),
    );
    state.onKey = (e) => {
      if (e.key === "Escape" || e.key === "?") {
        e.preventDefault();
        e.stopPropagation();
        closeAppDialog(false);
      } else if (e.key === "Tab") {
        e.preventDefault(); // single button: keep focus on it
        el.querySelector("[data-dlg]").focus();
      }
    };
    document.addEventListener("keydown", state.onKey, true);
    el.querySelector("[data-dlg]").focus({ preventScroll: true });
  });
}
