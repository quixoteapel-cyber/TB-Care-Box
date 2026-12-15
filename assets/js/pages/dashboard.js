/**
 * pages/dashboard.js — Overview + statistik + chart real + Mode Bepergian
 */
import {
  collection, getDocs, query, where, orderBy, limit
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { db } from "../firebase.js";
import { fmtDate, statusBadge, escapeHtml } from "../ui.js";
import { on, isConnected, TOPICS } from "../mqtt.js";

let chartDaily  = null;
let chartAccess = null;
let mqttListener = null;

export async function render(container) {
  destroyCharts();

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Dasbor Utama</h1>
        <p class="text-muted">Ringkasan pemantauan sistem TB Care Box</p>
      </div>
    </div>

    <div class="stats-grid" id="statsGrid">
      ${statCard("users", "Total Pasien", "—", "totalPatients")}
      ${statCard("user-check", "Pasien Aktif", "—", "activePatients")}
      ${statCard("calendar-clock", "Jadwal Aktif", "—", "activeSchedules")}
      ${statCard("check-circle", "Akses Sukses Hari Ini", "—", "todayAccess")}
      ${statCard("alert-triangle", "Terapi Terlewat", "—", "missed")}
      ${statCard("cpu", "Perangkat Online", "—", "onlineDevices")}
      ${statCard("plane", "Pasien Bepergian", "—", "travelingPatients")}
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-header">
          <h3>Akses Harian (7 Hari Terakhir)</h3>
          <span class="text-muted text-xs" id="chartDailyInfo">—</span>
        </div>
        <div class="chart-wrap"><canvas id="chartDaily"></canvas></div>
      </div>
      <div class="card">
        <div class="card-header">
          <h3>Akses Diterima vs Ditolak</h3>
          <span class="text-muted text-xs" id="chartAccessInfo">—</span>
        </div>
        <div class="chart-wrap"><canvas id="chartAccess"></canvas></div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <h3>Status Perangkat</h3>
        <span id="mqttPill" class="badge badge-neutral">Status MQTT: —</span>
      </div>
      <div id="deviceStatusWrap"><p class="text-muted">Memuat data perangkat...</p></div>
    </div>
  `;
  if (window.lucide) lucide.createIcons();

  // ============ LOAD DATA ============
  const nowMs = Date.now();
  let patients = [];
  let schedules = [];
  let accessLogs = [];
  let therapyRecords = [];

  try {
    const [pSnap, sSnap, aSnap, tSnap] = await Promise.all([
      getDocs(collection(db, "patients")),
      getDocs(collection(db, "schedules")),
      getDocs(query(collection(db, "access_logs"), orderBy("timestamp", "desc"), limit(200))),
      getDocs(query(collection(db, "therapy_records"), orderBy("recorded_at", "desc"), limit(200)))
    ]);

    patients = pSnap.docs.map(d => ({ id: d.id, ...d.data() }));
    schedules = sSnap.docs.map(d => ({ id: d.id, ...d.data() }));
    accessLogs = aSnap.docs.map(d => ({ id: d.id, ...d.data() }));
    therapyRecords = tSnap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (e) {
    console.warn("[dashboard] firestore read fail", e);
  }

  // ============ HITUNG STATISTIK ============
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const activePatients = patients.filter(p => p.is_active);
  const activeSchedules = schedules.filter(s => s.is_active);
  const todayAccess = accessLogs.filter(l => {
    const t = l.timestamp?.toDate ? l.timestamp.toDate() : new Date(l.timestamp);
    return l.status === "granted" && t >= todayStart;
  });
  const missedTherapy = therapyRecords.filter(t => t.status === "missed");
  const travelingPatients = patients.filter(p => isTraveling(p));

  setStat("totalPatients", patients.length);
  setStat("activePatients", activePatients.length);
  setStat("activeSchedules", activeSchedules.length);
  setStat("todayAccess", todayAccess.length);
  setStat("missed", missedTherapy.length);
  setStat("travelingPatients", travelingPatients.length);

  // ============ CHART: AKSES HARIAN (7 HARI) ============
  const days = [];
  const dayLabels = [];
  const dayCounts = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    d.setHours(0, 0, 0, 0);
    const label = d.toLocaleDateString("id-ID", { day: "2-digit", month: "short" });
    const count = accessLogs.filter(l => {
      const t = l.timestamp?.toDate ? l.timestamp.toDate() : new Date(l.timestamp);
      const next = new Date(d);
      next.setDate(next.getDate() + 1);
      return t >= d && t < next && l.status === "granted";
    }).length;
    dayLabels.push(label);
    dayCounts.push(count);
  }

  // ============ CHART: GRANTED VS DENIED ============
  const granted = accessLogs.filter(l => l.status === "granted").length;
  const denied  = accessLogs.filter(l => l.status === "denied").length;

  initCharts(dayLabels, dayCounts, granted, denied);
  initMqttStatus();

  // ============ UPDATE INFO TEXT ============
  const dailyInfo = document.getElementById("chartDailyInfo");
  if (dailyInfo) dailyInfo.textContent = `${dayCounts.reduce((a,b) => a+b, 0)} akses total`;
  const accessInfo = document.getElementById("chartAccessInfo");
  if (accessInfo) accessInfo.textContent = `${granted} diterima, ${denied} ditolak`;
}

// ============ HELPER: CEK MODE BEPERGIAN ============
function isTraveling(patient) {
  if (!patient.trip_start || !patient.trip_end) return false;
  const now = Date.now();
  const start = patient.trip_start.toDate ? patient.trip_start.toDate().getTime() : new Date(patient.trip_start).getTime();
  const end   = patient.trip_end.toDate   ? patient.trip_end.toDate().getTime()   : new Date(patient.trip_end).getTime();
  return now >= start && now <= end;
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

function destroyCharts() {
  if (chartDaily)  { try { chartDaily.destroy();  } catch (e) {} chartDaily  = null; }
  if (chartAccess) { try { chartAccess.destroy(); } catch (e) {} chartAccess = null; }
}

function initCharts(dayLabels, dayCounts, granted, denied) {
  const dailyCanvas  = document.getElementById("chartDaily");
  const accessCanvas = document.getElementById("chartAccess");
  if (!dailyCanvas || !accessCanvas) return;

  const existingDaily  = Chart.getChart(dailyCanvas);
  const existingAccess = Chart.getChart(accessCanvas);
  if (existingDaily)  existingDaily.destroy();
  if (existingAccess) existingAccess.destroy();

  chartDaily = new Chart(dailyCanvas, {
    type: "line",
    data: {
      labels: dayLabels,
      datasets: [{
        label: "Akses",
        data: dayCounts,
        borderColor: "#0D9488",
        backgroundColor: "rgba(13,148,136,.1)",
        tension: .35, fill: true, borderWidth: 2, pointRadius: 3
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: { beginAtZero: true, ticks: { precision: 0 } }
      }
    }
  });

  chartAccess = new Chart(accessCanvas, {
    type: "doughnut",
    data: {
      labels: ["Diterima", "Ditolak"],
      datasets: [{
        data: [granted, denied],
        backgroundColor: ["#10B981", "#EF4444"],
        borderWidth: 0
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      cutout: "65%",
      plugins: { legend: { position: "bottom" } }
    }
  });
}

function initMqttStatus() {
  const pill = document.getElementById("mqttPill");
  const wrap = document.getElementById("deviceStatusWrap");

  const updateConn = () => {
    if (!pill) return;
    const ok = isConnected();
    pill.textContent = ok ? "Status MQTT: Terhubung" : "Status MQTT: Terputus";
    pill.className   = "badge " + (ok ? "badge-success" : "badge-danger");
  };
  updateConn();

  if (mqttListener) return;
  mqttListener = true;

  on("connect", updateConn);
  on("disconnect", updateConn);

  on("message", (topic, data) => {
    if (topic !== TOPICS.status) return;
    if (!wrap) return;
    wrap.innerHTML = `
      <div class="device-row">
        <div>
          <strong>${escapeHtml(data.device || "—")}</strong>
          <div class="text-muted text-sm">IP ${escapeHtml(data.ip || "—")} · Sinyal ${data.rssi ?? "—"} dBm</div>
        </div>
        <div class="text-right">
          ${statusBadge(data.online ? "online" : "offline")}
          <div class="text-muted text-xs">Pasien: ${data.patients ?? 0} · Jadwal: ${data.schedules ?? 0}</div>
        </div>
      </div>`;
  });
}

export function unmount() {
  destroyCharts();
}
