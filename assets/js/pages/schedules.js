/**
 * pages/schedules.js — Manajemen jadwal + Mode Bepergian
 *
 * Fitur:
 * - CRUD jadwal normal (jam minum obat)
 * - Mode Bepergian (pasien bawa obat cadangan)
 * - Auto-hitung dosis dari jadwal normal × durasi
 * - Sync ke ESP32 via MQTT
 */
import { Schedules, Patients } from "../firestore.js";
import { getCurrentUser, isAdmin } from "../auth.js";
import { toast, modal, fmtDate, escapeHtml } from "../ui.js";
import { publish, isConnected, TOPICS } from "../mqtt.js";
import {
  Timestamp, doc, updateDoc, collection, getDocs, query, where
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { db } from "../firebase.js";

let schedules = [];
let patients  = [];

// ==================== RENDER ====================
export async function render(container) {
  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Jadwal Minum Obat</h1>
        <p class="text-muted">Kelola jadwal minum obat & mode bepergian</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-ghost" id="btnSyncDevice">
          <i data-lucide="upload"></i> Sync ke Perangkat
        </button>
        <button class="btn btn-warning" id="btnTravelMode">
          <i data-lucide="plane"></i> Mode Bepergian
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
        <select id="filterType" class="input">
          <option value="">Semua Tipe</option>
          <option value="normal">Normal</option>
          <option value="travel">Bepergian</option>
        </select>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Pasien</th>
              <th>Tipe</th>
              <th>Obat</th>
              <th>Jam</th>
              <th>Window</th>
              <th>Periode</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody id="schedTbody">
            <tr><td colspan="8" class="text-center text-muted">Memuat...</td></tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="card" style="margin-top:16px">
      <div class="card-header">
        <h3>Preview Payload Sync</h3>
        <button class="btn-text" id="btnCopyPayload">Copy JSON</button>
      </div>
      <pre id="payloadPreview" class="font-mono text-xs" style="background:#F8FAFC;padding:12px;border-radius:8px;overflow:auto;max-height:240px">Memuat...</pre>
    </div>
  `;
  if (window.lucide) lucide.createIcons();

  // Load patients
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
  document.getElementById("filterType").onchange    = renderRows;

  // Add
  document.getElementById("btnAddSchedule").onclick = () => openScheduleForm();

  // Travel Mode
  document.getElementById("btnTravelMode").onclick = () => openTravelModeForm();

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
      console.error("[schedules] sync error:", e);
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

// ==================== RENDER ROWS ====================
function getPatientName(patient_id) {
  const p = patients.find(x => x.patient_id === patient_id);
  return p ? p.name : patient_id;
}

function renderRows() {
  const tbody = document.getElementById("schedTbody");
  if (!tbody) return;
  const fPatient = document.getElementById("filterPatient").value;
  const fActive  = document.getElementById("filterActive").value;
  const fType    = document.getElementById("filterType").value;

  const filtered = schedules.filter(s => {
    if (fPatient && s.patient_id !== fPatient) return false;
    if (fActive  && String(s.is_active) !== fActive) return false;
    if (fType    && (s.type || "normal") !== fType) return false;
    return true;
  });

  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="8" class="text-center text-muted">Belum ada jadwal</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(s => {
    const isTravel = s.type === "travel";
    const typeBadge = isTravel
      ? `<span class="badge badge-warning"><i data-lucide="plane" style="width:11px;height:11px;vertical-align:middle"></i> Bepergian</span>`
      : `<span class="badge badge-neutral">Normal</span>`;

    let periode = "—";
    if (isTravel && s.travel_start && s.travel_end) {
      const start = s.travel_start.toDate ? s.travel_start.toDate() : new Date(s.travel_start);
      const end   = s.travel_end.toDate   ? s.travel_end.toDate()   : new Date(s.travel_end);
      periode = `${start.toLocaleDateString("id-ID", { day: "2-digit", month: "short" })} – ${end.toLocaleDateString("id-ID", { day: "2-digit", month: "short" })}`;
    }

    let windowStr = "—";
    if (s.medication_time) {
      const early = s.early_minutes ?? 2;
      const late  = s.late_minutes  ?? 5;
      windowStr = `${shiftTime(s.medication_time, -early)} – ${shiftTime(s.medication_time, late)}`;
    }

    return `
      <tr>
        <td>
          <div>${escapeHtml(getPatientName(s.patient_id))}</div>
          <small class="text-muted font-mono">${escapeHtml(s.patient_id)}</small>
        </td>
        <td>${typeBadge}</td>
        <td>${escapeHtml(s.medication_name || "—")}</td>
        <td class="font-mono">${escapeHtml(s.medication_time || "—")}</td>
        <td class="font-mono text-xs">${windowStr}</td>
        <td class="text-xs">${periode}</td>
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
async function buildSyncPayload() {
  const nowSec = Math.floor(Date.now() / 1000);

  return {
    patients: patients
      .filter(p => p.is_active && p.rfid_uid && p.rfid_uid.trim())
      .map(p => ({
        uid:       String(p.rfid_uid).toUpperCase().trim(),
        name:      p.name || "",
        patientId: p.patient_id,
        active:    true
      })),
    schedules: schedules
      .filter(s => s.is_active)
      .map(s => {
        // Normal schedule
        const base = {
          schedule_id: s.id,
          patientId:   s.patient_id,
          medicine:    s.medication_name || "Obat"
        };

        if (s.type === "travel") {
          // Travel mode: use travel_start & travel_end
          const startUnix = s.travel_start
            ? Math.floor((s.travel_start.toDate ? s.travel_start.toDate() : new Date(s.travel_start)).getTime() / 1000)
            : 0;
          const endUnix = s.travel_end
            ? Math.floor((s.travel_end.toDate ? s.travel_end.toDate() : new Date(s.travel_end)).getTime() / 1000)
            : 0;
          return {
            ...base,
            type:       "travel",
            startUnix,
            endUnix,
            max_doses:  s.max_doses  || 0,
            used_doses: s.used_doses || 0
          };
        } else {
          // Normal schedule: calculate next occurrence
          const [h, m] = (s.medication_time || "08:00").split(":").map(Number);
          const d = new Date();
          d.setHours(h, m, 0, 0);
          const lateMin = s.late_minutes ?? 5;
          if (d.getTime() / 1000 + lateMin * 60 < nowSec) {
            d.setDate(d.getDate() + 1);
          }
          const startUnix = Math.floor(d.getTime() / 1000);
          return {
            ...base,
            type:      "normal",
            startUnix,
            endUnix:   startUnix + ((s.early_minutes ?? 2) + (s.late_minutes ?? 5)) * 60
          };
        }
      })
  };
}

async function updatePayloadPreview() {
  const el = document.getElementById("payloadPreview");
  if (!el) return;
  try {
    const payload = await buildSyncPayload();
    el.textContent = JSON.stringify(payload, null, 2);
  } catch (e) {
    el.textContent = "Error: " + e.message;
  }
}

// ==================== SYNC ====================
async function syncToDevice() {
  if (!isConnected()) throw new Error("MQTT belum terhubung. Cek pojok kanan atas.");

  const payload = await buildSyncPayload();
  console.log("[schedules] sync payload:", payload);

  if (!payload.patients.length) throw new Error("Tidak ada pasien aktif dengan RFID UID.");
  if (!payload.schedules.length) throw new Error("Tidak ada jadwal aktif. Tambah jadwal dulu.");

  const ok = publish(TOPICS.sync, payload);
  if (!ok) throw new Error("Gagal publish MQTT");

  await updatePayloadPreview();
}

// ==================== FORM JADWAL NORMAL ====================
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
        <input type="number" id="fEarly" class="input" value="${existing?.early_minutes ?? 2}" min="0" max="120" />
      </div>
      <div class="form-group">
        <label>Late (menit)</label>
        <input type="number" id="fLate" class="input" value="${existing?.late_minutes ?? 5}" min="0" max="180" />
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
        timezone:        "Asia/Jakarta",
        type:            "normal"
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
    schedules = await Schedules.list();
    renderRows();
    updatePayloadPreview();
    try {
      await syncToDevice();
      toast("Jadwal tersimpan & sync ke perangkat", "success", 3000);
    } catch (e) {
      console.warn("[sync] auto-sync gagal:", e.message);
    }
  }
}

