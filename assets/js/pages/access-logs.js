/**
 * pages/access-logs.js — Access logs (granted/denied)
 * Sumber: collection access_logs
 */
import { AccessLogs } from "../firestore.js";
import { fmtDate, statusBadge, escapeHtml, toast } from "../ui.js";

let logs = [];

export async function render(container) {
  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Access Logs</h1>
        <p class="text-muted">Riwayat akses kartu RFID</p>
      </div>
      <button class="btn btn-ghost" id="btnExportCsv">
        <i data-lucide="download"></i> Export CSV
      </button>
    </div>

    <div class="card">
      <div class="card-toolbar">
        <input type="search" id="searchLog" class="input" placeholder="Cari nama atau patient ID..." />
        <select id="filterStatus" class="input">
          <option value="">Semua Status</option>
          <option value="granted">Granted</option>
          <option value="denied">Denied</option>
        </select>
        <select id="filterReason" class="input">
          <option value="">Semua Alasan</option>
          <option value="valid_schedule">valid_schedule</option>
          <option value="unknown_card">unknown_card</option>
          <option value="inactive_patient">inactive_patient</option>
          <option value="outside_schedule">outside_schedule</option>
          <option value="invalid_time">invalid_time</option>
          <option value="configuration_unavailable">configuration_unavailable</option>
        </select>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Waktu</th>
              <th>Event ID</th>
              <th>Pasien</th>
              <th>RFID UID</th>
              <th>Status</th>
              <th>Alasan</th>
              <th>Device</th>
            </tr>
          </thead>
          <tbody id="logTbody">
            <tr><td colspan="7" class="text-center">Memuat...</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  `;
  if (window.lucide) lucide.createIcons();

  try {
    logs = await AccessLogs.list({ limitCount: 500 });
  } catch (e) {
    console.error(e);
    toast("Gagal memuat access logs", "danger");
  }
  renderRows();

  document.getElementById("searchLog").oninput     = renderRows;
  document.getElementById("filterStatus").onchange = renderRows;
  document.getElementById("filterReason").onchange = renderRows;
  document.getElementById("btnExportCsv").onclick  = exportCsv;
}

function renderRows() {
  const tbody = document.getElementById("logTbody");
  if (!tbody) return;
  const q = document.getElementById("searchLog").value.toLowerCase();
  const fStatus = document.getElementById("filterStatus").value;
  const fReason = document.getElementById("filterReason").value;

  const filtered = logs.filter(l => {
    if (fStatus && l.status !== fStatus) return false;
    if (fReason && l.reason !== fReason) return false;
    if (q) {
      const hay = `${l.patient_name || ""} ${l.patient_id || ""} ${l.rfid_uid || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted">Belum ada log</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(l => `
    <tr>
      <td class="text-xs font-mono">${fmtDate(l.timestamp)}</td>
      <td class="font-mono text-xs">${escapeHtml(l.event_id || "—")}</td>
      <td>
        <div>${escapeHtml(l.patient_name || "—")}</div>
        <small class="text-muted font-mono">${escapeHtml(l.patient_id || "—")}</small>
      </td>
      <td class="font-mono text-xs">${escapeHtml(l.rfid_uid || "—")}</td>
      <td>${statusBadge(l.status)}</td>
      <td><code class="text-xs">${escapeHtml(l.reason || "—")}</code></td>
      <td class="font-mono text-xs">${escapeHtml(l.device_id || "—")}</td>
    </tr>
  `).join("");
}

function exportCsv() {
  if (!logs.length) { toast("Tidak ada data untuk diexport", "warning"); return; }
  const headers = ["timestamp","event_id","patient_id","patient_name","rfid_uid","status","reason","device_id"];
  const rows = logs.map(l => [
    fmtDate(l.timestamp),
    l.event_id, l.patient_id, l.patient_name, l.rfid_uid,
    l.status, l.reason, l.device_id
  ]);
  const csv = [headers, ...rows]
    .map(r => r.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","))
    .join("\n");

  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
  const url  = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `access_logs_${new Date().toISOString().slice(0,10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function unmount() { logs = []; }
