/**
 * pages/therapy-records.js — Therapy records
 * Sumber: collection therapy_records
 *
 * CATATAN: status "taken" hanya berarti akses obat berhasil tercatat,
 * BUKAN bukti obat sudah diminum.
 */
import { TherapyRecords, Patients } from "../firestore.js";
import { fmtDate, statusBadge, escapeHtml, toast } from "../ui.js";

let records = [];
let patients = [];

export async function render(container) {
  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Therapy Records</h1>
        <p class="text-muted">Rekaman aktivitas terapi pasien</p>
      </div>
      <button class="btn btn-ghost" id="btnExport">
        <i data-lucide="download"></i> Export CSV
      </button>
    </div>

    <div class="card">
      <div class="card-toolbar">
        <select id="filterPatient" class="input">
          <option value="">Semua Pasien</option>
        </select>
        <select id="filterStatus" class="input">
          <option value="">Semua Status</option>
          <option value="taken">Taken</option>
          <option value="missed">Missed</option>
          <option value="late">Late</option>
        </select>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Record ID</th>
              <th>Pasien</th>
              <th>Tanggal</th>
              <th>Jam</th>
              <th>Status</th>
              <th>Catatan</th>
              <th>Direkam</th>
            </tr>
          </thead>
          <tbody id="recordTbody">
            <tr><td colspan="7" class="text-center">Memuat...</td></tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="card mt-2" style="margin-top:16px">
      <div class="card-header"><h3>Ringkasan</h3></div>
      <div class="stats-grid" id="therapyStats"></div>
    </div>
  `;
  if (window.lucide) lucide.createIcons();

  try {
    [records, patients] = await Promise.all([
      TherapyRecords.list(),
      Patients.list()
    ]);
  } catch (e) {
    console.error(e);
    toast("Gagal memuat data terapi", "danger");
  }

  // Populate filter
  const fp = document.getElementById("filterPatient");
  patients.forEach(p => {
    const o = document.createElement("option");
    o.value = p.patient_id;
    o.textContent = `${p.patient_id} — ${p.name}`;
    fp.appendChild(o);
  });

  renderStats();
  renderRows();

  fp.onchange = renderRows;
  document.getElementById("filterStatus").onchange = renderRows;
  document.getElementById("btnExport").onclick = exportCsv;
}

function renderStats() {
  const el = document.getElementById("therapyStats");
  if (!el) return;
  const taken  = records.filter(r => r.status === "taken").length;
  const missed = records.filter(r => r.status === "missed").length;
  const late   = records.filter(r => r.status === "late").length;
  const total  = records.length;
  const rate   = total ? Math.round((taken / total) * 100) : 0;

  el.innerHTML = [
    stat("Taken", taken),
    stat("Missed", missed),
    stat("Late", late),
    stat("Completion Rate", rate + "%")
  ].join("");
}
function stat(label, val) {
  return `<div class="stat-card">
    <div class="stat-body">
      <span class="stat-label">${label}</span>
      <span class="stat-value">${val}</span>
    </div>
  </div>`;
}

function renderRows() {
  const tbody = document.getElementById("recordTbody");
  if (!tbody) return;
  const fp = document.getElementById("filterPatient").value;
  const fs = document.getElementById("filterStatus").value;

  const filtered = records.filter(r => {
    if (fp && r.patient_id !== fp) return false;
    if (fs && r.status !== fs) return false;
    return true;
  });

  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted">Belum ada record</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(r => `
    <tr>
      <td class="font-mono text-xs">${escapeHtml(r.record_id || "—")}</td>
      <td class="font-mono text-xs">${escapeHtml(r.patient_id)}</td>
      <td>${escapeHtml(r.scheduled_date || "—")}</td>
      <td class="font-mono">${escapeHtml(r.scheduled_time || "—")}</td>
      <td>${statusBadge(r.status)}</td>
      <td class="text-xs">${escapeHtml(r.notes || "—")}</td>
      <td class="text-xs font-mono">${fmtDate(r.recorded_at)}</td>
    </tr>
  `).join("");
}

function exportCsv() {
  if (!records.length) { toast("Tidak ada data", "warning"); return; }
  const h = ["record_id","patient_id","schedule_id","scheduled_date","scheduled_time","status","notes","recorded_at"];
  const rows = records.map(r => [
    r.record_id, r.patient_id, r.schedule_id, r.scheduled_date,
    r.scheduled_time, r.status, r.notes, fmtDate(r.recorded_at)
  ]);
  const csv = [h, ...rows].map(row => row.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `therapy_records_${new Date().toISOString().slice(0,10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function unmount() { records = []; patients = []; }
