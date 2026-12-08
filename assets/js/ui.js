/**
 * ui.js — Helper UI reusable (toast, modal, formatter)
 */
export function toast(message, type = "info", ms = 3500) {
  const c = document.getElementById("toastContainer");
  if (!c) return;
  const el = document.createElement("div");
  el.className = `toast toast-${type}`;
  el.textContent = message;
  c.appendChild(el);
  setTimeout(() => el.classList.add("show"), 10);
  setTimeout(() => {
    el.classList.remove("show");
    setTimeout(() => el.remove(), 300);
  }, ms);
}

export function modal({ title, body, onConfirm, confirmText = "Simpan", danger = false }) {
  return new Promise(resolve => {
    const overlay = document.createElement("div");
    overlay.className = "modal-overlay";
    overlay.innerHTML = `
      <div class="modal-card">
        <div class="modal-header">
          <h3>${title}</h3>
          <button class="btn-icon modal-close"><i data-lucide="x"></i></button>
        </div>
        <div class="modal-body">${body}</div>
        <div class="modal-footer">
          <button class="btn btn-ghost modal-cancel">Batal</button>
          <button class="btn ${danger ? "btn-danger" : "btn-primary"} modal-confirm">${confirmText}</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);
    if (window.lucide) lucide.createIcons();

    const close = (result) => {
      overlay.remove();
      resolve(result);
    };
    overlay.querySelector(".modal-close").onclick  = () => close(null);
    overlay.querySelector(".modal-cancel").onclick = () => close(null);
    overlay.querySelector(".modal-confirm").onclick = async () => {
      const result = onConfirm ? await onConfirm(overlay) : true;
      if (result !== false) close(result);
    };
    overlay.addEventListener("click", e => {
      if (e.target === overlay) close(null);
    });
  });
}

export function fmtDate(ts) {
  if (!ts) return "—";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit"
  });
}

export function fmtTime(ts) {
  if (!ts) return "—";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleTimeString("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit", minute: "2-digit", second: "2-digit"
  });
}

export function statusBadge(status) {
  const map = {
    granted: { cls: "badge-success", label: "Granted" },
    denied:  { cls: "badge-danger",  label: "Denied" },
    taken:   { cls: "badge-success", label: "Taken" },
    missed:  { cls: "badge-danger",  label: "Missed" },
    late:    { cls: "badge-warning", label: "Late" },
    online:  { cls: "badge-success", label: "Online" },
    offline: { cls: "badge-danger",  label: "Offline" }
  };
  const s = map[status] || { cls: "badge-neutral", label: status };
  return `<span class="badge ${s.cls}">${s.label}</span>`;
}

export function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[c]));
}
