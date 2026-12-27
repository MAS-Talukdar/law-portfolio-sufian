     const API_BASE_URL =
        window.PORTFOLIO_API_BASE_URL ||
        "https://law-portfolio-sufian.onrender.com/api";

      const form = document.getElementById("contactForm");
      const notice = document.getElementById("formNotice");
      const submitButton = document.getElementById("submitButton");
      const submitLabel = document.getElementById("submitLabel");
      const messageInput = document.getElementById("message");
      const messageCounter = document.getElementById("messageCounter");

      document.getElementById("currentYear").textContent =
        new Date().getFullYear();

      // Theme
      const themeToggle = document.getElementById("themeToggle");
      const themeLabel = document.getElementById("themeLabel");

      function updateThemeLabel() {
        const isDark = document.documentElement.classList.contains("dark");
        themeLabel.textContent = isDark ? "Light mode" : "Dark mode";
      }

      themeToggle.addEventListener("click", () => {
        const isDark = document.documentElement.classList.toggle("dark");

        localStorage.setItem("lex-portfolio-theme", isDark ? "dark" : "light");

        updateThemeLabel();
      });

      updateThemeLabel();

      // Message character counter
      messageInput.addEventListener("input", () => {
        messageCounter.textContent = `${messageInput.value.length} / 5000`;
      });

      function showNotice(message, type) {
        notice.className = `notice mb-7 ${type === "success" ? "notice-success" : "notice-error"}`;

        notice.textContent = message;
        notice.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }

      function setLoading(loading) {
        submitButton.disabled = loading;
        submitLabel.textContent = loading ? "Sending..." : "Send message";
      }

      function validEmail(email) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
      }

      form.addEventListener("submit", async (event) => {
        event.preventDefault();

        notice.className = "hidden notice mb-7";
        notice.textContent = "";

        const name = document.getElementById("name").value.trim();
        const email = document.getElementById("email").value.trim();
        const subject = document.getElementById("subject").value.trim();
        const message = messageInput.value.trim();
        const consent = document.getElementById("privacyConsent").checked;

        if (!name || name.length > 120) {
          showNotice(
            "Please enter a valid name (maximum 120 characters).",
            "error",
          );
          return;
        }

        if (!email || email.length > 254 || !validEmail(email)) {
          showNotice("Please enter a valid email address.", "error");
          return;
        }

        if (subject.length > 180) {
          showNotice("Subject must be 180 characters or fewer.", "error");
          return;
        }

        if (message.length < 10 || message.length > 5000) {
          showNotice(
            "Your message must contain between 10 and 5000 characters.",
            "error",
          );
          return;
        }

        if (!consent) {
          showNotice(
            "Please read and accept the Privacy Policy before submitting.",
            "error",
          );
          return;
        }

        setLoading(true);

        try {
          const response = await fetch(`${API_BASE_URL}/contact`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              name,
              email,
              subject,
              message,
            }),
          });

          const result = await response.json().catch(() => ({}));

          if (!response.ok || result.success !== true) {
            throw new Error(
              result.message ||
                "Your message could not be sent. Please try again later.",
            );
          }

          form.reset();
          messageCounter.textContent = "0 / 5000";

          showNotice(
            "Your message has been submitted successfully. Thank you for getting in touch.",
            "success",
          );
        } catch (error) {
          console.error("Contact form error:", error);

          showNotice(
            error.message ||
              "Unable to connect to the server. Please try again later.",
            "error",
          );
        } finally {
          setLoading(false);
        }
      });