/**
 * pages/devices.js — Device monitoring via Firestore + MQTT
 */
import { Devices } from "../firestore.js";
import { on, publish, isConnected, TOPICS } from "../mqtt.js";
import { fmtDate, statusBadge, escapeHtml, toast } from "../ui.js";
import { getCurrentUser, isAdmin } from "../auth.js";

let devices = [];
let unsubDevices = null;

export async function render(container) {
  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Perangkat</h1>
        <p class="text-muted">Status Smart Medicine Box</p>
      </div>
    </div>

    <div id="deviceList" class="grid-2">
      <div class="card"><p class="text-muted">Memuat...</p></div>
    </div>
  `;
  if (window.lucide) lucide.createIcons();

  // Realtime dari Firestore
  unsubDevices = Devices.watch(list => {
    devices = list;
    renderDevices();
  });

  // Update realtime dari MQTT
  on("message", (topic, data) => {
    if (topic === TOPICS.status) {
      updateFromMqtt(data);
    }
  });
}

function renderDevices() {
  const wrap = document.getElementById("deviceList");
  if (!wrap) return;
  if (!devices.length) {
    wrap.innerHTML = `<div class="card"><div class="empty-state">
      <p>Belum ada perangkat terdaftar</p>
      <small class="text-muted">Device akan muncul setelah mengirim heartbeat ke Firestore (via Cloud Function)</small>
    </div></div>`;
    return;
  }
  wrap.innerHTML = devices.map(d => {
    const online = d.online === true;
    return `
      <div class="card device-card" data-device="${d.id}">
        <div class="card-header">
          <div>
            <h3>${escapeHtml(d.device_name || d.device_id)}</h3>
            <small class="text-muted font-mono">${escapeHtml(d.device_id)}</small>
          </div>
          ${statusBadge(online ? "online" : "offline")}
        </div>
        <div class="device-meta">
          <div class="device-row">
            <span class="text-muted">Firmware</span>
            <span class="font-mono">${escapeHtml(d.firmware_version || "—")}</span>
          </div>
          <div class="device-row">
            <span class="text-muted">WiFi RSSI</span>
            <span class="font-mono">${d.wifi_rssi ?? "—"} dBm</span>
          </div>
          <div class="device-row">
            <span class="text-muted">Servo</span>
            <span>${escapeHtml(d.servo_state || "—")}</span>
          </div>
          <div class="device-row">
            <span class="text-muted">Config Sync</span>
            <span>${escapeHtml(d.config_sync || "—")}</span>
          </div>
          <div class="device-row">
            <span class="text-muted">Last Seen</span>
            <span class="text-xs">${fmtDate(d.last_seen)}</span>
          </div>
        </div>
        <div class="device-actions">
          <button class="btn btn-ghost btn-request" data-id="${d.id}">
            <i data-lucide="refresh-cw"></i> Request Status
          </button>
          <button class="btn btn-ghost btn-sync" data-id="${d.id}">
            <i data-lucide="upload"></i> Sync Config
          </button>
        </div>
      </div>
    `;
  }).join("");
  if (window.lucide) lucide.createIcons();

  // Event handlers
  wrap.querySelectorAll(".btn-request").forEach(b => {
    b.onclick = () => {
      publish(TOPICS.request, {});
      toast("Permintaan status dikirim", "info", 2000);
    };
  });
  wrap.querySelectorAll(".btn-sync").forEach(b => {
    b.onclick = () => {
      publish(TOPICS.request, { action: "sync_config" });
      toast("Permintaan sync dikirim", "info", 2000);
    };
  });
}

function updateFromMqtt(data) {
  // Update device online state di UI tanpa menunggu Firestore
  const card = document.querySelector(`[data-device="${data.device}"]`);
  if (!card) return;
  const badge = card.querySelector(".badge");
  if (badge && data.online) {
    badge.className = "badge badge-success";
    badge.textContent = "Online";
  }
}

export function unmount() {
  if (unsubDevices) { unsubDevices(); unsubDevices = null; }
}
