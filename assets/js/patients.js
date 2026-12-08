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
  renderRows(all
