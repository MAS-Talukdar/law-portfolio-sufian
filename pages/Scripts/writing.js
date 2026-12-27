const API_BASE_URL = "https://law-portfolio-sufian.onrender.com/api";

let articles = [];

const $ = (id) => document.getElementById(id);

function getTheme() {
  return localStorage.getItem("lex-portfolio-theme") || "light";
}

function applyTheme() {
  const dark = getTheme() === "dark";

  document.documentElement.classList.toggle("dark", dark);

  $("themeIcon").setAttribute("data-lucide", dark ? "sun" : "moon");

  lucide.createIcons();
}

function toggleTheme() {
  localStorage.setItem(
    "lex-portfolio-theme",
    getTheme() === "dark" ? "light" : "dark",
  );

  applyTheme();
}

function escapeHTML(value = "") {
  return String(value).replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[char],
  );
}

function safeUrl(value) {
  if (!value) return null;

  try {
    const url = new URL(value);

    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function formatDate(value) {
  if (!value) return "Date not specified";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date not specified";
  }

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function articleUrl(id) {
  return `writing-details.html?id=${encodeURIComponent(id)}`;
}

function renderFeatured(article) {
  if (!article) {
    $("featuredArticle").innerHTML = `
        <p class="muted text-sm">
          No featured article is available at the moment.
        </p>
      `;
    return;
  }

  $("featuredArticle").innerHTML = `
      <div class="max-w-3xl">

        <p class="tag">FEATURED ARTICLE</p>

        <p class="text-xs muted mt-5">
          ${escapeHTML(article.type || "Writing")}
          ·
          ${formatDate(article.published_at || article.created_at)}
        </p>

        <h3 class="font-heading text-3xl md:text-4xl leading-tight mt-5">
          ${escapeHTML(article.title)}
        </h3>

        <p class="muted leading-8 text-sm md:text-base mt-5">
          ${escapeHTML(article.description || "Explore this published article.")}
        </p>

        <a href="${articleUrl(article.id)}"
           class="article-link mt-7">
          Read Article
          <i data-lucide="arrow-up-right" class="w-4 h-4"></i>
        </a>

      </div>
    `;

  lucide.createIcons();
}

function renderArticles(list) {
  if (!list.length) {
    $("articleGrid").classList.add("hidden");
    $("searchEmptyState").classList.remove("hidden");
    return;
  }

  $("searchEmptyState").classList.add("hidden");
  $("articleGrid").classList.remove("hidden");

  $("articleGrid").innerHTML = list
    .map(
      (article) => `
      <article class="editorial-card p-6 flex flex-col">

        <div class="flex justify-between items-center gap-3">
          <span class="tag">
            ${escapeHTML(article.type || "Writing")}
          </span>

          ${
            article.featured
              ? '<span class="text-[10px] accent font-semibold">FEATURED</span>'
              : ""
          }
        </div>

        <h3 class="font-heading text-2xl leading-snug mt-6">
          ${escapeHTML(article.title)}
        </h3>

        <p class="text-xs muted mt-3">
          ${formatDate(article.published_at || article.created_at)}
        </p>

        <p class="muted text-sm leading-7 mt-5 flex-1">
          ${escapeHTML(article.description || "Read this article to explore its ideas and arguments.")}
        </p>

        <div class="border-t mt-7 pt-5"
             style="border-color:var(--border)">

          <a href="${articleUrl(article.id)}"
             class="article-link">
            Read Article
            <i data-lucide="arrow-up-right" class="w-4 h-4"></i>
          </a>

        </div>

      </article>
    `,
    )
    .join("");

  lucide.createIcons();
}

function filterArticles() {
  const query = $("articleSearch").value.trim().toLowerCase();

  const filtered = articles.filter((article) => {
    const title = (article.title || "").toLowerCase();
    const type = (article.type || "").toLowerCase();
    const description = (article.description || "").toLowerCase();

    return (
      title.includes(query) ||
      type.includes(query) ||
      description.includes(query)
    );
  });

  renderArticles(filtered);
}

async function loadArticles() {
  $("loadingState").classList.remove("hidden");
  $("errorState").classList.add("hidden");
  $("emptyState").classList.add("hidden");
  $("searchEmptyState").classList.add("hidden");
  $("articleGrid").classList.add("hidden");

  try {
    const response = await fetch(`${API_BASE_URL}/writing`);

    const data = await response.json().catch(() => ({}));

    if (!response.ok || !data.success) {
      throw new Error(data.message || "Could not retrieve published articles.");
    }

    articles = Array.isArray(data.articles) ? data.articles : [];

    $("loadingState").classList.add("hidden");

    if (!articles.length) {
      $("emptyState").classList.remove("hidden");
      renderFeatured(null);
      return;
    }

    const featured = articles.find((article) => article.featured) || null;

    renderFeatured(featured);

    const nonFeatured = articles.filter(
      (article) => !featured || Number(article.id) !== Number(featured.id),
    );

    renderArticles(nonFeatured);

    // If there is only one article and it is featured,
    // the featured section still displays it.
    if (!nonFeatured.length) {
      $("articleGrid").classList.add("hidden");
      $("searchEmptyState").classList.add("hidden");
    }
  } catch (error) {
    console.error("Writing page error:", error);

    $("loadingState").classList.add("hidden");
    $("errorState").classList.remove("hidden");
    $("errorMessage").textContent = error.message;

    renderFeatured(null);
  }
}

$("articleSearch").addEventListener("input", filterArticles);

$("currentYear").textContent = new Date().getFullYear();

applyTheme();
loadArticles();
