/* Sheikh Tawsif Bin Aftab — portfolio behaviour.
   No dependencies. Everything degrades without JavaScript. */
(function () {
  "use strict";

  var root = document.documentElement;
  var THEME_KEY = "portfolio-theme";
  var THEMES = ["light", "dark", "amoled"];
  var STATUS_LABELS = {
    beta: "Beta",
    live: "Live",
    alpha: "Alpha",
    prototype: "Prototype",
    "in-development": "In development",
    ongoing: "Ongoing",
    support: "Support",
    coursework: "Coursework",
    archived: "Archived",
  };

  /* ---------- Theme ---------- */

  function themeColor(theme) {
    return theme === "light" ? "#ffffff" : theme === "amoled" ? "#000000" : "#101216";
  }

  function applyTheme(theme) {
    root.setAttribute("data-theme", theme);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", themeColor(theme));
    document.querySelectorAll("[data-theme-btn]").forEach(function (btn) {
      btn.setAttribute("aria-pressed", String(btn.getAttribute("data-theme-btn") === theme));
    });
  }

  function storedTheme() {
    try {
      var saved = localStorage.getItem(THEME_KEY);
      if (THEMES.indexOf(saved) !== -1) return saved;
    } catch (err) { /* storage blocked: fall through to the system preference */ }
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  applyTheme(root.getAttribute("data-theme") || storedTheme());

  document.querySelectorAll("[data-theme-btn]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var next = btn.getAttribute("data-theme-btn");
      applyTheme(next);
      try { localStorage.setItem(THEME_KEY, next); } catch (err) { /* selection stays for this page */ }
    });
  });

  if (window.matchMedia) {
    var query = window.matchMedia("(prefers-color-scheme: dark)");
    var onChange = function (event) {
      var saved = null;
      try { saved = localStorage.getItem(THEME_KEY); } catch (err) { saved = null; }
      if (!saved) applyTheme(event.matches ? "dark" : "light");
    };
    if (query.addEventListener) query.addEventListener("change", onChange);
  }

  /* ---------- Mobile navigation ---------- */

  var menuBtn = document.querySelector("[data-menu]");
  var nav = document.getElementById("site-nav");

  function setMenu(open) {
    if (!menuBtn || !nav) return;
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    nav.setAttribute("data-open", String(open));
    menuBtn.querySelector("svg use").setAttribute("href", open ? "/assets/icons/sprite.svg#i-close" : "/assets/icons/sprite.svg#i-menu");
  }

  if (menuBtn && nav) {
    menuBtn.addEventListener("click", function () {
      setMenu(menuBtn.getAttribute("aria-expanded") !== "true");
    });
    nav.addEventListener("click", function (event) {
      if (event.target.closest("a")) setMenu(false);
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && menuBtn.getAttribute("aria-expanded") === "true") {
        setMenu(false);
        menuBtn.focus();
      }
    });
    window.addEventListener("resize", function () {
      if (window.innerWidth > 860) setMenu(false);
    });
  }

  /* ---------- Project carousel ---------- */

  document.querySelectorAll("[data-carousel]").forEach(function (carousel) {
    var track = carousel.querySelector(".carousel-track");
    var slides = Array.prototype.slice.call(track.children);
    var prev = carousel.querySelector("[data-prev]");
    var next = carousel.querySelector("[data-next]");
    var count = carousel.querySelector("[data-count]");
    var dots = Array.prototype.slice.call(carousel.querySelectorAll("[data-dot]"));
    var live = carousel.querySelector("[data-live]");
    var index = 0;
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function pad(n) { return n < 10 ? "0" + n : String(n); }

    function render() {
      if (count) count.innerHTML = "<strong>" + pad(index + 1) + "</strong> / " + pad(slides.length);
      dots.forEach(function (dot, i) {
        dot.setAttribute("aria-current", String(i === index));
      });
      if (prev) prev.disabled = index === 0;
      if (next) next.disabled = index === slides.length - 1;
      if (live) live.textContent = "Project " + (index + 1) + " of " + slides.length;
    }

    function goTo(i) {
      index = Math.max(0, Math.min(slides.length - 1, i));
      track.scrollTo({ left: slides[index].offsetLeft, behavior: reduce ? "auto" : "smooth" });
      render();
    }

    var frame = null;
    track.addEventListener("scroll", function () {
      if (frame) return;
      frame = window.requestAnimationFrame(function () {
        frame = null;
        var left = track.scrollLeft;
        var nearest = 0;
        var distance = Infinity;
        slides.forEach(function (slide, i) {
          var delta = Math.abs(slide.offsetLeft - left);
          if (delta < distance) { distance = delta; nearest = i; }
        });
        if (nearest !== index) { index = nearest; render(); }
      });
    }, { passive: true });

    if (prev) prev.addEventListener("click", function () { goTo(index - 1); });
    if (next) next.addEventListener("click", function () { goTo(index + 1); });
    dots.forEach(function (dot, i) {
      dot.addEventListener("click", function () { goTo(i); });
    });

    track.addEventListener("keydown", function (event) {
      if (event.key === "ArrowRight") { event.preventDefault(); goTo(index + 1); }
      if (event.key === "ArrowLeft") { event.preventDefault(); goTo(index - 1); }
      if (event.key === "Home") { event.preventDefault(); goTo(0); }
      if (event.key === "End") { event.preventDefault(); goTo(slides.length - 1); }
    });

    render();
  });

  /* ---------- Shared project data ---------- */

  var projectsRequest = null;

  function loadProjects() {
    if (!projectsRequest) {
      projectsRequest = window.fetch
        ? fetch("/data/projects.json", { cache: "no-store" })
          .then(function (response) { return response.ok ? response.json() : null; })
          .catch(function () { return null; })
        : Promise.resolve(null);
    }
    return projectsRequest;
  }

  /* ---------- Project catalogue filters ---------- */

  var catalogue = document.querySelector("[data-catalogue]");
  if (catalogue) {
    var rows = Array.prototype.slice.call(catalogue.querySelectorAll("[data-project]"));
    var chips = Array.prototype.slice.call(document.querySelectorAll("[data-filter]"));
    var search = document.querySelector("[data-search]");
    var status = document.querySelector("[data-cat-status]");
    var empty = document.querySelector("[data-empty]");
    var activeFilter = "all";

    function applyFilters() {
      var term = search ? search.value.trim().toLowerCase() : "";
      var visible = 0;
      rows.forEach(function (row) {
        var categories = (row.getAttribute("data-category") || "").split(" ");
        var haystack = (row.getAttribute("data-search") || "").toLowerCase();
        var matchesCategory = activeFilter === "all" || categories.indexOf(activeFilter) !== -1;
        var matchesTerm = !term || haystack.indexOf(term) !== -1;
        var show = matchesCategory && matchesTerm;
        row.hidden = !show;
        if (show) visible += 1;
      });
      if (status) {
        status.textContent = visible === 1 ? "1 project shown" : visible + " projects shown";
      }
      if (empty) empty.hidden = visible !== 0;
    }

    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        activeFilter = chip.getAttribute("data-filter");
        chips.forEach(function (other) {
          other.setAttribute("aria-pressed", String(other === chip));
        });
        applyFilters();
      });
    });

    if (search) search.addEventListener("input", applyFilters);
    applyFilters();

    /* Append repositories discovered by the scheduled sync. Curated rows win. */

    if (window.fetch) {
      var known = rows.map(function (row) { return row.getAttribute("data-repo"); });
      loadProjects()
        .then(function (data) {
          if (!data || !Array.isArray(data.projects)) return;
          var added = 0;
          data.projects.forEach(function (project) {
            if (!project || !project.name || known.indexOf(project.name) !== -1) return;
            if (project.hidden) return;
            var row = document.createElement("article");
            row.className = "project-row";
            row.setAttribute("data-project", "");
            row.setAttribute("data-repo", project.name);
            row.setAttribute("data-category", project.category || "web");
            row.setAttribute("data-search", [project.name, project.summary, (project.topics || []).join(" ")].join(" "));

            var icon = document.createElement("span");
            icon.className = "project-icon";
            icon.setAttribute("aria-hidden", "true");
            icon.textContent = project.name.replace(/[^A-Za-z]/g, "").slice(0, 2).toUpperCase();

            var main = document.createElement("div");
            main.className = "project-main";
            var title = document.createElement("h2");
            title.className = "project-name";
            title.textContent = project.displayName || project.name;
            var badge = document.createElement("span");
            badge.className = "status status--dev";
            badge.textContent = STATUS_LABELS[project.status] || "Public";
            title.appendChild(badge);
            var desc = document.createElement("p");
            desc.className = "project-desc";
            desc.textContent = project.summary || "Public repository.";
            main.appendChild(title);
            main.appendChild(desc);
            if (project.language) {
              var tags = document.createElement("div");
              tags.className = "project-tags";
              var tag = document.createElement("span");
              tag.className = "tag";
              tag.textContent = project.language;
              tags.appendChild(tag);
              main.appendChild(tags);
            }

            var links = document.createElement("div");
            links.className = "project-links";
            var source = document.createElement("a");
            source.href = project.htmlUrl;
            source.rel = "noopener";
            source.textContent = "Source";
            links.appendChild(source);

            row.appendChild(icon);
            row.appendChild(main);
            row.appendChild(links);
            catalogue.appendChild(row);
            rows.push(row);
            added += 1;
          });
          if (added) applyFilters();
        })
        .catch(function () { /* the curated catalogue stands on its own */ });
    }
  }

  /* ---------- Live project status ----------
     Version labels come from data/projects.json, which the scheduled sync
     rebuilds from GitHub releases and package.json. The markup keeps a plain
     fallback so the page still reads correctly without JavaScript. */

  (function () {
    var KEYS = ["phase", "release", "source", "date", "badge", "current", "release-state"];
    var selector = KEYS.map(function (key) { return "[data-live-" + key + "]"; }).join(",");
    var targets = document.querySelectorAll(selector);
    if (!targets.length) return;

    function minorVersion(project) {
      var value = project.sourceVersion || (project.release && project.release.tag) || "";
      var match = /^v?(\d+)\.(\d+)/.exec(String(value));
      return match ? match[1] + "." + match[2] : "";
    }

    function monthYear(iso) {
      if (!iso) return "";
      var date = new Date(iso);
      if (isNaN(date.getTime())) return "";
      return date.toLocaleString("en-GB", { month: "long", year: "numeric" });
    }

    function read(project) {
      var release = project.release || null;
      var phaseLabel = STATUS_LABELS[project.status] || "";
      var phaseWord = phaseLabel.toLowerCase();
      var minor = minorVersion(project);
      var current = [project.displayName || project.name, minor, phaseWord === "beta" || phaseWord === "alpha" ? phaseWord : ""]
        .filter(Boolean)
        .join(" ");
      return {
        phase: phaseLabel,
        release: release ? release.tag : "",
        source: project.sourceVersion || "",
        date: monthYear(release ? release.publishedAt : project.pushedAt),
        badge: release && phaseLabel ? phaseLabel + " \u00b7 " + release.tag : phaseLabel,
        current: current,
        "release-state": release ? (release.prerelease ? "a pre-release" : "a release") : "",
      };
    }

    loadProjects().then(function (data) {
      if (!data || !Array.isArray(data.projects)) return;
      var byName = {};
      data.projects.forEach(function (project) {
        if (project && project.name) byName[project.name] = project;
      });
      targets.forEach(function (el) {
        KEYS.forEach(function (key) {
          var name = el.getAttribute("data-live-" + key);
          if (!name || !byName[name]) return;
          var value = read(byName[name])[key];
          if (value) el.textContent = value;
        });
      });
    });
  })();

  /* ---------- Copy email ---------- */

  document.querySelectorAll("[data-copy]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var value = btn.getAttribute("data-copy");
      var label = btn.querySelector("[data-copy-label]");
      var original = label ? label.textContent : "";
      var done = function () {
        if (label) label.textContent = "Copied";
        btn.classList.add("is-copied");
        window.setTimeout(function () {
          if (label) label.textContent = original;
          btn.classList.remove("is-copied");
        }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(value).then(done, function () { window.location.href = "mailto:" + value; });
      } else {
        window.location.href = "mailto:" + value;
      }
    });
  });

  /* ---------- Print ---------- */

  document.querySelectorAll("[data-print]").forEach(function (btn) {
    btn.addEventListener("click", function () { window.print(); });
  });

  /* ---------- Year ---------- */

  document.querySelectorAll("[data-year]").forEach(function (el) {
    el.textContent = String(new Date().getFullYear());
  });
})();
