lucide.createIcons();

// Theme Switch
const themeToggle = document.getElementById("themeToggle");
const themeIcon = document.getElementById("themeIcon");

function updateThemeIcon() {
  const isDark = document.documentElement.classList.contains("dark");

  themeIcon.setAttribute("data-lucide", isDark ? "sun" : "moon");

  themeToggle.setAttribute(
    "aria-label",
    isDark ? "Switch to light theme" : "Switch to dark theme",
  );

  lucide.createIcons();
}

themeToggle.addEventListener("click", () => {
  const isDark = document.documentElement.classList.toggle("dark");

  localStorage.setItem("lex-portfolio-theme", isDark ? "dark" : "light");

  updateThemeIcon();
});

updateThemeIcon();

// Mobile Navigation
const mobileMenuButton = document.getElementById("mobileMenuButton");
const mobileMenu = document.getElementById("mobileMenu");

mobileMenuButton.addEventListener("click", () => {
  const isOpen = mobileMenu.classList.toggle("open");

  mobileMenuButton.setAttribute("aria-expanded", String(isOpen));

  mobileMenuButton.innerHTML = isOpen
    ? '<i data-lucide="x" class="w-5 h-5"></i>'
    : '<i data-lucide="menu" class="w-5 h-5"></i>';

  lucide.createIcons();
});

mobileMenu.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    mobileMenu.classList.remove("open");

    mobileMenuButton.setAttribute("aria-expanded", "false");

    mobileMenuButton.innerHTML = '<i data-lucide="menu" class="w-5 h-5"></i>';

    lucide.createIcons();
  });
});

// Publication Search and Filters
const publicationSearch = document.getElementById("publicationSearch");
const typeFilter = document.getElementById("typeFilter");
const yearFilter = document.getElementById("yearFilter");
const resetFilters = document.getElementById("resetFilters");

const publicationGrid = document.getElementById("publicationGrid");
const emptyState = document.getElementById("emptyState");
const resultCount = document.getElementById("resultCount");

// Publications will be supplied by the backend later.
// No sample or fictional publications are displayed.
const publications = [];

function renderPublications() {
  const searchTerm = publicationSearch.value.trim().toLowerCase();
  const selectedType = typeFilter.value;
  const selectedYear = yearFilter.value;

  const filteredPublications = publications.filter((item) => {
    const searchableText = [
      item.title,
      item.description,
      item.subject,
      item.keywords,
    ]
      .join(" ")
      .toLowerCase();

    const matchesSearch = !searchTerm || searchableText.includes(searchTerm);

    const matchesType = !selectedType || item.type === selectedType;

    const matchesYear = !selectedYear || String(item.year) === selectedYear;

    return matchesSearch && matchesType && matchesYear;
  });

  resultCount.textContent = `${filteredPublications.length} publication${filteredPublications.length === 1 ? "" : "s"}`;

  publicationGrid
    .querySelectorAll(".publication-card")
    .forEach((card) => card.remove());

  emptyState.classList.toggle("hidden", filteredPublications.length > 0);

  filteredPublications.forEach((item) => {
    const card = document.createElement("article");

    card.className = "publication-card theme-surface border theme-border p-8";

    const type = document.createElement("p");
    type.className =
      "text-[10px] tracking-editorial theme-accent font-semibold";
    type.textContent = item.typeLabel || "PUBLICATION";

    const title = document.createElement("h3");
    title.className = "editorial-heading text-2xl theme-text mt-5";
    title.textContent = item.title;

    const description = document.createElement("p");
    description.className = "text-sm theme-muted leading-7 mt-5";
    description.textContent = item.description || "";

    const metadata = document.createElement("p");
    metadata.className = "text-xs theme-muted mt-7";
    metadata.textContent = [item.publisher, item.year]
      .filter(Boolean)
      .join(" · ");

    card.append(type, title, description, metadata);

    if (item.url) {
      const link = document.createElement("a");

      link.href = item.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";

      link.className =
        "inline-flex items-center gap-2 text-xs font-semibold theme-accent mt-7";

      link.textContent = "READ PUBLICATION";

      card.appendChild(link);
    }

    publicationGrid.appendChild(card);
  });
}

publicationSearch.addEventListener("input", renderPublications);
typeFilter.addEventListener("change", renderPublications);
yearFilter.addEventListener("change", renderPublications);

resetFilters.addEventListener("click", () => {
  publicationSearch.value = "";
  typeFilter.value = "";
  yearFilter.value = "";

  renderPublications();
});

renderPublications();

// Footer Year
document.getElementById("currentYear").textContent = new Date().getFullYear();
