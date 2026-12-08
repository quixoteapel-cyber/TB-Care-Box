/**
 * main.js — Entry point. Bootstrap auth, MQTT, router, UI.
 */
import { watchAuth, logout, getCurrentUser } from "./auth.js";
import { connectMQTT } from "./mqtt.js";
import { startRouter } from "./router.js";
import { toast } from "./ui.js";
import { initNotifications, subscribe, markAllRead, clearAll } from "./components/notifications.js";

const $ = (id) => document.getElementById(id);

function showLoading(v) { $("appLoading").classList.toggle("hidden", !v); }
function showShell(v)   { $("appShell").classList.toggle("hidden", !v); }
function showUnauth(v)  { $("unauthorized").classList.toggle("hidden", !v); }

// ==================== BOOTSTRAP ====================
watchAuth((user, err) => {
  showLoading(false);

  if (!user) {
    window.location.href = "login.html";
    return;
  }

  if (err === "no_doc" || !user.role || !user.is_active) {
    showUnauth(true);
    return;
  }

  // User valid -> render shell
  $("userName").textContent  = user.name || user.email;
  $("userRole").textContent  = user.role === "admin" ? "Administrator" : "Healthcare Staff";
  $("userAvatar").textContent = (user.name || user.email || "?").charAt(0).toUpperCase();

  initShell(user);
  initMQTTConnection();
  startRouter();

  if (window.lucide) lucide.createIcons();
});

// ==================== SHELL ====================
function initShell(user) {
  showShell(true);

  // Sidebar nav — filter berdasarkan role
  const navItems = [
    { path: "/",            icon: "layout-dashboard", label: "Dashboard" },
    { path: "/patients",    icon: "users",            label: "Pasien" },
    { path: "/schedules",   icon: "calendar-clock",   label: "Jadwal Terapi" },
    { path: "/access-logs", icon: "scroll-text",      label: "Access Logs" },
    { path: "/therapy",     icon: "pill",             label: "Therapy Records" },
    { path: "/devices",     icon: "cpu",              label: "Perangkat" },
    { path: "/settings",    icon: "settings",         label: "Pengaturan" }
  ];
  const nav = $("sidebarNav");
  nav.innerHTML = navItems.map(item => `
    <a href="#${item.path}" class="sidebar-item">
      <i data-lucide="${item.icon}"></i>
      <span>${item.label}</span>
    </a>
  `).join("");

  // Sidebar collapse
  $("sidebarToggle").onclick = () => {
    $("sidebar").classList.toggle("collapsed");
  };
  $("menuToggle").onclick = () => {
    $("sidebar").classList.toggle("mobile-open");
  };

  // User dropdown
  $("userBtn").onclick = (e) => {
    e.stopPropagation();
    $("userDropdown").classList.toggle("hidden");
  };
  document.addEventListener("click", () => {
    $("userDropdown").classList.add("hidden");
    $("notifPanel").classList.add("hidden");
  });

  // Logout
  $("logoutBtn").onclick = () => logout();

  // Notification panel
  $("notifBtn").onclick = (e) => {
    e.stopPropagation();
    $("notifPanel").classList.toggle("hidden");
  };

  if (window.lucide) lucide.createIcons();
}

// ==================== MQTT ====================
function initMQTTConnection() {
  const { on, isConnected } = window.__mqtt_hooks__ || {};
  import("./mqtt.js").then(m => {
    m.connectMQTT();

    m.on("connect", () => {
      setConnStatus(true);
      toast("Terhubung ke MQTT broker", "success", 2000);
    });
    m.on("disconnect", () => setConnStatus(false));

    // Handle log messages realtime (untuk notification center)
    m.on("message", (topic, data) => {
      if (topic === "carebox/pasien/access" || topic === "carebox/pasien/denied") {
        addNotification({
          type: data.granted ? "success" : "danger",
          title: data.granted ? "Akses Diberikan" : "Akses Ditolak",
          message: `${data.name || data.uid} — ${data.reason || ""}`
        });
      } else if (topic === "carebox/pasien/status") {
        if (data.online === true) {
          // device online heartbeat
        }
      }
    });
  });
}

function setConnStatus(ok) {
  $("connText").textContent = ok ? "MQTT terhubung" : "MQTT offline";
  const dot = $("connPill").querySelector(".dot");
  dot.className = "dot " + (ok ? "connected" : "disconnected");
}

// ==================== NOTIFICATIONS ====================
const notifications = [];
function addNotification({ type, title, message }) {
  notifications.unshift({ type, title, message, ts: new Date() });
  if (notifications.length > 50) notifications.pop();
  renderNotifications();
}
function renderNotifications() {
  const list = $("notifList");
  const badge = $("notifCount");
  if (!list) return;
  if (!notifications.length) {
    list.innerHTML = `<div class="empty-sm">Tidak ada notifikasi</div>`;
    badge.classList.add("hidden");
    return;
  }
  list.innerHTML = notifications.map(n => `
    <div class="notif-item notif-${n.type}">
      <div class="notif-title">${n.title}</div>
      <div class="notif-msg">${n.message}</div>
      <div class="notif-time">${n.ts.toLocaleTimeString("id-ID")}</div>
    </div>
  `).join("");
  badge.textContent = notifications.length;
  badge.classList.remove("hidden");
}
$("clearNotifBtn") && ($("clearNotifBtn").onclick = () => {
  notifications.length = 0;
  renderNotifications();
});

// Init notification UI
document.addEventListener("DOMContentLoaded", () => {
  renderNotifications();
});
