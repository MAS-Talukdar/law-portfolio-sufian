(() => {
  "use strict";

  const API_BASE_URL =
    window.PORTFOLIO_API_BASE_URL ||
    "https://law-portfolio-sufian.onrender.com/api";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) =>
    Array.from(root.querySelectorAll(selector));

  let searchTimer = null;
  let currentPeriod = 30;

  async function apiGet(path) {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method: "GET",
      credentials: "include",
      headers: { Accept: "application/json" },
      cache: "no-store",
    });

    const result = await response.json().catch(() => ({}));

    if (response.status === 401 || response.status === 403) {
      window.location.replace("login.html");
      throw new Error("Admin authentication required.");
    }

    if (!response.ok || result.success === false) {
      throw new Error(result.message || `Request failed (${response.status}).`);
    }

    return result;
  }

  async function apiPost(path) {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method: "POST",
      credentials: "include",
      headers: { Accept: "application/json" },
    });

    const result = await response.json().catch(() => ({}));

    if (!response.ok || result.success === false) {
      throw new Error(result.message || "Request failed.");
    }

    return result;
  }

  function showNotice(message, isError = true) {
    const notice = $(".mb-8.flex.items-start.gap-3.rounded-lg");
    if (!notice) return;

    notice.classList.remove("hidden");
    notice.querySelector("p.text-sm").textContent = isError
      ? "Analytics service notice"
      : "Analytics data connected";

    notice.querySelector("p.mt-1").textContent = message;
  }

  function hideNotice() {
    const notice = $(".mb-8.flex.items-start.gap-3.rounded-lg");
    if (notice) notice.classList.add("hidden");
  }

  function number(value) {
    return Number(value || 0).toLocaleString();
  }

  function dateTime(value) {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? "—"
      : date.toLocaleString(undefined, {
          dateStyle: "medium",
          timeStyle: "short",
        });
  }

  function safeText(value, fallback = "—") {
    return value === null || value === undefined || value === ""
      ? fallback
      : String(value);
  }

  function makeEmpty(message) {
    const div = document.createElement("div");
    div.className = "py-8 text-center text-xs text-muted";
    div.textContent = message;
    return div;
  }

  function renderMetrics(metrics = {}) {
    const cards = $$(".metric-card");

    const values = [
      metrics.total_visitors,
      metrics.distinct_ips,
      metrics.page_views,
      metrics.active_visitors,
    ];

    const descriptions = [
      "Distinct session-based visitor identifiers",
      "Distinct recorded IP addresses",
      "Total recorded page visits",
      "Sessions active within the last 15 minutes",
    ];

    cards.forEach((card, index) => {
      const value = $(".mt-5.font-display.text-3xl", card);
      const description = $(".mt-2.text-\\[10px\\]", card);

      if (value) value.textContent = number(values[index]);

      if (description) {
        description.textContent = descriptions[index];
      }
    });
  }

  function renderTrafficChart(rows = []) {
    const container = $(".mt-7.flex.h-64");
    if (!container) return;

    container.replaceChildren();

    if (!rows.length || rows.every((row) => Number(row.page_views) === 0)) {
      container.appendChild(
        makeEmpty("No visitor activity recorded for this period."),
      );
      return;
    }

    const max = Math.max(1, ...rows.map((row) => Number(row.page_views || 0)));

    const chart = document.createElement("div");
    chart.className =
      "flex h-full w-full items-end gap-1 overflow-x-auto px-2 pb-2";

    rows.forEach((row) => {
      const item = document.createElement("div");
      item.className = "flex h-full min-w-5 flex-1 flex-col justify-end gap-2";

      const bar = document.createElement("div");
      bar.className = "w-full rounded-t bg-accent";
      bar.style.height = `${Math.max(2, (Number(row.page_views || 0) / max) * 82)}%`;
      bar.title = `${row.date}: ${number(row.page_views)} page views, ${number(row.visitors)} visitors`;

      const label = document.createElement("span");
      label.className = "text-center text-[9px] text-muted";
      const date = new Date(`${row.date}T00:00:00`);
      label.textContent = Number.isNaN(date.getTime())
        ? ""
        : date.toLocaleDateString(undefined, {
            day: "numeric",
            month: "short",
          });

      item.append(bar, label);
      chart.appendChild(item);
    });

    container.appendChild(chart);

    const chartStatus = $(".xl\\:col-span-2 .rounded-full.soft-bg");
    if (chartStatus) chartStatus.textContent = `${rows.length} days`;
  }

  function renderSimpleList(container, rows, labelKey, valueKey) {
    if (!container) return;
    container.replaceChildren();

    if (!rows?.length) {
      container.appendChild(makeEmpty("No records available for this period."));
      return;
    }

    const max = Math.max(1, ...rows.map((row) => Number(row[valueKey] || 0)));

    rows.forEach((row) => {
      const line = document.createElement("div");
      line.className = "mb-4";

      const top = document.createElement("div");
      top.className = "mb-2 flex items-center justify-between gap-3 text-xs";

      const label = document.createElement("span");
      label.className = "truncate font-medium";
      label.textContent = safeText(row[labelKey]);

      const value = document.createElement("span");
      value.className = "shrink-0 text-muted";
      value.textContent = number(row[valueKey]);

      top.append(label, value);

      const track = document.createElement("div");
      track.className = "h-1.5 overflow-hidden rounded-full soft-bg";

      const bar = document.createElement("div");
      bar.className = "h-full rounded-full bg-accent";
      bar.style.width = `${Math.max(2, (Number(row[valueKey] || 0) / max) * 100)}%`;

      track.appendChild(bar);
      line.append(top, track);
      container.appendChild(line);
    });
  }

  function renderRecentActivity(rows = []) {
    const panel = $(".xl\\:col-span-2")?.parentElement?.querySelector(
      ".rounded-xl.border.border-theme.surface.p-5",
    );
    if (!panel) return;

    const container = $(".mt-6.flex.min-h-52", panel);
    if (!container) return;

    container.replaceChildren();

    if (!rows.length) {
      container.appendChild(makeEmpty("No recent visitor activity."));
      return;
    }

    container.className = "mt-5 space-y-4";

    rows.slice(0, 10).forEach((row) => {
      const item = document.createElement("div");
      item.className = "border-b border-theme pb-3";

      const page = document.createElement("p");
      page.className = "break-all text-xs font-semibold";
      page.textContent = safeText(row.page_path, "Unknown page");

      const details = document.createElement("p");
      details.className = "mt-1 text-[10px] leading-5 text-muted";
      details.textContent =
        `${safeText(row.device_type, "Unknown device")} · ` +
        `${safeText(row.browser, "Unknown browser")} · ` +
        dateTime(row.visited_at);

      item.append(page, details);
      container.appendChild(item);
    });
  }

  function renderVisitorTable(rows = []) {
    const tbody = $("table tbody");
    if (!tbody) return;

    tbody.replaceChildren();

    if (!rows.length) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 6;
      td.appendChild(makeEmpty("No visitor records found."));
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }

    rows.forEach((row) => {
      const tr = document.createElement("tr");

      const location =
        [row.city, row.country].filter(Boolean).join(", ") || "Not collected";

      const values = [
        safeText(row.ip_address),
        location,
        safeText(row.page_path),
        `${safeText(row.device_type, "Unknown")} / ${safeText(row.browser, "Unknown")}`,
        safeText(row.referrer, "Direct"),
        dateTime(row.visited_at),
      ];

      values.forEach((value) => {
        const td = document.createElement("td");
        td.textContent = value;
        tr.appendChild(td);
      });

      tbody.appendChild(tr);
    });

    const footer = $("table")
      ?.closest("section")
      ?.querySelector(".border-t.border-theme");
    if (footer) {
      const spans = $$("span", footer);
      if (spans[0]) spans[0].textContent = `Visitor records: ${rows.length}`;
      if (spans[1]) spans[1].textContent = "Showing up to 500 records";
    }
  }

  function renderTechnicalBreakdown(data) {
    const sections = $$(".mb-8.grid.grid-cols-1.gap-5.md\\:grid-cols-3");
    if (!sections.length) return;

    const containers = $$(".mt-5.flex.min-h-24", sections[0]);
    renderSimpleList(containers[0], data.devices, "device", "visits");
    renderSimpleList(containers[1], data.browsers, "browser", "visits");
    renderSimpleList(
      containers[2],
      data.operating_systems,
      "operating_system",
      "visits",
    );
  }

  function renderSummary(data) {
    renderMetrics(data.metrics);
    renderTrafficChart(data.daily_traffic || []);

    const pageCards = $$(
      ".overflow-hidden.rounded-xl.border.border-theme.surface",
    );
    const popularContainer = pageCards[0]?.querySelector(".min-h-48");
    const sourcesContainer = pageCards[1]?.querySelector(".min-h-48");

    renderSimpleList(
      popularContainer,
      data.popular_pages,
      "page_path",
      "page_views",
    );

    renderSimpleList(
      sourcesContainer,
      data.traffic_sources,
      "source",
      "visits",
    );

    renderRecentActivity(data.recent_activity || []);
    renderTechnicalBreakdown(data);
  }

  async function loadVisitors() {
    const search = $("#visitorSearch")?.value.trim() || "";
    const query = new URLSearchParams({
      days: String(currentPeriod),
      search,
    });

    const result = await apiGet(`/analytics/admin/visitors?${query}`);
    renderVisitorTable(result.visitors || []);
  }

  async function refreshAnalytics() {
    const button = $('button[onclick="refreshAnalytics()"]');
    if (button) {
      button.disabled = true;
      button.textContent = "Loading...";
    }

    try {
      const summary = await apiGet(
        `/analytics/admin/summary?days=${currentPeriod}`,
      );

      renderSummary(summary);
      await loadVisitors();
      hideNotice();
    } catch (error) {
      console.error("Analytics loading error:", error);
      showNotice(error.message || "Unable to load analytics data.");
    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = "↻ Refresh";
      }

      if (window.lucide) window.lucide.createIcons();
    }
  }

  function changePeriod() {
    currentPeriod = Number($("#periodFilter")?.value || 30);
    refreshAnalytics();
  }

  function searchVisitors() {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      loadVisitors().catch((error) => {
        console.error(error);
        showNotice("Unable to search visitor records.");
      });
    }, 350);
  }

  async function exportVisitors() {
    try {
      const result = await apiGet(
        `/analytics/admin/export?days=${currentPeriod}`,
      );

      const rows = result.visitors || [];
      if (!rows.length) {
        showNotice("There are no visitor records to export.", false);
        return;
      }

      const columns = [
        "ip_address",
        "country",
        "city",
        "page_path",
        "device_type",
        "browser",
        "operating_system",
        "referrer",
        "visited_at",
      ];

      const csvCell = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;

      const csv = [
        columns.join(","),
        ...rows.map((row) => columns.map((key) => csvCell(row[key])).join(",")),
      ].join("\r\n");

      const blob = new Blob(["\uFEFF" + csv], {
        type: "text/csv;charset=utf-8;",
      });

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `visitor-analytics-${currentPeriod}-days.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Export error:", error);
      showNotice(error.message || "Unable to export visitor data.");
    }
  }

  async function logout() {
    try {
      await apiPost("/auth/logout");
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      window.location.replace("login.html");
    }
  }

  function toggleSidebar() {
    $("#sidebar")?.classList.toggle("open");
    $("#sidebarOverlay")?.classList.toggle("hidden");
  }

  function initialiseTheme() {
    const button = $("#themeToggle");

    function updateIcon() {
      if (!button || !window.lucide) return;
      const dark = document.documentElement.classList.contains("dark");
      button.innerHTML = dark
        ? '<i data-lucide="sun" class="h-4 w-4"></i>'
        : '<i data-lucide="moon" class="h-4 w-4"></i>';
      window.lucide.createIcons();
    }

    button?.addEventListener("click", () => {
      const dark = document.documentElement.classList.toggle("dark");
      try {
        localStorage.setItem("lex-portfolio-theme", dark ? "dark" : "light");
      } catch {}
      updateIcon();
    });

    updateIcon();
  }

  async function initialise() {
    $("#year").textContent = new Date().getFullYear();

    window.changePeriod = changePeriod;
    window.refreshAnalytics = refreshAnalytics;
    window.searchVisitors = searchVisitors;
    window.exportVisitors = exportVisitors;
    window.logout = logout;
    window.toggleSidebar = toggleSidebar;

    initialiseTheme();

    try {
      await apiGet("/auth/me");
      await refreshAnalytics();
    } catch (error) {
      console.error("Analytics initialisation error:", error);
      if (!String(error.message).includes("Admin authentication")) {
        showNotice(error.message || "Unable to connect to analytics service.");
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialise, { once: true });
  } else {
    initialise();
  }
})();
