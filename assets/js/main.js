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

  const sidebar    = $("sidebar");
  const backdrop   = $("sidebarBackdrop");
  const menuToggle = $("menuToggle");

  // Helper mobile
  function openMobileSidebar() {
    sidebar.classList.add("mobile-open");
    if (backdrop) backdrop.classList.add("active");
    document.body.style.overflow = "hidden";
  }
  function closeMobileSidebar() {
    sidebar.classList.remove("mobile-open");
    if (backdrop) backdrop.classList.remove("active");
    document.body.style.overflow = "";
  }

  // Desktop collapse
  const sidebarToggle = $("sidebarToggle");
  if (sidebarToggle) {
    sidebarToggle.onclick = () => {
      sidebar.classList.toggle("collapsed");
    };
  }

  // Mobile toggle
  if (menuToggle) {
    menuToggle.onclick = (e) => {
      e.stopPropagation();
      const isOpen = sidebar.classList.contains("mobile-open");
      isOpen ? closeMobileSidebar() : openMobileSidebar();
    };
  }

  // Backdrop click
  if (backdrop) {
    backdrop.onclick = closeMobileSidebar;
  }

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

  // Resize -> tutup kalau ke desktop
  window.addEventListener("resize", () => {
    if (window.innerWidth > 768) closeMobileSidebar();
  });

  // User dropdown
  if ($("userBtn")) {
    $("userBtn").onclick = (e) => {
      e.stopPropagation();
      $("userDropdown").classList.toggle("hidden");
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
      $("notifPanel").classList.toggle("hidden");
      if (!$("notifPanel").classList.contains("hidden")) {
        markAllRead();
      }
    };
  }

  if (window.lucide) lucide.createIcons();
}
