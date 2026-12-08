/**
 * pages/dashboard.js — Overview + statistik + device status
 */
import {
  collection, getDocs, query, where, orderBy, limit
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { db } from "../firebase.js";
import { fmtDate, statusBadge, escapeHtml } from "../ui.js";
import { on, isConnected, TOPICS } from "../mqtt.js";

let chartDaily, chartAccess;

export async function render(container) {
  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Dashboard</h1>
        <p class="text-muted">Ringkasan monitoring TB Care Box</p>
      </div>
    </div>

    <div class="stats-grid" id="statsGrid">
      ${statCard("users", "Total Pasien", "—", "totalPatients")}
      ${statCard("user-check", "Pasien Aktif", "—", "activePatients")}
      ${statCard("calendar-clock", "Jadwal Aktif", "—", "activeSchedules")}
      ${statCard("check-circle", "Akses Sukses Hari Ini", "—", "todayAccess")}
      ${statCard("alert-triangle", "Missed Therapy", "—", "missed")}
      ${statCard("cpu", "Perangkat Online", "—", "onlineDevices")}
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-header"><h3>Akses Harian (7 hari)</h3></div>
        <div class="chart-wrap"><canvas id="chartDaily"></canvas></div>
      </div>
      <div class="card">
        <div class="card-header"><h3>Granted vs Denied</h3></div>
        <div class="chart-wrap"><canvas id="chartAccess"></canvas></div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <h3>Status Perangkat</h3>
        <span id="mqttPill" class="badge badge-neutral">MQTT: —</span>
      </div>
      <div id="deviceStatusWrap"><p class="text-muted">Memuat...</p></div>
    </div>
  `;
  if (window.lucide) lucide.createIcons();

  // ============ Load stats (dengan fallback jika koleksi kosong) ============
  try {
    const [pSnap, sSnap] = await Promise.all([
      getDocs(collection(db, "patients")),
      getDocs(collection(db, "schedules"))
    ]);
    const patients = pSnap.docs.map(d => d.data());
    const schedules = sSnap.docs.map(d => d.data());
    setStat("totalPatients", patients.length);
    setStat("activePatients", patients.filter(p => p.is_active).length);
    setStat("activeSchedules", schedules.filter(s => s.is_active).length);
  } catch (e) {
    console.warn("[dashboard] firestore read fail", e);
  }

  // Default — DB kosong -> tampil 0
  ["totalPatients","activePatients","activeSchedules","todayAccess","missed","onlineDevices"]
    .forEach(k => {
      const el = document.querySelector(`[data-stat="${k}"]`);
      if (el && el.textContent === "—") el.textContent = "0";
    });

  initCharts();
  initMqttStatus();
}

function statCard(icon, label, value, key) {
  return `
    <div class="stat-card">
      <div class="stat-icon"><i data-lucide="${icon}"></i></div>
      <div class="stat-body">
        <span class="stat-label">${label}</span>
        <span class="stat-value" data-stat="${key}">${value}</span>
      </div>
    </div>`;
}

function setStat(key, value) {
  const el = document.querySelector(`[data-stat="${key}"]`);
  if (el) el.textContent = value;
}

function initCharts() {
  const dailyCtx = document.getElementById("chartDaily");
  if (dailyCtx) {
    chartDaily = new Chart(dailyCtx, {
      type: "line",
      data: {
        labels: ["Sen","Sel","Rab","Kam","Jum","Sab","Min"],
        datasets: [{
          label: "Akses",
          data: [0,0,0,0,0,0,0],
          borderColor: "#0D9488",
          backgroundColor: "rgba(13,148,136,.1)",
          tension: .35, fill: true, borderWidth: 2, pointRadius: 0
        }]
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
    });
  }

  const accessCtx = document.getElementById("chartAccess");
  if (accessCtx) {
    chartAccess = new Chart(accessCtx, {
      type: "doughnut",
      data: {
        labels: ["Granted", "Denied"],
        datasets: [{
          data: [0, 0],
          backgroundColor: ["#10B981", "#EF4444"],
          borderWidth: 0
        }]
      },
      options: { responsive: true, maintainAspectRatio: false, cutout: "65%" }
    });
  }
}

function initMqttStatus() {
  const pill = document.getElementById("mqttPill");
  const wrap = document.getElementById("deviceStatusWrap");

  const updateConn = () => {
    if (!pill) return;
    const ok = isConnected();
    pill.textContent = ok ? "MQTT: Terhubung" : "MQTT: Offline";
    pill.className   = "badge " + (ok ? "badge-success" : "badge-danger");
  };
  updateConn();

  on("connect", updateConn);
  on("disconnect", updateConn);

  on("message", (topic, data) => {
    if (topic !== TOPICS.status) return;
    if (!wrap) return;
    wrap.innerHTML = `
      <div class="device-row">
        <div>
          <strong>${escapeHtml(data.device || "—")}</strong>
          <div class="text-muted text-sm">IP ${escapeHtml(data.ip || "—")} · RSSI ${data.rssi ?? "—"} dBm</div>
        </div>
        <div class="text-right">
          ${statusBadge(data.online ? "online" : "offline")}
          <div class="text-muted text-xs">Pasien: ${data.patients ?? 0} · Jadwal: ${data.schedules ?? 0}</div>
        </div>
      </div>`;
  });
}

export function unmount() {
  if (chartDaily) { chartDaily.destroy(); chartDaily = null; }
  if (chartAccess) { chartAccess.destroy(); chartAccess = null; }
}
