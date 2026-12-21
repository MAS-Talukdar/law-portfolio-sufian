document.addEventListener("DOMContentLoaded", async () => {

  const headerContainer = document.getElementById("site-header");

  if (!headerContainer) return;

  try {

    const response = await fetch("/components/header.html");

    if (!response.ok) {
      throw new Error("Header could not be loaded.");
    }

    const html = await response.text();

    headerContainer.innerHTML = html;

    initializeHeader();

  } catch (error) {

    console.error("Header loading error:", error);

    headerContainer.innerHTML = `
      <div style="padding:20px;text-align:center">
        Navigation could not be loaded.
      </div>
    `;

  }

});


function initializeHeader() {

  const root = document.documentElement;

  const themeToggle = document.getElementById("themeToggle");
  const themeIcon = document.getElementById("themeIcon");

  const menuButton = document.getElementById("mobileMenuButton");
  const menu = document.getElementById("mobileMenu");
  const menuIcon = document.getElementById("menuIcon");


  // =====================================
  // LUCIDE ICONS
  // =====================================

  function refreshIcons() {
    if (window.lucide) {
      lucide.createIcons();
    }
  }


  // =====================================
  // THEME
  // =====================================

  function getTheme() {
    return localStorage.getItem("lex-portfolio-theme") || "light";
  }

  function applyTheme() {

    const dark = getTheme() === "dark";

    root.classList.toggle("dark", dark);

    if (themeIcon) {
      themeIcon.setAttribute(
        "data-lucide",
        dark ? "sun" : "moon"
      );
    }

    themeToggle?.setAttribute(
      "aria-label",
      dark ? "Switch to light theme" : "Switch to dark theme"
    );

    refreshIcons();
  }

  themeToggle?.addEventListener("click", () => {

    const nextTheme =
      getTheme() === "dark" ? "light" : "dark";

    localStorage.setItem("lex-portfolio-theme", nextTheme);

    applyTheme();

  });

  applyTheme();


  // =====================================
  // ACTIVE PAGE
  // =====================================

  const pathname = window.location.pathname;

  const filename = pathname.split("/").pop();

  const currentPage =
    !filename || filename === "index.html"
      ? "home"
      : filename.replace(".html", "");

  document.querySelectorAll("[data-page]").forEach(link => {

    const active = link.dataset.page === currentPage;

    link.classList.toggle("active", active);

    if (active) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }

  });


  // =====================================
  // MOBILE MENU
  // =====================================

  function closeMenu() {

    if (!menu || !menuButton) return;

    menu.classList.remove("open");

    menuButton.setAttribute("aria-expanded", "false");
    menuButton.setAttribute("aria-label", "Open navigation menu");

    menuIcon?.setAttribute("data-lucide", "menu");

    refreshIcons();
  }


  function toggleMenu() {

    if (!menu || !menuButton) return;

    const open = !menu.classList.contains("open");

    menu.classList.toggle("open", open);

    menuButton.setAttribute(
      "aria-expanded",
      String(open)
    );

    menuButton.setAttribute(
      "aria-label",
      open ? "Close navigation menu" : "Open navigation menu"
    );

    menuIcon?.setAttribute(
      "data-lucide",
      open ? "x" : "menu"
    );

    refreshIcons();
  }


  // Hamburger button
  menuButton?.addEventListener("click", (event) => {

    event.stopPropagation();

    toggleMenu();

  });


  // Close after clicking navigation links
  menu?.querySelectorAll("a").forEach(link => {

    link.addEventListener("click", closeMenu);

  });


  // Click outside
  document.addEventListener("click", (event) => {

    if (
      menu?.classList.contains("open") &&
      !menu.contains(event.target) &&
      !menuButton?.contains(event.target)
    ) {

      closeMenu();

    }

  });


  // Escape key
  document.addEventListener("keydown", (event) => {

    if (event.key === "Escape") {
      closeMenu();
    }

  });


  // Close if viewport becomes desktop
  window.addEventListener("resize", () => {

    if (window.innerWidth > 950) {
      closeMenu();
    }

  });


  refreshIcons();

}