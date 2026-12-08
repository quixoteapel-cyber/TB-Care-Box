/**
 * pages/schedules.js — Manajemen jadwal minum obat + Sync ke ESP32
 */
import { Schedules, Patients } from "../firestore.js";
import { getCurrentUser, isAdmin } from "../auth.js";
import { toast, modal, fmtDate, escapeHtml } from "../ui.js";
import { publish, isConnected, TOPICS } from "../mqtt.js";

let schedules = [];
let patients  = [];

export async function render(container) {
  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Jadwal Terapi</h1>
        <p class="text-muted">Kelola jadwal minum obat pasien</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-ghost" id="btnSyncDevice">
          <i data-lucide="upload"></i> Sync ke Perangkat
        </button>
        <button class="btn btn-primary" id="btnAddSchedule">
          <i data-lucide="plus"></i> Tambah Jadwal
        </button>
      </div>
    </div>

    <div class="card">
      <div class="card-toolbar">
        <select id="filterPatient" class="input">
          <option value="">Semua Pasien</option>
        </select>
        <select id="filterActive" class="input">
          <option value="">Semua Status</option>
          <option value="true">Aktif</option>
          <option value="false">Nonaktif</option>
        </select>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Pasien</th>
              <th>Obat</th>
              <th>Dosis</th>
              <th>Jam</th>
              <th>Window</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody id="schedTbody">
            <tr><td colspan="7" class="text-center">Memuat...</td></tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="card" style="margin-top:16px">
      <div class="card-header">
        <h3>Preview Payload Sync</h3>
        <button class="btn-text" id="btnCopyPayload">Copy JSON</button>
      </div>
      <pre id="payloadPreview" class="font-mono text-xs" style="background:#F8FAFC;padding:12px;border-radius:8px;overflow:auto;max-height:200px"></pre>
    </div>
  `;
  if (window.lucide) lucide.createIcons();

  // Load patients for filter
  try {
    patients = await Patients.list();
    const filterPatient = document.getElementById("filterPatient");
    patients.forEach(p => {
      const opt = document.createElement("option");
      opt.value = p.patient_id;
      opt.textContent = `${p.patient_id} — ${p.name}`;
      filterPatient.appendChild(opt);
    });
  } catch (e) {
    console.error("[schedules] load patients error:", e);
  }

  // Load schedules
  try {
    schedules = await Schedules.list();
  } catch (e) {
    console.error("[schedules] load schedules error:", e);
    toast("Gagal memuat jadwal", "danger");
  }
  renderRows();
  updatePayloadPreview();

  // Filters
  document.getElementById("filterPatient").onchange = renderRows;
  document.getElementById("filterActive").onchange  = renderRows;

  // Add
  document.getElementById("btnAddSchedule").onclick = () => openScheduleForm();

  // Sync button
  document.getElementById("btnSyncDevice").onclick = async () => {
    const btn = document.getElementById("btnSyncDevice");
    btn.disabled = true;
    btn.innerHTML = `<i data-lucide="loader"></i> Syncing...`;
    if (window.lucide) lucide.createIcons();
    try {
      await syncToDevice();
      toast("Sync berhasil dikirim ke perangkat", "success", 3000);
    } catch (e) {
      console.error("[sync] error:", e);
      toast("Sync gagal: " + e.message, "danger", 5000);
    } finally {
      btn.disabled = false;
      btn.innerHTML = `<i data-lucide="upload"></i> Sync ke Perangkat`;
      if (window.lucide) lucide.createIcons();
    }
  };

  // Copy payload
  document.getElementById("btnCopyPayload").onclick = () => {
    const txt = document.getElementById("payloadPreview").textContent;
    navigator.clipboard.writeText(txt).then(() => toast("Payload dicopy", "success", 2000));
  };

  // Edit
  document.getElementById("schedTbody").addEventListener("click", e => {
    const btn = e.target.closest(".btn-edit");
    if (!btn) return;
    const s = schedules.find(x => x.id === btn.dataset.id);
    if (s) openScheduleForm(s);
  });
}

// ==================== RENDER ====================
function getPatientName(patient_id) {
  const p = patients.find(x => x.patient_id === patient_id);
  return p ? p.name : patient_id;
}

function renderRows() {
  const tbody = document.getElementById("schedTbody");
  if (!tbody) return;
  const fPatient = document.getElementById("filterPatient").value;
  const fActive  = document.getElementById("filterActive").value;

  const filtered = schedules.filter(s => {
    if (fPatient && s.patient_id !== fPatient) return false;
    if (fActive  && String(s.is_active) !== fActive) return false;
    return true;
  });

  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted">Belum ada jadwal</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(s => {
    const early = s.early_minutes ?? 15;
    const late  = s.late_minutes  ?? 60;
    const windowStr = `${shiftTime(s.medication_time, -early)} – ${shiftTime(s.medication_time, late)}`;
    return `
      <tr>
        <td>
          <div>${escapeHtml(getPatientName(s.patient_id))}</div>
          <small class="text-muted font-mono">${escapeHtml(s.patient_id)}</small>
        </td>
        <td>${escapeHtml(s.medication_name)}</td>
        <td>${escapeHtml(s.dosage || "—")}</td>
        <td class="font-mono">${escapeHtml(s.medication_time)}</td>
        <td class="font-mono text-xs">${windowStr}</td>
        <td>
          <span class="badge ${s.is_active ? "badge-success" : "badge-neutral"}">
            ${s.is_active ? "Aktif" : "Nonaktif"}
          </span>
        </td>
        <td>
          <button class="btn-icon btn-edit" data-id="${s.id}" title="Edit">
            <i data-lucide="pencil"></i>
          </button>
        </td>
      </tr>`;
  }).join("");
  if (window.lucide) lucide.createIcons();
}

function shiftTime(hhmm, minutes) {
  if (!hhmm) return "—";
  const [h, m] = hhmm.split(":").map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  d.setMinutes(d.getMinutes() + minutes);
  return `${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`;
}

// ==================== PAYLOAD BUILDER ====================
/**
 * Bangun payload sync dari data Firestore.
 * startUnix = waktu occurrence TERDEKAT (hari ini kalau belum lewat, else besok)
 */
function buildSyncPayload() {
  const nowSec = Math.floor(Date.now() / 1000);

  const payload = {
    patients: patients
      .filter(p => p.is_active && p.rfid_uid)
      .map(p => ({
        uid:       String(p.rfid_uid).toUpperCase().trim(),
        name:      p.name || "",
        patientId: p.patient_id,
        active:    true
      })),
    schedules: schedules
      .filter(s => s.is_active)
      .map(s => {
        // Hitung startUnix: hari ini jam medication_time, kalau sudah lewat -> besok
        const [h, m] = (s.medication_time || "08:00").split(":").map(Number);
        const d = new Date();
        d.setHours(h, m, 0, 0);
        // Kalau hari ini jam tersebut + late_minutes sudah lewat, maju ke besok
        const lateMin = s.late_minutes ?? 60;
        if (d.getTime() / 1000 + lateMin * 60 < nowSec) {
          d.setDate(d.getDate() + 1);
        }
        const startUnix = Math.floor(d.getTime() / 1000);
        return {
          patientId: s.patient_id,
          startUnix,
          endUnix:   startUnix + ((s.early_minutes ?? 15) + (s.late_minutes ?? 60)) * 60,
          medicine:  s.medication_name || "Obat"
        };
      })
  };

  return payload;
}

function updatePayloadPreview() {
  const el = document.getElementById("payloadPreview");
  if (!el) return;
  const payload = buildSyncPayload();
  el.textContent = JSON.stringify(payload, null, 2);
}

// ==================== SYNC ====================
async function syncToDevice() {
  if (!isConnected()) {
    throw new Error("MQTT belum terhubung. Cek koneksi di pojok kanan atas.");
  }

  const payload = buildSyncPayload();

  if (!payload.patients.length) {
    throw new Error("Tidak ada pasien aktif dengan RFID UID. Tambah pasien dulu.");
  }
  if (!payload.schedules.length) {
    throw new Error("Tidak ada jadwal aktif. Tambah jadwal dulu.");
  }

  console.log("[sync] payload:", payload);
  const ok = publish(TOPICS.sync, payload);
  console.log("[sync] published:", ok);

  if (!ok) throw new Error("Gagal publish MQTT");

  // Refresh preview
  updatePayloadPreview();
}

// ==================== FORM ====================
async function openScheduleForm(existing = null) {
  const isEdit = !!existing;
  if (!patients.length) {
    toast("Tambah pasien terlebih dahulu", "warning");
    return;
  }

  const patientOptions = patients.map(p =>
    `<option value="${p.patient_id}" ${existing?.patient_id === p.patient_id ? "selected" : ""}>
      ${p.patient_id} — ${escapeHtml(p.name)}
    </option>`
  ).join("");

  const body = `
    <div class="form-group">
      <label>Pasien</label>
      <select id="fPatient" class="input">${patientOptions}</select>
    </div>
    <div class="form-group">
      <label>Nama Obat</label>
      <input type="text" id="fMed" class="input" value="${escapeHtml(existing?.medication_name || "Obat TB")}" />
    </div>
    <div class="form-group">
      <label>Dosis</label>
      <input type="text" id="fDose" class="input" value="${escapeHtml(existing?.dosage || "Sesuai resep")}" />
    </div>
    <div class="form-group">
      <label>Jam Minum</label>
      <input type="time" id="fTime" class="input" value="${existing?.medication_time || "08:00"}" />
    </div>
    <div class="form-row" style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
      <div class="form-group">
        <label>Early (menit)</label>
        <input type="number" id="fEarly" class="input" value="${existing?.early_minutes ?? 15}" min="0" max="120" />
      </div>
      <div class="form-group">
        <label>Late (menit)</label>
        <input type="number" id="fLate" class="input" value="${existing?.late_minutes ?? 60}" min="0" max="180" />
      </div>
    </div>
    <div class="form-group">
      <label>Status</label>
      <select id="fActive" class="input">
        <option value="true"  ${existing?.is_active !== false ? "selected" : ""}>Aktif</option>
        <option value="false" ${existing?.is_active === false ? "selected" : ""}>Nonaktif</option>
      </select>
    </div>
  `;

  const result = await modal({
    title: isEdit ? "Edit Jadwal" : "Tambah Jadwal",
    body,
    onConfirm: async (overlay) => {
      const data = {
        patient_id:      overlay.querySelector("#fPatient").value,
        medication_name: overlay.querySelector("#fMed").value.trim(),
        dosage:          overlay.querySelector("#fDose").value.trim(),
        medication_time: overlay.querySelector("#fTime").value,
        early_minutes:   parseInt(overlay.querySelector("#fEarly").value, 10) || 0,
        late_minutes:    parseInt(overlay.querySelector("#fLate").value, 10) || 0,
        repeat_daily:    true,
        is_active:       overlay.querySelector("#fActive").value === "true",
        timezone:        "Asia/Jakarta"
      };
      if (!data.medication_name || !data.medication_time) {
        toast("Nama obat dan jam wajib diisi", "warning");
        return false;
      }
      try {
        if (isEdit) await Schedules.update(existing.id, data);
        else        await Schedules.create(data);
        toast("Jadwal tersimpan", "success");
        return true;
      } catch (e) {
        console.error("[schedules] save error:", e);
        toast("Gagal menyimpan: " + e.message, "danger");
        return false;
      }
    }
  });

  if (result) {
    // Reload schedules
    schedules = await Schedules.list();
    renderRows();
    updatePayloadPreview();
    // Auto-sync ke perangkat
    try {
      await syncToDevice();
      toast("Jadwal tersimpan & sync ke perangkat", "success", 3000);
    } catch (e) {
      console.warn("[sync] auto-sync gagal:", e.message);
      toast("Jadwal tersimpan. Klik 'Sync ke Perangkat' manual.", "warning", 4000);
    }
  }
}

export function unmount() {
  schedules = [];
  patients  = [];
}
