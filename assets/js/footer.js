document.addEventListener("DOMContentLoaded", async () => {
  const footerContainer = document.getElementById("site-footer");

  if (!footerContainer) return;

  try {
    const response = await fetch("/components/footer.html");

    if (!response.ok) {
      throw new Error("Footer could not be loaded.");
    }

    footerContainer.innerHTML = await response.text();

    // Current year
    const yearElement = document.getElementById("footerYear");

    if (yearElement) {
      yearElement.textContent = new Date().getFullYear();
    }

    // Back to top
    const backToTop = document.getElementById("backToTop");

    backToTop?.addEventListener("click", () => {
      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    });

    // Lucide icons
    if (window.lucide) {
      window.lucide.createIcons();
    }
  } catch (error) {
    console.error("Footer loading error:", error);
  }
});
