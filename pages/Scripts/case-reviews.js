      // Initialize icons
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

      // Close Mobile Menu
      mobileMenu.querySelectorAll("a").forEach((link) => {
        link.addEventListener("click", () => {
          mobileMenu.classList.remove("open");

          mobileMenuButton.setAttribute("aria-expanded", "false");

          mobileMenuButton.innerHTML =
            '<i data-lucide="menu" class="w-5 h-5"></i>';

          lucide.createIcons();
        });
      });

      // Case Search and Filters
      const caseSearch = document.getElementById("caseSearch");
      const courtFilter = document.getElementById("courtFilter");
      const yearFilter = document.getElementById("yearFilter");
      const topicFilter = document.getElementById("topicFilter");
      const resetFilters = document.getElementById("resetFilters");

      const resultCount = document.getElementById("resultCount");
      const caseGrid = document.getElementById("caseGrid");

      // This page starts with an empty collection.
      // Future case records will be loaded from the backend.
      const cases = [];

      function renderCases() {
        const searchTerm = caseSearch.value.trim().toLowerCase();
        const selectedCourt = courtFilter.value;
        const selectedYear = yearFilter.value;
        const selectedTopic = topicFilter.value;

        const filteredCases = cases.filter((item) => {
          const searchableText = [
            item.title,
            item.citation,
            item.caseNumber,
            item.summary,
            item.court,
          ]
            .join(" ")
            .toLowerCase();

          const matchesSearch =
            !searchTerm || searchableText.includes(searchTerm);

          const matchesCourt =
            !selectedCourt || item.courtType === selectedCourt;

          const matchesYear =
            !selectedYear || String(item.year) === selectedYear;

          const matchesTopic = !selectedTopic || item.topic === selectedTopic;

          return matchesSearch && matchesCourt && matchesYear && matchesTopic;
        });

        resultCount.textContent = `${filteredCases.length} case review${filteredCases.length === 1 ? "" : "s"}`;

        const existingCards = caseGrid.querySelectorAll(".case-card");

        existingCards.forEach((card) => card.remove());

        const emptyState = document.getElementById("emptyState");

        emptyState.classList.toggle("hidden", filteredCases.length > 0);

        filteredCases.forEach((item) => {
          const card = document.createElement("article");

          card.className = "case-card theme-surface border theme-border p-8";

          const title = document.createElement("h3");
          title.className = "editorial-heading text-2xl theme-text mt-4";
          title.textContent = item.title;

          const citation = document.createElement("p");
          citation.className = "text-xs theme-accent mt-3";
          citation.textContent = item.citation || "Citation unavailable";

          const summary = document.createElement("p");
          summary.className = "text-sm theme-muted leading-7 mt-5";
          summary.textContent = item.summary || "";

          const court = document.createElement("p");
          court.className = "text-xs theme-muted mt-6";
          court.textContent = `${item.court || "Court not specified"} · ${item.year || "Year not specified"}`;

          card.append(citation, title, summary, court);
          caseGrid.appendChild(card);
        });

        lucide.createIcons();
      }

      [caseSearch, courtFilter, yearFilter, topicFilter].forEach((control) => {
        control.addEventListener(
          control === caseSearch ? "input" : "change",
          renderCases,
        );
      });

      resetFilters.addEventListener("click", () => {
        caseSearch.value = "";
        courtFilter.value = "";
        yearFilter.value = "";
        topicFilter.value = "";

        renderCases();
      });

      // Initial render
      renderCases();

      // Footer Year
      document.getElementById("currentYear").textContent =
        new Date().getFullYear();