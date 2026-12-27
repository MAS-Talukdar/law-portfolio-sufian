const themeToggle = document.getElementById("themeToggle");

function applyTheme(theme) {
  const isDark = theme === "dark";
  document.documentElement.classList.toggle("dark", isDark);
  themeToggle.innerHTML = isDark
    ? '<i data-lucide="sun" class="w-5 h-5"></i>'
    : '<i data-lucide="moon" class="w-5 h-5"></i>';
  themeToggle.setAttribute(
    "aria-label",
    isDark ? "Switch to light theme" : "Switch to dark theme",
  );
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", isDark ? "#171717" : "#F8F7F3");
  if (window.lucide) window.lucide.createIcons();
}

themeToggle.addEventListener("click", () => {
  const nextTheme = document.documentElement.classList.contains("dark")
    ? "light"
    : "dark";
  try {
    localStorage.setItem("lex-portfolio-theme", nextTheme);
  } catch (error) {
    console.warn("Unable to save theme preference.");
  }
  applyTheme(nextTheme);
});

const menuButton = document.getElementById("mobileMenuButton");
const mobileMenu = document.getElementById("mobileMenu");

menuButton.addEventListener("click", () => {
  const isOpen = mobileMenu.classList.toggle("open");
  menuButton.setAttribute("aria-expanded", String(isOpen));
  menuButton.setAttribute(
    "aria-label",
    isOpen ? "Close navigation menu" : "Open navigation menu",
  );
  menuButton.innerHTML = isOpen
    ? '<i data-lucide="x" class="w-5 h-5"></i>'
    : '<i data-lucide="menu" class="w-5 h-5"></i>';
  if (window.lucide) window.lucide.createIcons();
});

mobileMenu.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    mobileMenu.classList.remove("open");
    menuButton.setAttribute("aria-expanded", "false");
    menuButton.setAttribute("aria-label", "Open navigation menu");
    menuButton.innerHTML = '<i data-lucide="menu" class="w-5 h-5"></i>';
    if (window.lucide) window.lucide.createIcons();
  });
});

const toolSearch = document.getElementById("toolSearch");
const toolCards = [...document.querySelectorAll(".tool-card")];
const emptyState = document.getElementById("emptyState");

toolSearch.addEventListener("input", () => {
  const query = toolSearch.value.trim().toLowerCase();
  let visibleCount = 0;

  toolCards.forEach((card) => {
    const searchable =
      `${card.dataset.toolName} ${card.dataset.toolCategory} ${card.textContent}`.toLowerCase();
    const isVisible = searchable.includes(query);
    card.hidden = !isVisible;
    if (isVisible) visibleCount++;
  });

  emptyState.style.display = visibleCount ? "none" : "block";
});

document.getElementById("currentYear").textContent = new Date().getFullYear();
applyTheme(
  document.documentElement.classList.contains("dark") ? "dark" : "light",
);
if (window.lucide) window.lucide.createIcons();
