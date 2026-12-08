/**
 * pages/settings.js — Profil, status koneksi, user management
 */
import { Users } from "../firestore.js";
import { getCurrentUser, isAdmin } from "../auth.js";
import { isConnected } from "../mqtt.js";
import { fmtDate, statusBadge, escapeHtml, toast, modal } from "../ui.js";

let users = [];

export async function render(container) {
  const me = getCurrentUser();
  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Pengaturan</h1>
        <p class="text-muted">Profil dan status sistem</p>
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-header"><h3>Profil</h3></div>
        <div class="device-meta">
          <div class="device-row"><span class="text-muted">Nama</span><span>${escapeHtml(me.name)}</span></div>
          <div class="device-row"><span class="text-muted">Email</span><span>${escapeHtml(me.email)}</span></div>
          <div class="device-row"><span class="text-muted">Role</span><span class="badge badge-neutral">${escapeHtml(me.role)}</span></div>
        </div>
      </div>

      <div class="card">
        <div class="card-header"><h3>Status Layanan</h3></div>
        <div class="device-meta">
          <div class="device-row">
            <span class="text-muted">Firebase Auth</span>
            ${statusBadge("online")}
          </div>
          <div class="device-row">
            <span class="text-muted">Firestore</span>
            ${statusBadge("online")}
          </div>
          <div class="device-row">
            <span class="text-muted">MQTT Broker</span>
            <span class="badge ${isConnected() ? "badge-success" : "badge-danger"}" id="mqttState">
              ${isConnected() ? "Connected" : "Disconnected"}
            </span>
          </div>
        </div>
      </div>
    </div>

    ${isAdmin() ? `
      <div class="card" style="margin-top:16px">
        <div class="card-header"><h3>Manajemen User</h3></div>
        <p class="text-muted text-sm" style="margin-bottom:16px">
          Pembuatan akun staff harus lewat Firebase Console atau Cloud Function
          (createUserWithEmailAndPassword pada sesi Admin tidak disarankan).
        </p>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr>
              <th>Nama</th><th>Email</th><th>Role</th><th>Status</th><th>Dibuat</th>
            </tr></thead>
            <tbody id="userTbody"><tr><td colspan="5" class="text-center">Memuat...</td></tr></tbody>
          </table>
        </div>
      </div>` : ""}
  `;
  if (window.lucide) lucide.createIcons();

  if (isAdmin()) {
    try {
      users = await Users.list();
      renderUsers();
    } catch (e) {
      console.error(e);
    }
  }
}

function renderUsers() {
  const tb = document.getElementById("userTbody");
  if (!tb) return;
  if (!users.length) {
    tb.innerHTML = `<tr><td colspan="5" class="text-center text-muted">Belum ada user</td></tr>`;
    return;
  }
  tb.innerHTML = users.map(u => `
    <tr>
      <td>${escapeHtml(u.name)}</td>
      <td class="font-mono text-xs">${escapeHtml(u.email)}</td>
      <td><span class="badge badge-neutral">${escapeHtml(u.role)}</span></td>
      <td>${statusBadge(u.is_active ? "online" : "offline").replace("Online","Aktif").replace("Offline","Nonaktif")}</td>
      <td class="text-xs">${fmtDate(u.created_at)}</td>
    </tr>
  `).join("");
}

export function unmount() { users = []; }
