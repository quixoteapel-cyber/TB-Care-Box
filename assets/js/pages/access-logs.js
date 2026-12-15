/**
 * pages/access-logs.js — Riwayat Akses (admin, pasien, bepergian)
 *
 * Fitur:
 * - Tabel semua log akses
 * - Filter: status, role, reason, search
 * - Badge hijau "Bepergian" untuk reason = travel_mode
 * - Row hijau untuk travel_mode
 * - Export CSV
 */
import { AccessLogs } from "../firestore.js";
import { fmtDate, statusBadge, escapeHtml, toast } from "../ui.js";

let logs = [];

export async function render(container) {
  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Riwayat Akses</h1>
        <p class="text-muted">Riwayat akses kotak obat (admin, pasien, dan mode bepergian)</p>
      </div>
      <button class="btn btn-ghost" id="btnExportCsv">
        <i data-lucide="download"></i> Export CSV
      </button>
    </div>

    <div class="card">
      <div class="card-toolbar">
        <input type="search" id="searchLog" class="input" placeholder="Cari nama, patient ID, atau UID..." />
        <select id="filterStatus" class="input">
          <option value="">Semua Status</option>
          <option value="granted">Diterima</option>
          <option value="denied">Ditolak</option>
        </select>
        <select id="filterRole" class="input">
          <option value="">Semua Role</option>
          <option value="admin">Admin</option>
          <option value="patient">Pasien</option>
          <option value="travel">Bepergian</option>
        </select>
        <select id="filterReason" class="input">
          <option value="">Semua Alasan</option>
          <option value="valid_schedule">Sesuai Jadwal</option>
          <option value="admin_access">Admin</option>
          <option value="travel_mode">Mode Bepergian</option>
          <option value="unknown_card">Kartu Tidak Dikenal</option>
          <option value="inactive_patient">Pasien Nonaktif</option>
          <option value="outside_schedule">Di Luar Jadwal</option>
          <option value="invalid_time">Waktu Tidak Valid</option>
          <option value="configuration_unavailable">Data Belum Sync</option>
        </select>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Waktu</th>
              <th>Event ID</th>
              <th>Nama / ID</th>
              <th>Role</th>
              <th>RFID UID</th>
              <th>Status</th>
              <th>Alasan</th>
              <th>Catatan</th>
              <th>Device</th>
            </tr>
          </thead>
          <tbody id="logTbody">
            <tr><td colspan="9" class="text-center text-muted">Memuat...</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  `;
  if (window.lucide) lucide.createIcons();

  try {
    logs = await AccessLogs.list({ limitCount: 500 });
    console.log("[access-logs] loaded", logs.length, "entries");
  } catch (e) {
    console.error(e);
    toast("Gagal memuat access logs", "danger");
  }
  renderRows();

  document.getElementById("searchLog").oninput     = renderRows;
  document.getElementById("filterStatus").onchange = renderRows;
  document.getElementById("filterRole").onchange   = renderRows;
  document.getElementById("filterReason").onchange = renderRows;
  document.getElementById("btnExportCsv").onclick  = exportCsv;
}

// ==================== RENDER ====================
function renderRows() {
  const tbody = document.getElementById("logTbody");
  if (!tbody) return;

  const q       = (document.getElementById("searchLog").value || "").toLowerCase();
  const fStatus = document.getElementById("filterStatus").value;
  const fRole   = document.getElementById("filterRole").value;
  const fReason = document.getElementById("filterReason").value;

  const filtered = logs.filter(l => {
    if (fStatus && l.status !== fStatus) return false;
    if (fReason && l.reason !== fReason) return false;

    const isAdmin  = l.is_admin === true || l.role === "admin";
    const isTravel = l.reason === "travel_mode";

    if (fRole) {
      if (fRole === "admin" && !isAdmin) return false;
      if (fRole === "patient" && (isAdmin || isTravel)) return false;
      if (fRole === "travel" && !isTravel) return false;
    }

    if (q) {
      const hay = `${l.patient_name || ""} ${l.patient_id || ""} ${l.rfid_uid || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="9" class="text-center text-muted">Belum ada log</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(l => {
    const isAdmin  = l.is_admin === true || l.role === "admin";
    const isTravel = l.reason === "travel_mode";

    let roleBadge;
    if (isAdmin) {
      roleBadge = `<span class="badge badge-warning">ADMIN</span>`;
    } else if (isTravel) {
      roleBadge = `<span class="badge badge-success">
        <i data-lucide="plane" style="width:11px;height:11px;vertical-align:middle"></i> Bepergian
      </span>`;
    } else {
      roleBadge = `<span class="badge badge-neutral">PASIEN</span>`;
    }

    const rowClass = isTravel ? "row-travel" : (l.status === "granted" ? "" : "row-denied");

    return `
      <tr class="${rowClass}">
        <td class="text-xs font-mono">${fmtDate(l.timestamp)}</td>
        <td class="font-mono text-xs">${escapeHtml(l.event_id || "—")}</td>
        <td>
          <div>${escapeHtml(l.patient_name || "—")}</div>
          <small class="text-muted font-mono">${escapeHtml(l.patient_id || "—")}</small>
        </td>
        <td>${roleBadge}</td>
        <td class="font-mono text-xs">${escapeHtml(l.rfid_uid || "—")}</td>
        <td>${statusBadge(l.status)}</td>
        <td><code class="text-xs">${escapeHtml(l.reason || "—")}</code></td>
        <td class="text-xs">${escapeHtml(l.notes || "—")}</td>
        <td class="font-mono text-xs">${escapeHtml(l.device_id || "—")}</td>
      </tr>
    `;
  }).join("");

  if (window.lucide) lucide.createIcons();
}

// ==================== EXPORT CSV ====================
function exportCsv() {
  if (!logs.length) {
    toast("Tidak ada data untuk diexport", "warning");
    return;
  }

  const headers = [
    "timestamp", "event_id", "patient_id", "patient_name",
    "role", "rfid_uid", "status", "reason", "notes", "device_id"
  ];

  const rows = logs.map(l => {
    const isAdmin  = l.is_admin === true || l.role === "admin";
    const isTravel = l.reason === "travel_mode";
    const role = isAdmin ? "ADMIN" : isTravel ? "BEPERGIAN" : "PASIEN";
    return [
      fmtDate(l.timestamp),
      l.event_id,
      l.patient_id,
      l.patient_name,
      role,
      l.rfid_uid,
      l.status,
      l.reason,
      l.notes,
      l.device_id
    ];
  });

  const csv = [headers, ...rows]
    .map(r => r.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","))
    .join("\n");

  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
  const url  = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `access_logs_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);

  toast("CSV berhasil diexport", "success", 2000);
}

export function unmount() {
  logs = [];
}
