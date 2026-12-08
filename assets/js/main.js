/**
 * main.js — Entry point. Bootstrap auth, MQTT, router, UI.
 */
import { watchAuth, logout, getCurrentUser } from "./auth.js";
import { connectMQTT, on as onMqtt } from "./mqtt.js";
import { startRouter } from "./router.js";
import { toast } from "./ui.js";
import {
  initNotifications,
  subscribe as subscribeNotifications,
  markAllRead,
  clearAll as clearNotifications
} from "./components/notifications.js";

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
  $("userName").textContent   = user.name || user.email;
  $("userRole").textContent   = user.role === "admin" ? "Administrator" : "Healthcare Staff";
  $("userAvatar").textContent = (user.name || user.email || "?").charAt(0).toUpperCase();

  initShell(user);
  initMQTTConnection();
  initNotificationUI();
  startRouter();

  if (window.lucide) lucide.createIcons();
});

// ==================== SHELL ====================
function initShell(user) {
  showShell(true);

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
  $("sidebarToggle").onclick = () => $("sidebar").classList.toggle("collapsed");
  $("menuToggle").onclick    = () => $("sidebar").classList.toggle("mobile-open");

  // User dropdown
  $("userBtn").onclick = (e) => {
    e.stopPropagation();
    $("userDropdown").classList.toggle("hidden");
  };

  // Close dropdowns when clicking outside
  document.addEventListener("click", () => {
    $("userDropdown").classList.add("hidden");
    $("notifPanel").classList.add("hidden");
  });

  // Logout
  $("logoutBtn").onclick = () => logout();

  // Notification panel toggle
  $("notifBtn").onclick = (e) => {
    e.stopPropagation();
    $("notifPanel").classList.toggle("hidden");
    // Tandai semua sudah dibaca saat panel dibuka
    if (!$("notifPanel").classList.contains("hidden")) {
      markAllRead();
    }
  };

  if (window.lucide) lucide.createIcons();
}

// ==================== MQTT ====================
function initMQTTConnection() {
  connectMQTT();

  onMqtt("connect", () => {
    setConnStatus(true);
    toast("Terhubung ke MQTT broker", "success", 2000);
  });

  onMqtt("disconnect", () => setConnStatus(false));
}

function setConnStatus(ok) {
  $("connText").textContent = ok ? "MQTT terhubung" : "MQTT offline";
  const dot = $("connPill")?.querySelector(".dot");
  if (dot) dot.className = "dot " + (ok ? "connected" : "disconnected");
}

// ==================== NOTIFICATIONS ====================
function initNotificationUI() {
  // Aktifkan listener MQTT -> notifications queue
  initNotifications();

  // Render via single source of truth
  subscribeNotifications((items) => {
    const list  = $("notifList");
    const badge = $("notifCount");
    if (!list || !badge) return;

    if (!items.length) {
      list.innerHTML = `<div class="empty-sm">Tidak ada notifikasi</div>`;
      badge.classList.add("hidden");
      return;
    }

    list.innerHTML = items.map(n => `
      <div class="notif-item notif-${n.type} ${n.read ? "is-read" : ""}">
        <div class="notif-title">${n.title}</div>
        <div class="notif-msg">${n.message}</div>
        <div class="notif-time">${n.ts.toLocaleTimeString("id-ID")}</div>
      </div>
    `).join("");

    const unread = items.filter(i => !i.read).length;
    badge.textContent = unread;
    badge.classList.toggle("hidden", unread === 0);
  });

  // Clear button
  const clearBtn = $("clearNotifBtn");
  if (clearBtn) clearBtn.onclick = () => clearNotifications();
}
