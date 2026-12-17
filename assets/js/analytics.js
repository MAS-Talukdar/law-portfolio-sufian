(() => {
  "use strict";

  const API_BASE_URL = "https://law-portfolio-sufian.onrender.com/api";

  const VISITOR_KEY = "lex-portfolio-visitor-session";

  function getVisitorId() {
    try {
      let visitorId = sessionStorage.getItem(VISITOR_KEY);

      if (!visitorId) {
        visitorId =
          typeof crypto !== "undefined" &&
          typeof crypto.randomUUID === "function"
            ? crypto.randomUUID()
            : "visitor-" +
              Date.now().toString(36) +
              "-" +
              Math.random().toString(36).slice(2) +
              Math.random().toString(36).slice(2);

        sessionStorage.setItem(VISITOR_KEY, visitorId);
      }

      return visitorId;
    } catch (error) {
      // If session storage is blocked, do not send an unidentifiable event.
      console.warn("Visitor tracking unavailable:", error);
      return null;
    }
  }

  async function trackPageView() {
    const visitorId = getVisitorId();

    if (!visitorId) return;

    const pagePath = window.location.pathname || "/";

    const payload = {
      visitor_id: visitorId,
      page_path: pagePath.slice(0, 500),
      referrer: document.referrer || null,
    };

    try {
      await fetch(`${API_BASE_URL}/analytics/track`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
        keepalive: true,
        credentials: "omit",
      });
    } catch (error) {
      // Analytics must never interrupt normal website use.
      console.warn("Could not record page view:", error);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", trackPageView, {
      once: true,
    });
  } else {
    trackPageView();
  }
})();
