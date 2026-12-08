/**
 * pages/patients.js — CRUD pasien + RFID registration
 */
import {
  collection, query, orderBy, getDocs,
  addDoc, updateDoc, doc, serverTimestamp, where
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { db } from "../firebase.js";
import { getCurrentUser, isAdmin } from "../auth.js";
import { toast, modal, fmtDate, statusBadge, escapeHtml } from "../ui.js";

let unsub = null;

export async function render(container) {
  const user = getCurrentUser();

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Manajemen Pasien</h1>
        <p class="text-muted">Kelola data pasien dan kartu RFID</p>
      </div>
      ${isAdmin() ? `
        <button class="btn btn-primary" id="btnAddPatient">
          <i data-lucide="plus"></i> Tambah Pasien
        </button>` : ""}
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
            <tr><td colspan="6" class="text-center">Memuat...</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  `;
  if (window.lucide) lucide.createIcons();

  // Load data
  let all = [];
  try {
    const snap = await getDocs(query(collection(db, "patients"), orderBy("patient_id")));
    all = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (e) {
    console.error(e);
    toast("Gagal memuat pasien", "danger");
  }

  const tbody = document.getElementById("patientTbody");
  function renderRows(filtered) {
    if (!filtered.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="text-center text-muted">Belum ada pasien</td></tr>`;
      return;
    }
    tbody.innerHTML = filtered.map(p => `
      <tr>
        <td class="font-mono">${escapeHtml(p.patient_id)}</td>
        <td>${escapeHtml(p.name)}</td>
        <td class="font-mono">${escapeHtml(p.rfid_uid || "—")}</td>
        <td>${statusBadge(p.is_active ? "online" : "offline").replace("Online","Aktif").replace("Offline","Nonaktif")}</td>
        <td>${fmtDate(p.created_at)}</td>
        <td>
          ${isAdmin() ? `
            <button class="btn-icon btn-edit" data-id="${p.id}" title="Edit">
              <i data-lucide="pencil"></i>
            </button>` : ""}
        </td>
      </tr>
    `).join("");
    if (window.lucide) lucide.createIcons();
  }
  renderRows(all);

  // Filters
  const search = document.getElementById("searchPatient");
  const filter = document.getElementById("filterActive");
  function applyFilter() {
    const q = search.value.toLowerCase();
    const f = filter.value;
    renderRows(all.filter(p => {
      const matchQ = !q || (p.name||"").toLowerCase().includes(q) || (p.patient_id||"").toLowerCase().includes(q);
      const matchF = !f || String(p.is_active) === f;
      return matchQ && matchF;
    }));
  }
  search.oninput  = applyFilter;
  filter.onchange = applyFilter;

  // Add patient (Admin only)
  const btnAdd = document.getElementById("btnAddPatient");
  if (btnAdd) btnAdd.onclick = () => openPatientForm();

  // Edit handlers
  tbody.addEventListener("click", e => {
    const btn = e.target.closest(".btn-edit");
    if (!btn) return;
    const p = all.find(x => x.id === btn.dataset.id);
    if (p) openPatientForm(p);
  });
}

async function openPatientForm(existing = null) {
  const isEdit = !!existing;
  const body = `
    <div class="form-group">
      <label>Patient ID</label>
      <input type="text" id="fPid" class="input" value="${existing?.patient_id || ""}" ${isEdit ? "readonly" : ""}/>
    </div>
    <div class="form-group">
      <label>Nama Lengkap</label>
      <input type="text" id="fName" class="input" value="${existing?.name || ""}" />
    </div>
    <div class="form-group">
      <label>RFID UID</label>
      <input type="text" id="fUid" class="input font-mono" value="${existing?.rfid_uid || ""}" placeholder="Tempel UID kartu" />
    </div>
    <div class="form-group">
      <label>Status</label>
      <select id="fActive" class="input">
        <option value="true" ${existing?.is_active !== false ? "selected" : ""}>Aktif</option>
        <option value="false" ${existing?.is_active === false ? "selected" : ""}>Nonaktif</option>
      </select>
    </div>
  `;
  const result = await modal({
    title: isEdit ? "Edit Pasien" : "Tambah Pasien",
    body,
    onConfirm: async (overlay) => {
      const pid  = overlay.querySelector("#fPid").value.trim().toUpperCase();
      const name = overlay.querySelector("#fName").value.trim();
      const uid  = overlay.querySelector("#fUid").value.trim().toUpperCase();
      const active = overlay.querySelector("#fActive").value === "true";

      if (!pid || !name) { toast("Patient ID dan nama wajib diisi", "warning"); return false; }
      if (uid) {
        const dup = await getDocs(query(collection(db, "patients"), where("rfid_uid", "==", uid)));
        const conflict = dup.docs.find(d => d.id !== existing?.id);
        if (conflict) { toast("RFID UID sudah dipakai pasien lain", "danger"); return false; }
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
        } else {
          payload.created_at = serverTimestamp();
          await addDoc(collection(db, "patients"), payload);
        }
        toast("Pasien tersimpan", "success");
        return true;
      } catch (e) {
        console.error(e);
        toast("Gagal menyimpan: " + e.message, "danger");
        return false;
      }
    }
  });
  if (result) {
    // refresh halaman
    const { loadRoute } = await import("../router.js");
    loadRoute();
  }
}

export function unmount() {
  if (unsub) { unsub(); unsub = null; }
}
