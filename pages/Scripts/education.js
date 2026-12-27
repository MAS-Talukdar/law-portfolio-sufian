      // Theme
      const themeToggle = document.getElementById("theme-toggle");
      const themeIcon = document.getElementById("theme-icon");

      function updateThemeIcon() {
        const dark = document.documentElement.classList.contains("dark");

        themeIcon.setAttribute("data-lucide", dark ? "sun" : "moon");

        if (window.lucide) lucide.createIcons();
      }

      themeToggle.addEventListener("click", () => {
        const dark = document.documentElement.classList.contains("dark");
        const nextTheme = dark ? "light" : "dark";

        document.documentElement.classList.toggle("dark", nextTheme === "dark");
        localStorage.setItem("lex-portfolio-theme", nextTheme);

        updateThemeIcon();
      });

      // Mobile navigation
      const menuButton = document.getElementById("mobile-menu-button");
      const mobileMenu = document.getElementById("mobile-menu");

      menuButton.addEventListener("click", () => {
        const isOpen = mobileMenu.classList.toggle("open");

        menuButton.setAttribute("aria-expanded", String(isOpen));

        menuButton.innerHTML = isOpen
          ? '<i data-lucide="x" class="w-5 h-5"></i>'
          : '<i data-lucide="menu" class="w-5 h-5"></i>';

        if (window.lucide) lucide.createIcons();
      });

      mobileMenu.querySelectorAll("a").forEach((link) => {
        link.addEventListener("click", () => {
          mobileMenu.classList.remove("open");
          menuButton.setAttribute("aria-expanded", "false");
        });
      });

      document.getElementById("current-year").textContent =
        new Date().getFullYear();

      updateThemeIcon();

      if (window.lucide) lucide.createIcons();