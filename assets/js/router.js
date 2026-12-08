/**
 * router.js — Hash-based router + page loader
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

export function getCurrentRoute() {
  const hash = window.location.hash.replace(/^#/, "") || "/";
  return routes[hash] ? hash : "/";
}

export function navigate(path) {
  window.location.hash = path;
}

export async function loadRoute() {
  const path  = getCurrentRoute();
  const route = routes[path];

  // Update breadcrumb & title
  document.title = `${route.title} — TB Care Box`;
  const bc = document.getElementById("breadcrumb");
  if (bc) bc.innerHTML = `<span>${route.title}</span>`;

  // Update active nav
  document.querySelectorAll(".sidebar-nav a").forEach(a => {
    a.classList.toggle("active", a.getAttribute("href") === "#" + path);
  });

  // Unmount previous
  if (currentModule && typeof currentModule.unmount === "function") {
    try { currentModule.unmount(); } catch (e) { console.warn(e); }
  }

  // Load page module
  const container = document.getElementById("pageContent");
  container.innerHTML = `<div class="page-loading"><div class="spinner"></div></div>`;

  try {
    const mod = await import(`./pages/${route.module}.js`);
    currentModule = mod;
    if (typeof mod.render === "function") {
      await mod.render(container);
    }
  } catch (err) {
    console.error("[router] load fail", err);
    container.innerHTML = `<div class="empty-state">
      <p>Gagal memuat halaman: ${err.message}</p>
    </div>`;
  }
}

export function startRouter(onReady) {
  window.addEventListener("hashchange", loadRoute);
  if (!window.location.hash) window.location.hash = "/";
  loadRoute().then(() => onReady && onReady());
}
