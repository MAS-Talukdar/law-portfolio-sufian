// Theme management
const themeToggle = document.getElementById("themeToggle");
const themeIcon = document.getElementById("themeIcon");

function updateThemeIcon() {
  const isDark = document.documentElement.classList.contains("dark");
  themeIcon.setAttribute("data-lucide", isDark ? "sun" : "moon");
  lucide.createIcons();
}

themeToggle.addEventListener("click", () => {
  const isDark = document.documentElement.classList.toggle("dark");
  localStorage.setItem("lex-portfolio-theme", isDark ? "dark" : "light");
  updateThemeIcon();
});

// Mobile navigation
const mobileMenuButton = document.getElementById("mobileMenuButton");
const mobileMenu = document.getElementById("mobileMenu");

mobileMenuButton.addEventListener("click", () => {
  mobileMenu.classList.toggle("hidden");
  const isOpen = !mobileMenu.classList.contains("hidden");
  mobileMenuButton.setAttribute(
    "aria-label",
    isOpen ? "Close navigation menu" : "Open navigation menu",
  );
  mobileMenuButton.innerHTML = isOpen
    ? '<i data-lucide="x" class="w-5 h-5"></i>'
    : '<i data-lucide="menu" class="w-5 h-5"></i>';
  lucide.createIcons();
});

document.getElementById("currentYear").textContent = new Date().getFullYear();

lucide.createIcons();
updateThemeIcon();
