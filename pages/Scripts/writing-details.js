const API_BASE_URL = "https://law-portfolio-sufian.onrender.com/api";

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

    if (!["http:", "https:"].includes(url.protocol)) {
      return null;
    }

    return url.href;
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

function showError(message) {
  $("loading").classList.add("hidden");
  $("article").classList.add("hidden");
  $("errorState").classList.remove("hidden");
  $("errorMessage").textContent = message;

  lucide.createIcons();
}

function showArticle(article) {
  $("loading").classList.add("hidden");
  $("errorState").classList.add("hidden");
  $("article").classList.remove("hidden");

  document.title = `${article.title} | MD. Abu Sufian Talukdar`;

  $("articleType").textContent = article.type || "Writing";

  $("articleTitle").textContent = article.title || "Untitled Article";

  $("articleDate").textContent = formatDate(
    article.published_at || article.created_at,
  );

  if (article.description) {
    $("descriptionSection").classList.remove("hidden");
    $("articleDescription").textContent = article.description;
  }

  if (article.content) {
    // Plain text only: do not execute Admin-provided HTML.
    $("articleContent").textContent = article.content;
  } else {
    $("emptyContent").classList.remove("hidden");
  }

  const pdf = safeUrl(article.pdf_url);
  const external = safeUrl(article.external_url);

  if (pdf) {
    $("pdfLink").href = pdf;
    $("pdfLink").classList.remove("hidden");
    $("resourceSection").classList.remove("hidden");
  }

  if (external) {
    $("externalLink").href = external;
    $("externalLink").classList.remove("hidden");
    $("resourceSection").classList.remove("hidden");
  }

  lucide.createIcons();
}

async function loadArticle() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");

  if (!id || !/^[1-9]\d*$/.test(id)) {
    showError("A valid article ID was not provided.");
    return;
  }

  try {
    const response = await fetch(
      `${API_BASE_URL}/writing/${encodeURIComponent(id)}`,
    );

    const data = await response.json().catch(() => ({}));

    if (!response.ok || !data.success || !data.article) {
      throw new Error(
        data.message ||
          "This article is unavailable or has not been published.",
      );
    }

    showArticle(data.article);
  } catch (error) {
    console.error("Article loading error:", error);

    showError(
      error.message || "Unable to load this article. Please try again later.",
    );
  }
}

$("currentYear").textContent = new Date().getFullYear();

applyTheme();
loadArticle();
