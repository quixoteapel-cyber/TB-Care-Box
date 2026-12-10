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

function showLoading(v) {
  const el = $("appLoading");
  if (el) el.classList.toggle("hidden", !v);
}
function showShell(v) {
  const el = $("appShell");
  if (el) el.classList.toggle("hidden", !v);
}
function showUnauth(v) {
  const el = $("unauthorized");
  if (el) el.classList.toggle("hidden", !v);
}

// ==================== BOOTSTRAP ====================
console.log("[main] booting...");

watchAuth((user, err) => {
  console.log("[main] watchAuth callback:", user ? user.email : null, "err:", err);

  showLoading(false);

  if (!user) {
    console.log("[main] no user -> login");
    window.location.href = "login.html";
    return;
  }

  if (err === "no_doc" || err === "inactive" || err === "firestore_error" || !user.role || !user.is_active) {
    console.warn("[main] user invalid:", err);
    showShell(false);
    showUnauth(true);

    const unauthBtn = $("unauthLogout");
    if (unauthBtn) unauthBtn.onclick = () => logout();

    const msgEl = $("unauthMessage");
    if (msgEl) {
      if (err === "no_doc")              msgEl.textContent = "Akun login valid, tetapi belum terdaftar di Firestore (users). Hubungi administrator.";
      else if (err === "inactive")       msgEl.textContent = "Akun Anda tidak aktif. Hubungi administrator.";
      else if (err === "firestore_error") msgEl.textContent = "Gagal memverifikasi akun. Cek koneksi / Firestore rules.";
      else if (!user.role)               msgEl.textContent = "Akun Anda belum memiliki role. Hubungi administrator.";
      else                               msgEl.textContent = "Akun Anda tidak memiliki akses.";
    }
    return;
  }

  console.log("[main] user valid -> render dashboard");
  showUnauth(false);

  try {
    if ($("userName"))   $("userName").textContent   = user.name || user.email;
    if ($("userRole"))   $("userRole").textContent   = user.role === "admin" ? "Administrator" : "Healthcare Staff";
    if ($("userAvatar")) $("userAvatar").textContent = (user.name || user.email || "?").charAt(0).toUpperCase();

    initShell(user);
    initMQTTConnection();
    initNotificationUI();
    startRouter();

    if (window.lucide) lucide.createIcons();
  } catch (e) {
    console.error("[main] init error:", e);
    showLoading(false);
    showShell(true);   // tetap tampilkan shell walau ada error
    const content = $("pageContent");
    if (content) {
      content.innerHTML = `<div class="empty-state" style="padding:40px">
        <h2>Error</h2>
        <p>${e.message}</p>
        <p style="font-size:12px;color:#94a3b8;margin-top:8px">Cek Console browser untuk detail</p>
      </div>`;
    }
    toast("Gagal memuat dashboard: " + e.message, "danger", 6000);
  }
});

// ==================== SHELL ====================
function initShell(user) {
  console.log("[main] initShell start");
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
  if (!nav) {
    console.error("[main] sidebarNav not found!");
    return;
  }
  nav.innerHTML = navItems.map(item => `
    <a href="#${item.path}" class="sidebar-item">
      <i data-lucide="${item.icon}"></i>
      <span>${item.label}</span>
    </a>
  `).join("");

  const sidebar    = $("sidebar");
  const backdrop   = $("sidebarBackdrop");
  const menuToggle = $("menuToggle");

  console.log("[main] elements:", {
    sidebar:    !!sidebar,
    backdrop:   !!backdrop,
    menuToggle: !!menuToggle
  });

  function openMobileSidebar() {
    if (!sidebar) return;
    sidebar.classList.add("mobile-open");
    if (backdrop) backdrop.classList.add("active");
    document.body.style.overflow = "hidden";
  }
  function closeMobileSidebar() {
    if (!sidebar) return;
    sidebar.classList.remove("mobile-open");
    if (backdrop) backdrop.classList.remove("active");
    document.body.style.overflow = "";
  }

  // Desktop collapse
  const sidebarToggle = $("sidebarToggle");
  if (sidebarToggle) {
    sidebarToggle.onclick = () => sidebar.classList.toggle("collapsed");
  }

  // Mobile toggle
  if (menuToggle) {
    menuToggle.onclick = (e) => {
      e.stopPropagation();
      if (!sidebar) return;
      const isOpen = sidebar.classList.contains("mobile-open");
      isOpen ? closeMobileSidebar() : openMobileSidebar();
    };
  } else {
    console.warn("[main] menuToggle not found — cek id di HTML");
  }

  // Backdrop click
  if (backdrop) backdrop.onclick = closeMobileSidebar;

  // Sidebar link click (mobile) -> tutup
  document.querySelectorAll(".sidebar-item").forEach(item => {
    item.addEventListener("click", () => {
      if (window.innerWidth <= 768) closeMobileSidebar();
    });
  });

  // ESC
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeMobileSidebar();
      $("userDropdown")?.classList.add("hidden");
      $("notifPanel")?.classList.add("hidden");
    }
  });

  // Resize
  window.addEventListener("resize", () => {
    if (window.innerWidth > 768) closeMobileSidebar();
  });

  // User dropdown
  if ($("userBtn")) {
    $("userBtn").onclick = (e) => {
      e.stopPropagation();
      $("userDropdown")?.classList.toggle("hidden");
    };
  }

  // Close dropdowns on outside click
  document.addEventListener("click", () => {
    $("userDropdown")?.classList.add("hidden");
    $("notifPanel")?.classList.add("hidden");
  });

  // Logout
  if ($("logoutBtn")) $("logoutBtn").onclick = () => logout();

  // Notification panel
  if ($("notifBtn")) {
    $("notifBtn").onclick = (e) => {
      e.stopPropagation();
      $("notifPanel")?.classList.toggle("hidden");
      if (!$("notifPanel")?.classList.contains("hidden")) markAllRead();
    };
  }

  if (window.lucide) lucide.createIcons();
  console.log("[main] initShell done");
}

// ==================== MQTT ====================
function initMQTTConnection() {
  console.log("[main] initMQTTConnection");
  try {
    connectMQTT();

    onMqtt("connect", () => {
      setConnStatus(true);
      toast("Terhubung ke MQTT broker", "success", 2000);
    });

    onMqtt("disconnect", () => setConnStatus(false));
  } catch (e) {
    console.error("[main] MQTT init error:", e);
  }
}

function setConnStatus(ok) {
  const t = $("connText");
  if (t) t.textContent = ok ? "MQTT terhubung" : "MQTT offline";
  const dot = $("connPill")?.querySelector(".dot");
  if (dot) dot.className = "dot " + (ok ? "connected" : "disconnected");
}

// ==================== NOTIFICATIONS ====================
function initNotificationUI() {
  console.log("[main] initNotificationUI");
  try {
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
  } catch (e) {
    console.error("[main] notif init error:", e);
  }
}
