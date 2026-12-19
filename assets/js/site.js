/* Sheikh Tawsif Bin Aftab — portfolio behaviour.
   No dependencies. Everything degrades without JavaScript. */
(function () {
  "use strict";

  var root = document.documentElement;
  var THEME_KEY = "portfolio-theme";
  var THEMES = ["auto", "light", "dark", "amoled"];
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

  var themeQuery = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

  function systemDark() {
    return !!(themeQuery && themeQuery.matches);
  }

  function themeColor(theme) {
    return theme === "light" ? "#ffffff" : theme === "amoled" ? "#000000" : "#101216";
  }

  function resolveTheme(choice) {
    return choice === "auto" ? (systemDark() ? "amoled" : "light") : choice;
  }

  function storedThemeChoice() {
    try {
      var saved = localStorage.getItem(THEME_KEY);
      if (THEMES.indexOf(saved) !== -1) return saved;
    } catch (err) { /* storage blocked: follow the system preference */ }
    return "auto";
  }

  function applyTheme(choice) {
    var theme = resolveTheme(choice);
    root.setAttribute("data-theme", theme);
    root.setAttribute("data-theme-choice", choice);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", themeColor(theme));

    var trigger = document.querySelector("[data-theme-trigger]");
    if (trigger) {
      var label = choice === "auto" ? "Auto" : choice === "light" ? "Light" : choice === "dark" ? "Dark" : "AMOLED";
      var icon = choice === "auto" ? (theme === "amoled" ? "i-contrast" : theme === "dark" ? "i-moon" : "i-sun") : choice === "light" ? "i-sun" : choice === "dark" ? "i-moon" : "i-contrast";
      var labelEl = trigger.querySelector("[data-theme-label]");
      if (labelEl) labelEl.textContent = label;
      var use = trigger.querySelector("[data-theme-trigger-icon]");
      if (use) use.setAttribute("href", "/assets/icons/sprite.svg#" + icon);
      trigger.setAttribute("aria-label", "Colour theme: " + label + (choice === "auto" ? ", currently " + (theme === "amoled" ? "AMOLED" : "Light") : ""));
    }
    document.querySelectorAll("[data-theme-option]").forEach(function (option) {
      option.setAttribute("aria-checked", String(option.getAttribute("data-theme-option") === choice));
    });
    var note = document.querySelector("[data-auto-note]");
    if (note) note.textContent = theme === "amoled" ? "AMOLED" : "Light";
  }

  var themeSwitch = document.querySelector("[data-theme-switch]");
  var themeTrigger = themeSwitch ? themeSwitch.querySelector("[data-theme-trigger]") : null;
  var themeMenu = themeSwitch ? themeSwitch.querySelector(".theme-list") : null;
  var themeOptions = themeSwitch ? Array.prototype.slice.call(themeSwitch.querySelectorAll("[data-theme-option]")) : [];
  var themeChoice = root.getAttribute("data-theme-choice");
  if (THEMES.indexOf(themeChoice) === -1) themeChoice = storedThemeChoice();

  function setThemeMenu(open, focusTarget) {
    if (!themeTrigger || !themeMenu) return;
    themeTrigger.setAttribute("aria-expanded", String(open));
    themeMenu.hidden = !open;
    if (!open) return;
    var target = focusTarget || themeMenu.querySelector('[aria-checked="true"]') || themeOptions[0];
    if (target) target.focus();
  }

  if (themeSwitch && themeTrigger && themeMenu) {
    themeSwitch.classList.add("is-ready");

    themeTrigger.addEventListener("click", function () {
      setThemeMenu(themeMenu.hidden);
    });

    themeTrigger.addEventListener("keydown", function (event) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        setThemeMenu(true);
      }
    });

    themeOptions.forEach(function (option, index) {
      option.addEventListener("click", function () {
        themeChoice = option.getAttribute("data-theme-option");
        applyTheme(themeChoice);
        if (themeChoice === "auto") {
          try { localStorage.removeItem(THEME_KEY); } catch (err) { /* selection stays for this page */ }
        } else {
          try { localStorage.setItem(THEME_KEY, themeChoice); } catch (err) { /* selection stays for this page */ }
        }
        setThemeMenu(false);
        themeTrigger.focus();
      });
      option.addEventListener("keydown", function (event) {
        var nextIndex = null;
        if (event.key === "ArrowDown") nextIndex = (index + 1) % themeOptions.length;
        if (event.key === "ArrowUp") nextIndex = (index - 1 + themeOptions.length) % themeOptions.length;
        if (event.key === "Home") nextIndex = 0;
        if (event.key === "End") nextIndex = themeOptions.length - 1;
        if (nextIndex !== null) {
          event.preventDefault();
          themeOptions[nextIndex].focus();
        }
      });
    });

    document.addEventListener("click", function (event) {
      if (!themeMenu.hidden && !themeSwitch.contains(event.target)) setThemeMenu(false);
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && !themeMenu.hidden) {
        setThemeMenu(false);
        themeTrigger.focus();
      }
    });
  }

  applyTheme(themeChoice);

  if (themeQuery) {
    var onThemeChange = function () {
      if (themeChoice === "auto") applyTheme("auto");
    };
    if (themeQuery.addEventListener) themeQuery.addEventListener("change", onThemeChange);
    else if (themeQuery.addListener) themeQuery.addListener(onThemeChange);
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

  /* ---------- Project screenshot hover slider + fullscreen gallery ---------- */

  (function () {
    var plates = Array.prototype.slice.call(document.querySelectorAll("[data-slider-plate]"));
    if (!plates.length) return;
    var lightbox = document.querySelector("[data-lightbox]");
    plates.forEach(function (plate) { initSliderPlate(plate, lightbox); });

    function initSliderPlate(plate, lightbox) {
    var slider = plate.querySelector("[data-slider]");
    var scroller = plate.querySelector("[data-slider-scroller]");
    var track = plate.querySelector("[data-slider-track]");
    var allSlides = track ? Array.prototype.slice.call(track.querySelectorAll(".shot-slide")) : [];
    var backdropLayers = Array.prototype.slice.call(plate.querySelectorAll(".shot-slider-bg"));
    var dotsWrap = plate.querySelector("[data-slider-dots]");
    var prevBtn = plate.querySelector("[data-slider-prev]");
    var nextBtn = plate.querySelector("[data-slider-next]");
    var expandBtn = plate.querySelector("[data-slider-expand]");
    var countEl = plate.querySelector("[data-slider-count]");
    var liveEl = plate.querySelector("[data-slider-live]");
    var ui = plate.querySelector(".shot-slider-ui");
    var noun = plate.getAttribute("data-slider-noun") || "Screenshot";
    var fixedOrientation = plate.getAttribute("data-slider-orientation") || "";
    var noLightbox = plate.hasAttribute("data-slider-nolightbox");
    if (!slider || !scroller || !track || !allSlides.length) return;
    var always = plate.hasAttribute("data-slider-always");

    var reduceQuery = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
    var narrowQuery = window.matchMedia ? window.matchMedia("(max-width: 900px)") : { matches: false };

    function slideOrientation(slide) {
      var explicit = slide.getAttribute("data-orientation");
      if (explicit) return explicit;
      var img = slide.querySelector("img");
      return img && img.naturalHeight > img.naturalWidth ? "portrait" : "landscape";
    }

    var slides = [];
    var count = 0;
    var orientation = fixedOrientation || (narrowQuery.matches ? "portrait" : "landscape");
    var index = 0;
    var activeBackdrop = 0;
    var isOpen = false;
    var isDragging = false;
    var dragStartX = 0;
    var dragStartLeft = 0;
    var dragMoved = false;
    var suppressClick = false;
    var lastPointerType = "";
    var lastTouchAt = -10000;
    var keyboardActive = false;
    var focusGuard = false;
    var timer = null;
    var holdTimer = null;
    var scrollLockUntil = 0;
    var scrollFrame = null;
    var dots = [];
    var AUTOPLAY_MS = Number(plate.getAttribute("data-slider-interval")) || 2800;
    var logoHost = plate.querySelector("[data-logo-anim]");
    var logoMarkup = logoHost ? logoHost.innerHTML : "";

    function replayLogo() {
      if (!logoHost || !logoMarkup) return;
      logoHost.innerHTML = logoMarkup;
    }

    function pad(n) { return n < 10 ? "0" + n : String(n); }

    function slideLabel(slide) {
      if (!slide) return "";
      var img = slide.querySelector("img");
      if (img && img.getAttribute("alt")) return img.getAttribute("alt");
      return slide.getAttribute("data-label") || "";
    }

    function slideSrc(i) {
      var img = slides[i] ? slides[i].querySelector("img") : null;
      return img ? img.getAttribute("src") : "";
    }

    function scaleLiveSlides() {
      slides.forEach(function (slide) {
        if (slide.hidden) return;
        var frame = slide.querySelector(".shot-live-frame");
        var canvas = frame ? frame.querySelector(".poster-canvas") : null;
        if (!frame || !canvas) return;
        var cs = window.getComputedStyle(slide);
        var padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
        var padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
        var availW = slide.clientWidth - padX;
        var availH = slide.clientHeight - padY;
        if (availW <= 0 || availH <= 0) return;
        var baseW = canvas.offsetWidth || 1;
        var baseH = canvas.offsetHeight || 1;
        var scale = Math.min(availW / baseW, availH / baseH);
        frame.style.width = Math.round(baseW * scale) + "px";
        frame.style.height = Math.round(baseH * scale) + "px";
        canvas.style.transform = "scale(" + scale + ")";
      });
    }

    function setBackdrop(i, instant) {
      if (!backdropLayers.length) return;
      var src = slideSrc(i);
      if (!src) return;
      if (!backdropLayers[0].getAttribute("data-src")) {
        backdropLayers[0].style.backgroundImage = 'url("' + src + '")';
        backdropLayers[0].setAttribute("data-src", src);
        backdropLayers[0].classList.add("is-visible");
        activeBackdrop = 0;
        return;
      }
      if (backdropLayers[activeBackdrop].getAttribute("data-src") === src) return;
      var nextIndex = activeBackdrop === 0 ? 1 : 0;
      var nextLayer = backdropLayers[nextIndex];
      nextLayer.style.backgroundImage = 'url("' + src + '")';
      nextLayer.setAttribute("data-src", src);
      if (instant) {
        nextLayer.style.transition = "none";
        backdropLayers[activeBackdrop].style.transition = "none";
      }
      nextLayer.classList.add("is-visible");
      backdropLayers[activeBackdrop].classList.remove("is-visible");
      if (instant) {
        var clear = function () {
          nextLayer.style.transition = "";
          backdropLayers[activeBackdrop === 0 ? 1 : 0].style.transition = "";
        };
        window.setTimeout(clear, 30);
      }
      activeBackdrop = nextIndex;
    }

    function applyActive(i, speak) {
      slides.forEach(function (slide, n) {
        slide.classList.toggle("is-active", n === i);
      });
      dots.forEach(function (dot, n) {
        dot.setAttribute("aria-current", n === i ? "true" : "false");
      });
      if (countEl) countEl.textContent = pad(i + 1) + " / " + pad(count);
      setBackdrop(i, false);
      if (speak && liveEl) {
        var label = slideLabel(slides[i]);
        liveEl.textContent = noun + " " + (i + 1) + " of " + count + (label ? ": " + label : "");
      }
    }

    function setScroll(left, smooth) {
      var motion = smooth && !reduceQuery.matches;
      if (motion && scroller.scrollTo) {
        scroller.scrollTo({ left: left, behavior: "smooth" });
        scrollLockUntil = performance.now() + 760;
      } else {
        var previous = scroller.style.scrollBehavior;
        scroller.style.scrollBehavior = "auto";
        scroller.scrollLeft = left;
        scroller.style.scrollBehavior = previous;
        scrollLockUntil = 0;
      }
    }

    function goTo(i, smooth, speak) {
      if (!count) return;
      index = ((i % count) + count) % count;
      applyActive(index, speak);
      setScroll(index * scroller.clientWidth, smooth);
    }

    function clearTimer() {
      if (timer) { window.clearTimeout(timer); timer = null; }
      if (holdTimer) { window.clearTimeout(holdTimer); holdTimer = null; }
    }

    function keyboardFocusInside() {
      return keyboardActive && plate.contains(document.activeElement);
    }

    function canAuto() {
      return isOpen && !reduceQuery.matches && !isDragging && !document.hidden && !keyboardFocusInside();
    }

    function scheduleAuto(delay) {
      if (timer) { window.clearTimeout(timer); timer = null; }
      if (!canAuto()) return;
      timer = window.setTimeout(function () {
        timer = null;
        if (!canAuto()) return;
        goTo(index + 1, true, false);
        scheduleAuto(AUTOPLAY_MS);
      }, typeof delay === "number" ? delay : AUTOPLAY_MS);
    }

    function holdAuto(resumeDelay) {
      if (timer) { window.clearTimeout(timer); timer = null; }
      if (!canAuto()) return;
      if (holdTimer) window.clearTimeout(holdTimer);
      holdTimer = window.setTimeout(function () {
        holdTimer = null;
        scheduleAuto();
      }, resumeDelay || 2400);
    }

    function warmImages() {
      slides.forEach(function (slide) {
        var img = slide.querySelector("img");
        if (img && img.loading !== "eager") img.loading = "eager";
      });
    }

    function buildDots() {
      if (!dotsWrap) return;
      while (dotsWrap.firstChild) dotsWrap.removeChild(dotsWrap.firstChild);
      dots = [];
      slides.forEach(function (slide, i) {
        var label = slideLabel(slide);
        var dot = document.createElement("button");
        dot.type = "button";
        dot.className = "shot-dot";
        dot.setAttribute("aria-label", label ? "Show " + noun.toLowerCase() + " " + (i + 1) + " of " + count + ": " + label : "Show " + noun.toLowerCase() + " " + (i + 1) + " of " + count);
        dot.setAttribute("aria-current", i === 0 ? "true" : "false");
        dot.addEventListener("click", function (event) {
          event.stopPropagation();
          goTo(i, true, true);
          holdAuto(2600);
        });
        dotsWrap.appendChild(dot);
        dots.push(dot);
      });
    }

    function resetSlider() {
      index = 0;
      scrollLockUntil = 0;
      backdropLayers.forEach(function (layer, i) {
        layer.classList.remove("is-visible");
        layer.style.backgroundImage = "";
        layer.removeAttribute("data-src");
        if (i > 0) layer.style.transition = "";
      });
      activeBackdrop = 0;
      if (count) {
        applyActive(0, false);
        setScroll(0, false);
      }
    }

    function setOrientation(next, restart) {
      orientation = next;
      allSlides.forEach(function (slide) {
        slide.hidden = slideOrientation(slide) !== orientation;
        slide.classList.remove("is-active");
      });
      slides = allSlides.filter(function (slide) { return !slide.hidden; });
      count = slides.length;
      buildDots();
      clearTimer();
      resetSlider();
      scaleLiveSlides();
      if (restart && isOpen) {
        warmImages();
        scheduleAuto(AUTOPLAY_MS);
      }
    }

    function open() {
      if (isOpen) return;
      isOpen = true;
      plate.classList.add("is-previewing");
      slider.setAttribute("aria-hidden", "false");
      warmImages();
      resetSlider();
      scheduleAuto(AUTOPLAY_MS);
    }

    function close() {
      if (!isOpen || always) return;
      isOpen = false;
      plate.classList.remove("is-previewing");
      replayLogo();
      slider.setAttribute("aria-hidden", "true");
      clearTimer();
      isDragging = false;
      suppressClick = false;
      scroller.classList.remove("is-dragging");
      plate.classList.remove("is-dragging");
      scroller.style.scrollBehavior = "";
      scroller.style.scrollSnapType = "";
      window.setTimeout(function () {
        if (!isOpen && liveEl) liveEl.textContent = "";
      }, 300);
    }

    if (prevBtn) prevBtn.addEventListener("click", function (event) {
      event.stopPropagation();
      goTo(index - 1, true, true);
      holdAuto(2600);
    });
    if (nextBtn) nextBtn.addEventListener("click", function (event) {
      event.stopPropagation();
      goTo(index + 1, true, true);
      holdAuto(2600);
    });
    if (expandBtn && !noLightbox) expandBtn.addEventListener("click", function (event) {
      event.stopPropagation();
      openLightbox(orientation, index);
    });

    document.addEventListener("keydown", function () { keyboardActive = true; }, true);
    document.addEventListener("pointerdown", function (event) {
      keyboardActive = false;
      if (event.pointerType === "touch" || event.pointerType === "pen") lastTouchAt = performance.now();
    }, true);

    // Tapping or clicking outside an open home-plate preview closes it back to the logo.
    document.addEventListener("pointerdown", function (event) {
      if (always || !isOpen) return;
      if (plate.contains(event.target)) return;
      if (lightbox && lightbox.contains(event.target)) return;
      close();
    }, true);

    plate.addEventListener("pointerdown", function (event) {
      lastPointerType = event.pointerType || "";
    }, true);

    function recentTouch() {
      return performance.now() - lastTouchAt < 900;
    }

    plate.addEventListener("pointerenter", function (event) {
      if (event.pointerType !== "mouse") return;
      if (recentTouch()) return;
      if (always) { clearTimer(); return; }
      open();
    });

    plate.addEventListener("pointerleave", function (event) {
      if (event.pointerType !== "mouse") return;
      if (recentTouch()) return;
      if (isDragging) return;
      if (keyboardActive && plate.contains(document.activeElement)) return;
      if (always) { scheduleAuto(); return; }
      close();
    });

    plate.addEventListener("focusin", function () {
      if (focusGuard) return;
      if (keyboardActive) open();
    });

    plate.addEventListener("focusout", function (event) {
      var next = event.relatedTarget;
      if (next && plate.contains(next)) return;
      if (!plate.matches(":hover")) close();
    });

    plate.addEventListener("click", function (event) {
      if (event.target.closest("button, a")) return;
      if (suppressClick) { suppressClick = false; return; }
      var inScroller = !!(event.target.closest && event.target.closest("[data-slider-scroller]"));
      if (lastPointerType === "touch" || lastPointerType === "pen") {
        if (!isOpen) open();
        else if (inScroller) openLightbox(orientation, index);
        lastPointerType = "";
        return;
      }
      if (isOpen && inScroller) openLightbox(orientation, index);
    });

    plate.addEventListener("keydown", function (event) {
      if (!isOpen) return;
      if (event.target.closest && event.target.closest("button")) return;
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openLightbox(orientation, index);
        return;
      }
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        event.stopPropagation();
        goTo(index + (event.key === "ArrowRight" ? 1 : -1), true, true);
        holdAuto(2600);
      } else if (event.key === "Home" || event.key === "End") {
        event.preventDefault();
        event.stopPropagation();
        goTo(event.key === "Home" ? 0 : count - 1, true, true);
        holdAuto(2600);
      }
    });

    if (ui) {
      ui.addEventListener("pointerenter", function (event) {
        if (event.pointerType !== "mouse") return;
        if (timer) { window.clearTimeout(timer); timer = null; }
      });
      ui.addEventListener("pointerleave", function (event) {
        if (event.pointerType !== "mouse") return;
        scheduleAuto();
      });
    }

    scroller.addEventListener("scroll", function () {
      if (scrollFrame) return;
      scrollFrame = window.requestAnimationFrame(function () {
        scrollFrame = null;
        if (!isOpen) return;
        if (performance.now() < scrollLockUntil) return;
        var width = scroller.clientWidth;
        if (!width) return;
        var nearest = Math.max(0, Math.min(count - 1, Math.round(scroller.scrollLeft / width)));
        if (nearest !== index) {
          index = nearest;
          applyActive(index, false);
        }
      });
    }, { passive: true });

    scroller.addEventListener("pointerdown", function (event) {
      if (event.pointerType === "touch" || (event.button !== undefined && event.button !== 0)) {
        holdAuto(2600);
        return;
      }
      isDragging = true;
      dragMoved = false;
      dragStartX = event.clientX;
      dragStartLeft = scroller.scrollLeft;
      scrollLockUntil = 0;
      scroller.style.scrollBehavior = "auto";
      scroller.style.scrollSnapType = "none";
      scroller.classList.add("is-dragging");
      plate.classList.add("is-dragging");
      if (scroller.setPointerCapture) {
        try { scroller.setPointerCapture(event.pointerId); } catch (err) { /* drag still works without capture */ }
      }
      clearTimer();
    });

    scroller.addEventListener("pointermove", function (event) {
      if (!isDragging) return;
      var dx = event.clientX - dragStartX;
      if (Math.abs(dx) > 3) dragMoved = true;
      scroller.scrollLeft = dragStartLeft - dx;
    });

    function endDrag(event) {
      if (!isDragging) return;
      isDragging = false;
      scroller.classList.remove("is-dragging");
      plate.classList.remove("is-dragging");
      if (event && scroller.releasePointerCapture && event.pointerId != null) {
        try { scroller.releasePointerCapture(event.pointerId); } catch (err) { /* ignore */ }
      }
      var width = scroller.clientWidth;
      var nearest = width ? Math.max(0, Math.min(count - 1, Math.round(scroller.scrollLeft / width))) : index;
      scroller.style.scrollBehavior = "";
      scroller.style.scrollSnapType = "";
      goTo(nearest, true, true);
      if (dragMoved) {
        suppressClick = true;
        window.setTimeout(function () { suppressClick = false; }, 0);
      }
      if (event && event.pointerType === "mouse" && !plate.matches(":hover")) {
        close();
        return;
      }
      holdAuto(2600);
    }

    scroller.addEventListener("pointerup", endDrag);
    scroller.addEventListener("pointercancel", endDrag);

    scroller.addEventListener("wheel", function () {
      holdAuto(2600);
    }, { passive: true });

    document.addEventListener("pointerdown", function (event) {
      if (!isOpen || plate.contains(event.target)) return;
      if (event.pointerType && event.pointerType !== "mouse") close();
      else if (!plate.matches(":hover")) close();
    });

    document.addEventListener("keydown", function (event) {
      if (event.key !== "Escape" || !isOpen) return;
      if (plate.contains(document.activeElement)) {
        focusGuard = true;
        if (document.activeElement !== plate) plate.focus({ preventScroll: true });
        focusGuard = false;
      }
      close();
    });

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        if (timer) { window.clearTimeout(timer); timer = null; }
      } else if (isOpen) {
        scheduleAuto();
      }
    });

    function onMotionChange() {
      if (reduceQuery.matches) {
        clearTimer();
        if (count) setScroll(index * scroller.clientWidth, false);
      } else if (isOpen) {
        scheduleAuto();
      }
    }
    if (reduceQuery.addEventListener) reduceQuery.addEventListener("change", onMotionChange);
    else if (reduceQuery.addListener) reduceQuery.addListener(onMotionChange);

    function onNarrowChange() {
      if (fixedOrientation) return;
      var next = narrowQuery.matches ? "portrait" : "landscape";
      if (next !== orientation) setOrientation(next, true);
    }
    if (narrowQuery.addEventListener) narrowQuery.addEventListener("change", onNarrowChange);
    else if (narrowQuery.addListener) narrowQuery.addListener(onNarrowChange);

    if ("ResizeObserver" in window) {
      var resizeObserver = new ResizeObserver(function () {
        scaleLiveSlides();
        if (!isOpen) return;
        var previous = scroller.style.scrollBehavior;
        scroller.style.scrollBehavior = "auto";
        scroller.scrollLeft = index * scroller.clientWidth;
        scroller.style.scrollBehavior = previous;
      });
      resizeObserver.observe(scroller);
    }

    /* ---------- Fullscreen screenshot gallery ---------- */

    var lbRoot = (!noLightbox && lightbox) ? lightbox : null;
    var lbScroller = lbRoot ? lbRoot.querySelector("[data-lightbox-scroller]") : null;
    var lbTrack = lbRoot ? lbRoot.querySelector("[data-lightbox-track]") : null;
    var lbTabs = lbRoot ? Array.prototype.slice.call(lbRoot.querySelectorAll("[data-lightbox-tab]")) : [];
    var lbClose = lbRoot ? lbRoot.querySelector("[data-lightbox-close]") : null;
    var lbPrev = lbRoot ? lbRoot.querySelector("[data-lightbox-prev]") : null;
    var lbNext = lbRoot ? lbRoot.querySelector("[data-lightbox-next]") : null;
    var lbCount = lbRoot ? lbRoot.querySelector("[data-lightbox-count]") : null;
    var lbLive = lbRoot ? lbRoot.querySelector("[data-lightbox-live]") : null;

    var galleryItems = allSlides.map(function (slide) {
      var img = slide.querySelector("img");
      return {
        src: img ? img.getAttribute("src") : "",
        alt: img ? (img.getAttribute("alt") || "") : "",
        width: img ? img.getAttribute("width") : null,
        height: img ? img.getAttribute("height") : null,
        orientation: slideOrientation(slide)
      };
    });
    var galleryGroups = null;
    var lightboxOpen = false;
    var lbOrientation = orientation;
    var lbItems = [];
    var lbCloseTimer = null;
    var lbDragging = false;
    var lbDragStartX = 0;
    var lbDragStartLeft = 0;
    var lbScrollFrame = null;
    var lbLastFocus = null;
    var lbTapX = null;
    var lbTapY = null;

    function ensureGroups() {
      if (galleryGroups) return;
      galleryGroups = {};
      ["landscape", "portrait"].forEach(function (groupOrientation) {
        galleryGroups[groupOrientation] = galleryItems
          .filter(function (item) { return item.orientation === groupOrientation; })
          .map(function (item) {
            var fig = document.createElement("figure");
            fig.className = "shot-lightbox-slide";
            fig.setAttribute("data-lightbox-slide", "");
            var img = document.createElement("img");
            img.src = item.src;
            img.alt = item.alt;
            if (item.width) img.width = item.width;
            if (item.height) img.height = item.height;
            img.loading = "eager";
            img.decoding = "async";
            img.draggable = false;
            fig.appendChild(img);
            return fig;
          });
      });
    }

    function lbUpdateTabs() {
      lbTabs.forEach(function (tab) {
        var tabOrientation = tab.getAttribute("data-lightbox-tab");
        var active = tabOrientation === lbOrientation;
        tab.setAttribute("aria-pressed", String(active));
        var countSpan = tab.querySelector("span");
        if (countSpan && galleryGroups && galleryGroups[tabOrientation]) {
          countSpan.textContent = String(galleryGroups[tabOrientation].length);
        }
      });
    }

    function lbUpdateNav() {
      if (!lbScroller) return;
      var max = lbScroller.scrollWidth - lbScroller.clientWidth;
      if (lbPrev) lbPrev.disabled = lbScroller.scrollLeft <= 1;
      if (lbNext) lbNext.disabled = max <= 1 || lbScroller.scrollLeft >= max - 1;
    }

    function lbScrollTo(left, smooth) {
      if (!lbScroller) return;
      var max = Math.max(0, lbScroller.scrollWidth - lbScroller.clientWidth);
      var target = Math.max(0, Math.min(max, left));
      if (smooth && !reduceQuery.matches && lbScroller.scrollTo) {
        lbScroller.scrollTo({ left: target, behavior: "smooth" });
      } else {
        var previous = lbScroller.style.scrollBehavior;
        lbScroller.style.scrollBehavior = "auto";
        lbScroller.scrollLeft = target;
        lbScroller.style.scrollBehavior = previous;
      }
    }

    function lbScrollToSlide(i, smooth) {
      var slide = lbItems[i];
      if (!slide || !lbScroller) return;
      var slideRect = slide.getBoundingClientRect();
      var scrollerRect = lbScroller.getBoundingClientRect();
      var paddingLeft = parseFloat(window.getComputedStyle(lbTrack).paddingLeft) || 0;
      var target = lbScroller.scrollLeft + (slideRect.left - scrollerRect.left) - paddingLeft;
      lbScrollTo(target, smooth);
    }

    function lbCardStep(direction) {
      if (!lbScroller || !lbItems.length) return;
      var gap = parseFloat(window.getComputedStyle(lbTrack).columnGap) || 0;
      var width = lbItems[0].getBoundingClientRect().width || 1;
      lbScrollTo(lbScroller.scrollLeft + direction * (width + gap), true);
    }

    function renderLightbox(nextOrientation, startIndex) {
      if (!lightbox || !lbScroller || !lbTrack) return;
      ensureGroups();
      if (!galleryGroups[nextOrientation] || !galleryGroups[nextOrientation].length) {
        nextOrientation = "landscape";
      }
      lbOrientation = nextOrientation;
      lbItems = galleryGroups[lbOrientation];
      while (lbTrack.firstChild) lbTrack.removeChild(lbTrack.firstChild);
      lbItems.forEach(function (fig) { lbTrack.appendChild(fig); });
      lbUpdateTabs();
      if (lbCount) {
        lbCount.textContent = lbItems.length + " " + lbOrientation + (lbItems.length === 1 ? " view" : " views");
      }
      lbScroller.setAttribute("aria-label", "Norfold " + lbOrientation + " screenshots, " + lbItems.length + " side by side");
      var previous = lbScroller.style.scrollBehavior;
      lbScroller.style.scrollBehavior = "auto";
      lbScroller.scrollLeft = 0;
      lbScroller.style.scrollBehavior = previous;
      var target = typeof startIndex === "number" ? startIndex : 0;
      target = Math.max(0, Math.min(lbItems.length - 1, target));
      window.requestAnimationFrame(function () {
        if (!lightboxOpen) return;
        lbScrollToSlide(target, false);
        lbUpdateNav();
      });
      if (lbLive) lbLive.textContent = "Showing " + lbItems.length + " " + lbOrientation + " screenshots";
      lbUpdateNav();
    }

    function openLightbox(nextOrientation, startIndex) {
      if (!lightbox || !lbScroller || !lbTrack || lightboxOpen) return;
      ensureGroups();
      lbLastFocus = plate;
      if (always) clearTimer(); else close();
      lightboxOpen = true;
      lbOrientation = nextOrientation;
      if (lbCloseTimer) { window.clearTimeout(lbCloseTimer); lbCloseTimer = null; }
      if (lbLive) lbLive.textContent = "";
      lightbox.hidden = false;
      document.documentElement.classList.add("is-shot-lightbox-open");
      renderLightbox(lbOrientation, startIndex);
      void lightbox.offsetWidth;
      window.requestAnimationFrame(function () {
        if (lightboxOpen) lightbox.classList.add("is-open");
      });
      if (lbClose) lbClose.focus({ preventScroll: true });
      else lbScroller.focus({ preventScroll: true });
    }

    function closeLightbox() {
      if (!lightbox || !lightboxOpen) return;
      lightboxOpen = false;
      lightbox.classList.remove("is-open");
      lbDragging = false;
      if (lbScroller) lbScroller.classList.remove("is-dragging");
      var delay = reduceQuery.matches ? 0 : 260;
      if (lbCloseTimer) window.clearTimeout(lbCloseTimer);
      lbCloseTimer = window.setTimeout(function () {
        lbCloseTimer = null;
        if (lightboxOpen) return;
        lightbox.hidden = true;
        document.documentElement.classList.remove("is-shot-lightbox-open");
        if (lbLive) lbLive.textContent = "";
      }, delay);
      var focusTarget = lbLastFocus || plate;
      focusGuard = true;
      if (focusTarget && focusTarget.focus) focusTarget.focus({ preventScroll: true });
      focusGuard = false;
      lbLastFocus = null;
      if (always && isOpen) scheduleAuto();
    }

    function lbTrapFocus(event) {
      if (!lightbox) return;
      var focusables = Array.prototype.slice.call(
        lightbox.querySelectorAll('button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
      ).filter(function (el) {
        return el.offsetWidth > 0 || el.offsetHeight > 0 || el === document.activeElement;
      });
      if (!focusables.length) return;
      var first = focusables[0];
      var last = focusables[focusables.length - 1];
      var active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || !lightbox.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last) {
        event.preventDefault();
        first.focus();
      }
    }

    if (lbRoot && lbScroller && lbTrack) {
      lbTabs.forEach(function (tab) {
        tab.addEventListener("click", function () {
          if (!lightboxOpen) return;
          var next = tab.getAttribute("data-lightbox-tab");
          if (next === lbOrientation) return;
          renderLightbox(next, 0);
        });
      });

      if (lbClose) lbClose.addEventListener("click", closeLightbox);
      if (lbPrev) lbPrev.addEventListener("click", function () { lbCardStep(-1); });
      if (lbNext) lbNext.addEventListener("click", function () { lbCardStep(1); });

      // Tap or click outside the preview image closes the gallery, like the X button.
      lightbox.addEventListener("pointerdown", function (event) {
        lbTapX = event.clientX;
        lbTapY = event.clientY;
      }, true);
      lightbox.addEventListener("click", function (event) {
        if (!lightboxOpen) return;
        var tapX = lbTapX;
        var tapY = lbTapY;
        lbTapX = null;
        lbTapY = null;
        if (event.target.closest && event.target.closest("button, a")) return;
        if (tapX != null && (Math.abs(event.clientX - tapX) > 8 || Math.abs(event.clientY - tapY) > 8)) return;
        var onImage = Array.prototype.some.call(lightbox.querySelectorAll(".shot-lightbox-slide img"), function (img) {
          var rect = img.getBoundingClientRect();
          return event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
        });
        if (!onImage) closeLightbox();
      });

      lbScroller.addEventListener("scroll", function () {
        if (lbScrollFrame) return;
        lbScrollFrame = window.requestAnimationFrame(function () {
          lbScrollFrame = null;
          if (lightboxOpen) lbUpdateNav();
        });
      }, { passive: true });

      lbScroller.addEventListener("wheel", function (event) {
        if (!lightboxOpen) return;
        if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
        var max = lbScroller.scrollWidth - lbScroller.clientWidth;
        if (max <= 0) return;
        var delta = event.deltaY;
        if (event.deltaMode === 1) delta *= 16;
        lbScroller.scrollLeft += delta;
        event.preventDefault();
      }, { passive: false });

      lbScroller.addEventListener("pointerdown", function (event) {
        if (event.pointerType === "touch" || (event.button !== undefined && event.button !== 0)) return;
        lbDragging = true;
        lbDragStartX = event.clientX;
        lbDragStartLeft = lbScroller.scrollLeft;
        lbScroller.classList.add("is-dragging");
        if (lbScroller.setPointerCapture) {
          try { lbScroller.setPointerCapture(event.pointerId); } catch (err) { /* drag still works without capture */ }
        }
      });
      lbScroller.addEventListener("pointermove", function (event) {
        if (!lbDragging) return;
        lbScroller.scrollLeft = lbDragStartLeft - (event.clientX - lbDragStartX);
      });
      function lbEndDrag(event) {
        if (!lbDragging) return;
        lbDragging = false;
        lbScroller.classList.remove("is-dragging");
        if (event && lbScroller.releasePointerCapture && event.pointerId != null) {
          try { lbScroller.releasePointerCapture(event.pointerId); } catch (err) { /* ignore */ }
        }
        lbUpdateNav();
      }
      lbScroller.addEventListener("pointerup", lbEndDrag);
      lbScroller.addEventListener("pointercancel", lbEndDrag);

      document.addEventListener("keydown", function (event) {
        if (!lightboxOpen) return;
        if (event.key === "Escape") {
          event.preventDefault();
          closeLightbox();
        } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          lbCardStep(event.key === "ArrowRight" ? 1 : -1);
        } else if (event.key === "Home") {
          event.preventDefault();
          lbScrollTo(0, true);
        } else if (event.key === "End") {
          event.preventDefault();
          lbScrollTo(lbScroller.scrollWidth, true);
        } else if (event.key === "Tab") {
          lbTrapFocus(event);
        }
      });

      window.addEventListener("resize", function () {
        if (lightboxOpen) lbUpdateNav();
      });
    }

    setOrientation(orientation, false);
    if (typeof window.requestAnimationFrame === "function") window.requestAnimationFrame(scaleLiveSlides);
    if (always) open();
    }
  })();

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

  /* ---------- Year ---------- */

  document.querySelectorAll("[data-year]").forEach(function (el) {
    el.textContent = String(new Date().getFullYear());
  });

  /* ---------- Subtle pointer depth on screenshots and figures ---------- */

  (function () {
    var canHover = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!canHover || reduce) return;

    document.querySelectorAll("[data-tilt]").forEach(function (el) {
      var reset = function () {
        el.classList.remove("is-tilting");
        el.style.removeProperty("--tilt-x");
        el.style.removeProperty("--tilt-y");
        el.style.removeProperty("--shift-x");
        el.style.removeProperty("--shift-y");
      };
      el.addEventListener("pointermove", function (event) {
        if (event.pointerType && event.pointerType !== "mouse") return;
        var rect = el.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        var px = (event.clientX - rect.left) / rect.width - 0.5;
        var py = (event.clientY - rect.top) / rect.height - 0.5;
        el.classList.add("is-tilting");
        el.style.setProperty("--tilt-x", (-py * 4).toFixed(2) + "deg");
        el.style.setProperty("--tilt-y", (px * 5).toFixed(2) + "deg");
        el.style.setProperty("--shift-x", (-px * 6).toFixed(1) + "px");
        el.style.setProperty("--shift-y", (-py * 6).toFixed(1) + "px");
      });
      el.addEventListener("pointerleave", reset);
      el.addEventListener("pointercancel", reset);
    });
  })();

  /* ---------- Restrained scroll reveals ---------- */

  (function () {
    if (!("IntersectionObserver" in window)) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var nodes = document.querySelectorAll(".cap, .artifact, .case-figure, .case-body, .about-body, .facts, .opp, .notes-list");
    if (!nodes.length) return;
    root.classList.add("has-reveal");
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-revealed");
        observer.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -6% 0px", threshold: 0.06 });
    nodes.forEach(function (node) {
      node.setAttribute("data-reveal", "");
      observer.observe(node);
    });
  })();
})();
