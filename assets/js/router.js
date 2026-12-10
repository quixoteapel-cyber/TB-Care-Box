/**
 * router.js — Hash-based router + page loader
 * 
 * FIXES:
 * - Guard agar loadRoute tidak double-call saat hashchange + initial load
 * - Pastikan unmount dipanggil SEBELUM render berikutnya
 * - Skip load kalau route sama (kecuali forced)
 */

const routes = {
  "/":            { title: "Dashboard",        module: "dashboard" },
  "/patients":    { title: "Pasien",           module: "patients" },
  "/schedules":   { title: "Jadwal Terapi",    module: "schedules" },
  "/access-logs": { title: "Access Logs",      module: "access-logs" },
  "/therapy":     { title: "Therapy Records",  module: "therapy-records" },
  "/devices":     { title: "Perangkat",        module: "devices" },
  "/settings":    { title: "Pengaturan",       module: "settings" }
};

let currentModule = null;
let currentPath   = null;     // ⭐ track route aktif
let isLoading     = false;    // ⭐ guard anti double-call

export function getCurrentRoute() {
  const hash = window.location.hash.replace(/^#/, "") || "/";
  return routes[hash] ? hash : "/";
}

export function navigate(path) {
  window.location.hash = path;
}

export async function loadRoute(force = false) {
  // ⭐ Guard: kalau sedang loading, skip
  if (isLoading) {
    console.log("[router] skip load — sedang loading");
    return;
  }

  const path  = getCurrentRoute();
  const route = routes[path];

  // ⭐ Skip kalau route sama (kecuali force)
  if (!force && currentPath === path && currentModule) {
    console.log("[router] skip load — route sama:", path);
    return;
  }

  isLoading = true;
  console.log("[router] loading route:", path);

  try {
    // Update breadcrumb & title
    document.title = `${route.title} — TB Care Box`;
    const bc = document.getElementById("breadcrumb");
    if (bc) bc.innerHTML = `<span>${route.title}</span>`;

    // Update active nav
    document.querySelectorAll(".sidebar-nav a").forEach(a => {
      a.classList.toggle("active", a.getAttribute("href") === "#" + path);
    });

    // ⭐ Unmount previous SEBELUM load baru
    if (currentModule && typeof currentModule.unmount === "function") {
      console.log("[router] unmounting:", currentPath);
      try {
        await currentModule.unmount();
      } catch (e) {
        console.warn("[router] unmount error:", e);
      }
    }
    currentModule = null;

    // Show loading
    const container = document.getElementById("pageContent");
    if (!container) {
      console.error("[router] pageContent not found");
      return;
    }
    container.innerHTML = `<div class="page-loading"><div class="spinner"></div></div>`;

    // Load page module
    const mod = await import(`./pages/${route.module}.js`);
    currentModule = mod;
    currentPath   = path;

    if (typeof mod.render === "function") {
      await mod.render(container);
    }

    console.log("[router] route loaded:", path);
  } catch (err) {
    console.error("[router] load fail:", err);
    const container = document.getElementById("pageContent");
    if (container) {
      container.innerHTML = `<div class="empty-state">
        <h3>Gagal memuat halaman</h3>
        <p>${err.message}</p>
        <button class="btn btn-ghost" onclick="location.reload()">Reload</button>
      </div>`;
    }
  } finally {
    isLoading = false;
  }
}

// ⭐ Handler hashchange dengan guard
function onHashChange() {
  loadRoute(false);
}

export function startRouter(onReady) {
  console.log("[router] startRouter");

  // Pasang listener dulu
  window.addEventListener("hashchange", onHashChange);

  // Set hash default TANPA trigger double-load
  if (!window.location.hash) {
    // Pakai history.replaceState agar tidak trigger hashchange
    history.replaceState(null, "", "#/");
  }

  // Load route pertama kali
  loadRoute(true).then(() => {
    console.log("[router] initial load done");
    if (onReady) onReady();
  });
}