// ==================== FORM MODE BEPERGIAN ====================
async function openTravelModeForm() {
  if (!patients.length) {
    toast("Tambah pasien terlebih dahulu", "warning");
    return;
  }

  const patientOptions = patients.map(p =>
    `<option value="${p.patient_id}">${p.patient_id} — ${escapeHtml(p.name)}</option>`
  ).join("");

  const body = `
    <div class="form-group">
      <label>Pasien</label>
      <select id="fPatient" class="input">${patientOptions}</select>
    </div>
    <div class="form-group">
      <label>Nama Obat</label>
      <input type="text" id="fMed" class="input" value="Obat TB" />
    </div>
    <div class="form-group">
      <label>Tanggal Mulai</label>
      <input type="date" id="fStartDate" class="input" />
    </div>
    <div class="form-group">
      <label>Jam Mulai</label>
      <input type="time" id="fStartTime" class="input" value="06:00" />
    </div>
    <div class="form-group">
      <label>Tanggal Selesai</label>
      <input type="date" id="fEndDate" class="input" />
    </div>
    <div class="form-group">
      <label>Jam Selesai</label>
      <input type="time" id="fEndTime" class="input" value="20:00" />
    </div>
    <div class="form-group">
      <label>Dosis Harian <span class="text-muted">(dari jadwal normal)</span></label>
      <input type="number" id="fDailyDoses" class="input" value="3" min="1" max="5" />
      <small class="text-muted text-xs">Jumlah dosis normal per hari. Max dosis = dosis harian × durasi hari.</small>
    </div>
    <div class="form-group">
      <label>Maksimal Dosis <span class="text-muted">(otomatis)</span></label>
      <input type="number" id="fMaxDoses" class="input" readonly style="background:#F1F5F9" />
    </div>
    <p class="text-muted text-xs">* Selama periode ini, pasien bisa tap kartu di luar jadwal normal & alarm tetap nyala.</p>
  `;

  const result = await modal({
    title: "Tambah Mode Bepergian",
    body,
    onConfirm: async (overlay) => {
      const patientId = overlay.querySelector("#fPatient").value;
      const medName   = overlay.querySelector("#fMed").value.trim();
      const startDate = overlay.querySelector("#fStartDate").value;
      const startTime = overlay.querySelector("#fStartTime").value;
      const endDate   = overlay.querySelector("#fEndDate").value;
      const endTime   = overlay.querySelector("#fEndTime").value;
      const dailyDoses= parseInt(overlay.querySelector("#fDailyDoses").value, 10) || 3;

      if (!patientId || !medName || !startDate || !endDate) {
        toast("Semua field wajib diisi", "warning");
        return false;
      }

      const start = new Date(`${startDate}T${startTime}:00`);
      const end   = new Date(`${endDate}T${endTime}:00`);

      if (end <= start) {
        toast("Tanggal selesai harus setelah tanggal mulai", "warning");
        return false;
      }

      const days = Math.ceil((end - start) / (1000 * 60 * 60 * 24));
      const maxDoses = days * dailyDoses;

      const data = {
        patient_id:      patientId,
        medication_name: medName,
        type:            "travel",
        travel_start:    Timestamp.fromDate(start),
        travel_end:      Timestamp.fromDate(end),
        max_doses:       maxDoses,
        used_doses:      0,
        daily_doses:     dailyDoses,
        is_active:       true,
        timezone:        "Asia/Jakarta",
        created_at:      Timestamp.now(),
        updated_at:      Timestamp.now()
      };

      try {
        const ref = await Schedules.create(data);
        toast(`Mode Bepergian aktif: ${maxDoses} dosis untuk ${days} hari`, "success", 4000);
        return true;
      } catch (e) {
        console.error("[schedules] travel save error:", e);
        toast("Gagal: " + e.message, "danger");
        return false;
      }
    }
  });

  // Auto-hitung max dosis saat input berubah
  setTimeout(() => {
    const startDate = document.getElementById("fStartDate");
    const startTime = document.getElementById("fStartTime");
    const endDate   = document.getElementById("fEndDate");
    const endTime   = document.getElementById("fEndTime");
    const dailyDoses= document.getElementById("fDailyDoses");
    const maxDoses  = document.getElementById("fMaxDoses");

    function updateMax() {
      if (!startDate?.value || !endDate?.value || !startTime?.value || !endTime?.value) return;
      const s = new Date(`${startDate.value}T${startTime.value}:00`);
      const e = new Date(`${endDate.value}T${endTime.value}:00`);
      if (e <= s) { maxDoses.value = 0; return; }
      const days = Math.ceil((e - s) / (1000 * 60 * 60 * 24));
      maxDoses.value = days * (parseInt(dailyDoses.value, 10) || 1);
    }

    [startDate, startTime, endDate, endTime, dailyDoses].forEach(el => {
      if (el) el.addEventListener("change", updateMax);
    });
    updateMax();
  }, 100);

  if (result) {
    schedules = await Schedules.list();
    renderRows();
    updatePayloadPreview();
    try {
      await syncToDevice();
      toast("Mode Bepergian & sync ke perangkat", "success", 3000);
    } catch (e) {
      console.warn("[sync] auto-sync gagal:", e.message);
    }
  }
}

export function unmount() {
  schedules = [];
  patients  = [];
}
