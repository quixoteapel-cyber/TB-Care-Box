/**
 * pages/schedules.js — Manajemen jadwal minum obat
 */
import { Schedules, Patients } from "../firestore.js";
import { getCurrentUser, isAdmin } from "../auth.js";
import { toast, modal, fmtDate, escapeHtml } from "../ui.js";
import { publish, TOPICS } from "../mqtt.js";

let schedules = [];
let patients = [];
let unsub = null;

export async function render(container) {
  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Jadwal Terapi</h1>
        <p class="text-muted">Kelola jadwal minum obat pasien</p>
      </div>
      <button class="btn btn-primary" id="btnAddSchedule">
        <i data-lucide="plus"></i> Tambah Jadwal
      </button>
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
    console.error(e);
  }

  // Load schedules
  try {
    schedules = await Schedules.list();
  } catch (e) {
    console.error(e);
    toast("Gagal memuat jadwal", "danger");
  }
  renderRows();

  // Filters
  document.getElementById("filterPatient").onchange = renderRows;
  document.getElementById("filterActive").onchange  = renderRows;

  // Add
  document.getElementById("btnAddSchedule").onclick = () => openScheduleForm();

  // Edit
  document.getElementById("schedTbody").addEventListener("click", e => {
    const btn = e.target.closest(".btn-edit");
    if (!btn) return;
    const s = schedules.find(x => x.id === btn.dataset.id);
    if (s) openScheduleForm(s);
  });
}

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
        // Trigger sync ke ESP (opsional)
        syncToDevice();
        return true;
      } catch (e) {
        console.error(e);
        toast("Gagal menyimpan: " + e.message, "danger");
        return false;
      }
    }
  });

  if (result) {
    schedules = await Schedules.list();
    renderRows();
  }
}

async function syncToDevice() {
  try {
    // Ambil ulang semua data untuk sync ke ESP
    const [pats, schs] = await Promise.all([Patients.list(), Schedules.list()]);
    const payload = {
      patients: pats.filter(p => p.is_active).map(p => ({
        uid: p.rfid_uid,
        name: p.name,
        patientId: p.patient_id,
        active: p.is_active
      })),
      schedules: schs.filter(s => s.is_active).map(s => ({
        patientId: s.patient_id,
        startUnix: nextOccurrenceUnix(s.medication_time),
        endUnix:   nextOccurrenceUnix(s.medication_time) + 3600,
        medicine:  s.medication_name
      }))
    };
    publish(TOPICS.sync, payload);
    toast("Sinkronisasi ke perangkat dikirim", "info", 2000);
  } catch (e) {
    console.warn("[sync] gagal", e);
  }
}

function nextOccurrenceUnix(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  if (d.getTime() < Date.now()) d.setDate(d.getDate() + 1);
  return Math.floor(d.getTime() / 1000);
}

export function unmount() {
  if (unsub) { unsub(); unsub = null; }
}
