/**
 * pages/patients.js — CRUD pasien + Sync ke ESP32
 *
 * Fitur:
 * - List pasien dengan filter & search
 * - Add / Edit / Delete (admin only)
 * - Validasi Patient ID unik & RFID UID unik
 * - Tombol "Sync ke Perangkat" (kirim pasien + jadwal via MQTT)
 * - Auto-sync setelah simpan
 * - Kirim schedule_id untuk therapy_records
 */
import {
  collection, query, orderBy, getDocs,
  addDoc, updateDoc, deleteDoc, doc, serverTimestamp, where
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { db } from "../firebase.js";
import { getCurrentUser, isAdmin } from "../auth.js";
import { toast, modal, fmtDate, escapeHtml } from "../ui.js";
import { publish, isConnected, TOPICS } from "../mqtt.js";
import { Schedules } from "../firestore.js";

let allPatients = [];

// ==================== RENDER ====================
export async function render(container) {
  const user = getCurrentUser();
  console.log("[patients] render, role:", user?.role, "isAdmin:", isAdmin());

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Manajemen Pasien</h1>
        <p class="text-muted">Kelola data pasien dan kartu RFID</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-ghost" id="btnSyncDevice">
          <i data-lucide="upload"></i> Sync ke Perangkat
        </button>
        ${isAdmin() ? `
          <button class="btn btn-primary" id="btnAddPatient">
            <i data-lucide="plus"></i> Tambah Pasien
          </button>
        ` : `<span class="badge badge-neutral">Read-only</span>`}
      </div>
    </div>

    <div class="card">
      <div class="card-toolbar">
        <input type="search" id="searchPatient" class="input" placeholder="Cari nama atau patient ID..." />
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
              <th>Patient ID</th>
              <th>Nama</th>
              <th>RFID UID</th>
              <th>Status</th>
              <th>Dibuat</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody id="patientTbody">
            <tr><td colspan="6" class="text-center text-muted">Memuat data...</td></tr>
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

  // Load data
  await loadPatients();
  await updatePayloadPreview();

  // Filters
  const search = document.getElementById("searchPatient");
  const filter = document.getElementById("filterActive");
  if (search) search.oninput  = renderRows;
  if (filter) filter.onchange = renderRows;

  // Add button
  const btnAdd = document.getElementById("btnAddPatient");
  if (btnAdd) btnAdd.onclick = () => openPatientForm(null);

  // Sync button
  const btnSync = document.getElementById("btnSyncDevice");
  if (btnSync) {
    btnSync.onclick = async () => {
      btnSync.disabled = true;
      btnSync.innerHTML = `<i data-lucide="loader"></i> Syncing...`;
      if (window.lucide) lucide.createIcons();
      try {
        await syncToDevice();
        toast("Sync berhasil dikirim ke perangkat", "success", 3000);
      } catch (e) {
        console.error("[patients] sync error:", e);
        toast("Sync gagal: " + e.message, "danger", 5000);
      } finally {
        btnSync.disabled = false;
        btnSync.innerHTML = `<i data-lucide="upload"></i> Sync ke Perangkat`;
        if (window.lucide) lucide.createIcons();
      }
    };
  }

  // Copy payload
  const btnCopy = document.getElementById("btnCopyPayload");
  if (btnCopy) {
    btnCopy.onclick = () => {
      const txt = document.getElementById("payloadPreview").textContent;
      navigator.clipboard.writeText(txt)
        .then(() => toast("Payload dicopy", "success", 2000))
        .catch(() => toast("Gagal copy", "danger"));
    };
  }

  // Edit / delete via event delegation
  const tbody = document.getElementById("patientTbody");
  if (tbody) {
    tbody.addEventListener("click", (e) => {
      const editBtn = e.target.closest(".btn-edit");
      const delBtn  = e.target.closest(".btn-delete");
      if (editBtn) {
        const p = allPatients.find(x => x.id === editBtn.dataset.id);
        if (p) openPatientForm(p);
      }
      if (delBtn) {
        const p = allPatients.find(x => x.id === delBtn.dataset.id);
        if (p) confirmDelete(p);
      }
    });
  }
}

// ==================== LOAD ====================
async function loadPatients() {
  try {
    const snap = await getDocs(query(collection(db, "patients"), orderBy("patient_id")));
    allPatients = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    console.log("[patients] loaded", allPatients.length, "patients");
  } catch (e) {
    console.error("[patients] load error:", e);
    toast("Gagal memuat pasien: " + e.message, "danger");
    allPatients = [];
  }
  renderRows();
}

// ==================== RENDER ROWS ====================
function renderRows() {
  const tbody = document.getElementById("patientTbody");
  if (!tbody) return;

  const q = (document.getElementById("searchPatient")?.value || "").toLowerCase();
  const f = document.getElementById("filterActive")?.value || "";

  const filtered = allPatients.filter(p => {
    if (f && String(p.is_active) !== f) return false;
    if (q) {
      const hay = `${p.name || ""} ${p.patient_id || ""} ${p.rfid_uid || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center text-muted">Belum ada pasien</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(p => `
    <tr>
      <td class="font-mono">${escapeHtml(p.patient_id || "—")}</td>
      <td>${escapeHtml(p.name || "—")}</td>
      <td class="font-mono">${escapeHtml(p.rfid_uid || "—")}</td>
      <td>
        <span class="badge ${p.is_active ? "badge-success" : "badge-neutral"}">
          ${p.is_active ? "Aktif" : "Nonaktif"}
        </span>
      </td>
      <td class="text-xs">${fmtDate(p.created_at)}</td>
      <td>
        ${isAdmin() ? `
          <button class="btn-icon btn-edit" data-id="${p.id}" title="Edit">
            <i data-lucide="pencil"></i>
          </button>
          <button class="btn-icon btn-delete" data-id="${p.id}" title="Hapus">
            <i data-lucide="trash-2"></i>
          </button>
        ` : "—"}
      </td>
    </tr>
  `).join("");
  if (window.lucide) lucide.createIcons();
}

// ==================== PAYLOAD BUILDER ====================
async function buildSyncPayload() {
  const nowSec = Math.floor(Date.now() / 1000);

  let schedules = [];
  try {
    schedules = await Schedules.list();
  } catch (e) {
    console.warn("[patients] load schedules error:", e);
  }

  return {
    patients: allPatients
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
        const [h, m] = (s.medication_time || "08:00").split(":").map(Number);
        const d = new Date();
        d.setHours(h, m, 0, 0);
        const lateMin = s.late_minutes ?? 5;
        if (d.getTime() / 1000 + lateMin * 60 < nowSec) {
          d.setDate(d.getDate() + 1);
        }
        const startUnix = Math.floor(d.getTime() / 1000);
        return {
          schedule_id: s.id,                                       // ⭐ WAJIB
          patientId:   s.patient_id,
          startUnix,
          endUnix:     startUnix + ((s.early_minutes ?? 2) + (s.late_minutes ?? 5)) * 60,
          medicine:    s.medication_name || "Obat"
        };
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
  if (!isConnected()) {
    throw new Error("MQTT belum terhubung. Cek pojok kanan atas.");
  }

  const payload = await buildSyncPayload();
  console.log("[patients] sync payload:", payload);

  if (!payload.patients.length) {
    throw new Error("Tidak ada pasien aktif dengan RFID UID.");
  }
  if (!payload.schedules.length) {
    throw new Error("Tidak ada jadwal aktif. Tambah jadwal dulu.");
  }

  const ok = publish(TOPICS.sync, payload);
  console.log("[patients] published:", ok);
  if (!ok) throw new Error("Gagal publish MQTT");

  await updatePayloadPreview();
}

// ==================== FORM ADD/EDIT ====================
async function openPatientForm(existing = null) {
  const isEdit = !!existing;
  console.log("[patients] open form, isEdit:", isEdit);

  const body = `
    <div class="form-group">
      <label>Patient ID *</label>
      <input type="text" id="fPid" class="input"
             value="${escapeHtml(existing?.patient_id || "")}"
             ${isEdit ? "readonly" : ""}
             placeholder="Contoh: PAT-001" />
    </div>
    <div class="form-group">
      <label>Nama Lengkap *</label>
      <input type="text" id="fName" class="input"
             value="${escapeHtml(existing?.name || "")}"
             placeholder="Nama pasien" />
    </div>
    <div class="form-group">
      <label>RFID UID</label>
      <input type="text" id="fUid" class="input font-mono"
             value="${escapeHtml(existing?.rfid_uid || "")}"
             placeholder="Contoh: 895CDEE6" />
      <small class="text-muted text-xs">Huruf besar otomatis. Kosongkan jika belum ada kartu.</small>
    </div>
    <div class="form-group">
      <label>Status</label>
      <select id="fActive" class="input">
        <option value="true" ${existing?.is_active !== false ? "selected" : ""}>Aktif</option>
        <option value="false" ${existing?.is_active === false ? "selected" : ""}>Nonaktif</option>
      </select>
    </div>
    <p class="text-muted text-xs">* Wajib diisi</p>
  `;

  const result = await modal({
    title: isEdit ? "Edit Pasien" : "Tambah Pasien",
    body,
    onConfirm: async (overlay) => {
      const pidEl    = overlay.querySelector("#fPid");
      const nameEl   = overlay.querySelector("#fName");
      const uidEl    = overlay.querySelector("#fUid");
      const activeEl = overlay.querySelector("#fActive");

      if (!pidEl || !nameEl || !uidEl || !activeEl) {
        toast("Form tidak lengkap", "danger");
        return false;
      }

      const pid    = pidEl.value.trim().toUpperCase();
      const name   = nameEl.value.trim();
      const uid    = uidEl.value.trim().toUpperCase();
      const active = activeEl.value === "true";

      console.log("[patients] form values:", { pid, name, uid, active });

      if (!pid)  { toast("Patient ID wajib diisi", "warning"); return false; }
      if (!name) { toast("Nama wajib diisi", "warning"); return false; }

      // Cek duplikat Patient ID
      if (!isEdit) {
        const dupPid = allPatients.find(p => p.patient_id === pid);
        if (dupPid) {
          toast(`Patient ID "${pid}" sudah digunakan ${dupPid.name}`, "danger");
          return false;
        }
      }

      // Cek duplikat RFID UID
      if (uid) {
        try {
          const dupSnap = await getDocs(query(collection(db, "patients"), where("rfid_uid", "==", uid)));
          const conflict = dupSnap.docs.find(d => d.id !== existing?.id);
          if (conflict) {
            toast(`RFID UID "${uid}" sudah dipakai pasien lain`, "danger");
            return false;
          }
        } catch (e) {
          console.warn("[patients] dup check error:", e);
        }
      }

      const payload = {
        patient_id: pid,
        name,
        rfid_uid: uid || null,
        is_active: active,
        updated_at: serverTimestamp()
      };

      try {
        if (isEdit) {
          await updateDoc(doc(db, "patients", existing.id), payload);
          toast(`Pasien "${name}" diupdate`, "success");
        } else {
          payload.created_at = serverTimestamp();
          const ref = await addDoc(collection(db, "patients"), payload);
          console.log("[patients] created id:", ref.id);
          toast(`Pasien "${name}" ditambahkan`, "success");
        }

        await loadPatients();
        await updatePayloadPreview();
        return true;
      } catch (e) {
        console.error("[patients] save error:", e);
        if (e.code === "permission-denied" || (e.message || "").includes("permissions")) {
          toast("Akses ditolak. Cek Firestore Rules.", "danger", 6000);
        } else {
          toast("Gagal menyimpan: " + e.message, "danger", 6000);
        }
        return false;
      }
    }
  });

  if (result) {
    // Auto-sync setelah simpan
    try {
      if (isConnected()) {
        await syncToDevice();
        toast("Sync ke perangkat dikirim", "info", 2000);
      } else {
        toast("Tersimpan. MQTT offline — klik Sync manual nanti.", "warning", 4000);
      }
    } catch (e) {
      console.warn("[patients] auto-sync gagal:", e.message);
      toast("Tersimpan. Sync manual via tombol 'Sync ke Perangkat'.", "warning", 4000);
    }
  }
}

// ==================== DELETE ====================
async function confirmDelete(p) {
  const result = await modal({
    title: "Hapus Pasien?",
    body: `<p>Yakin hapus pasien <strong>${escapeHtml(p.name)}</strong> (${escapeHtml(p.patient_id)})?<br><br><span class="text-muted text-sm">Tindakan ini tidak dapat dibatalkan.</span></p>`,
    confirmText: "Hapus",
    danger: true,
    onConfirm: async () => {
      try {
        await deleteDoc(doc(db, "patients", p.id));
        toast(`Pasien "${p.name}" dihapus`, "success");
        await loadPatients();
        await updatePayloadPreview();
        return true;
      } catch (e) {
        console.error("[patients] delete error:", e);
        toast("Gagal hapus: " + e.message, "danger");
        return false;
      }
    }
  });
}

export function unmount() {
  allPatients = [];
}
