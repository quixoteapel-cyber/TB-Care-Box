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

  // ============ TIDAK ADA USER -> LOGIN ============
  if (!user) {
    console.log("[main] no user -> redirect login");
    window.location.href = "login.html";
    return;
  }

  // ============ USER ADA TAPI INVALID -> UNAUTHORIZED (JANGAN REDIRECT) ============
  if (err === "no_doc" || err === "inactive" || err === "firestore_error" || !user.role || !user.is_active) {
    console.warn("[main] user invalid:", err, user);
    showShell(false);
    showUnauth(true);

    // Attach logout handler supaya bisa keluar dari state ini
    const unauthBtn = $("unauthLogout");
    if (unauthBtn) {
      unauthBtn.onclick = () => {
        logout();   // akan sign out + redirect login.html
      };
    }

    // Pesan custom di halaman unauthorized
    const msgEl = $("unauthMessage");
    if (msgEl) {
      if (err === "no_doc") {
        msgEl.textContent = "Akun login valid, tetapi belum terdaftar di Firestore (users). Hubungi administrator.";
      } else if (err === "inactive") {
        msgEl.textContent = "Akun Anda tidak aktif. Hubungi administrator.";
      } else if (err === "firestore_error") {
        msgEl.textContent = "Gagal memverifikasi akun. Cek koneksi internet atau hubungi administrator.";
      } else if (!user.role) {
        msgEl.textContent = "Akun Anda belum memiliki role. Hubungi administrator.";
      } else {
        msgEl.textContent = "Akun Anda tidak memiliki akses ke dashboard. Hubungi administrator.";
      }
    }
    return;
  }

  // ============ USER VALID -> RENDER DASHBOARD ============
  console.log("[main] user valid:", user.email, user.role);
  showUnauth(false);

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
  if (!nav) return;
  nav.innerHTML = navItems.map(item => `
    <a href="#${item.path}" class="sidebar-item">
      <i data-lucide="${item.icon}"></i>
      <span>${item.label}</span>
    </a>
  `).join("");

  // Sidebar collapse
  if ($("sidebarToggle")) $("sidebarToggle").onclick = () => $("sidebar").classList.toggle("collapsed");
  if ($("menuToggle"))    $("menuToggle").onclick    = () => $("sidebar").classList.toggle("mobile-open");

  // User dropdown
  if ($("userBtn")) {
    $("userBtn").onclick = (e) => {
      e.stopPropagation();
      $("userDropdown").classList.toggle("hidden");
    };
  }

  // Close dropdowns when clicking outside
  document.addEventListener("click", () => {
    $("userDropdown")?.classList.add("hidden");
    $("notifPanel")?.classList.add("hidden");
  });

  // Logout
  if ($("logoutBtn")) $("logoutBtn").onclick = () => logout();

  // Notification panel toggle
  if ($("notifBtn")) {
    $("notifBtn").onclick = (e) => {
      e.stopPropagation();
      $("notifPanel").classList.toggle("hidden");
      if (!$("notifPanel").classList.contains("hidden")) {
        markAllRead();
      }
    };
  }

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
  const t = $("connText");
  if (t) t.textContent = ok ? "MQTT terhubung" : "MQTT offline";
  const dot = $("connPill")?.querySelector(".dot");
  if (dot) dot.className = "dot " + (ok ? "connected" : "disconnected");
}

// ==================== NOTIFICATIONS ====================
function initNotificationUI() {
  initNotifications();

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

  const clearBtn = $("clearNotifBtn");
  if (clearBtn) clearBtn.onclick = () => clearNotifications();
}
