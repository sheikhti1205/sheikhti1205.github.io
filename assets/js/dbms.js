/* =============================================================
   DBMS case-study demo — interaction layer
   No dependencies. Reads window.DBMS_DATA emitted by build_demo.py.
   ============================================================= */
(function () {
  'use strict';

  var DATA = window.DBMS_DATA;
  if (!DATA || !DATA.tables) return;

  var TABLES = DATA.tables;
  var META = DATA.meta || {};
  var VIEW = DATA.view || { width: 4200, height: 3405 };
  var GROUPS = DATA.groups || {};
  var GROUP_ORDER = ['time', 'climate', 'water', 'land'];
  var VB = { w: VIEW.width, h: VIEW.height };
  var VB_RATIO = VB.w / VB.h;
  var MAX_ZOOM = 5;
  var MIN_VIEW_W = VB.w / MAX_ZOOM;
var MAX_VIEW_W = VB.w * 2.4;
  var LAYOUT = META.layout || {};

  var reducedMotion = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false };

  var GROUP_META = {
    time: {
      label: 'Time keys',
      pad: 1.1,
      blurb: 'Four calendar tables give every observation a consistent grain: year, month, day and fiscal year.'
    },
    climate: {
      label: 'Climate',
      pad: 1.2,
      blurb: 'Station is the hub: 56 stations, seven observation tables, and two time grains.'
    },
    water: {
      label: 'Water',
      pad: 1.45,
      blurb: '417 rivers, 321 river stations and 2,327 water-quality rows connect through three tables.'
    },
    land: {
      label: 'Land, forest & industry',
      pad: 1.12,
      blurb: 'Six tables cover 35 districts, forest area and industry records, linked to four reference tables.'
    }
  };

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function fmt(n) { return Number(n).toLocaleString('en-US'); }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  /* -----------------------------------------------------------
     3. Reveal on scroll
     ----------------------------------------------------------- */
  (function initReveal() {
    var items = $$('.reveal');
    if (!items.length) return;
    if (!('IntersectionObserver' in window) || reducedMotion.matches) {
      items.forEach(function (el) { el.classList.add('is-in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries, observer) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          observer.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
    items.forEach(function (el) { io.observe(el); });
  })();

  /* -----------------------------------------------------------
     4. ERD workbench: map, table popups, compare, tour
     ----------------------------------------------------------- */
  (function initErd() {
    var stage = $('[data-erd-stage]');
    var svg = stage && $('svg.erd', stage);
    if (!stage || !svg) return;

    var workbench = $('.erd-workbench') || (stage && stage.closest ? stage.closest('.erd-workbench') : null);
    var filterPanelsHost = $('[data-filter-panels]');
    var filterChips = $$('.erd-filters [data-group]');
    var zoomReadout = $('[data-zoom-readout]');
    var compareBtn = $('[data-compare-toggle]');
    var comparePanel = $('[data-compare-panel]');
    var compareRange = $('[data-compare-range]');
    var compareOut = $('[data-compare-out]');
    var splitHandle = $('[data-split-handle]');
    var exportLayer = $('[data-export-layer]');
    var exportImg = exportLayer && $('img', exportLayer);
    var pop = $('[data-erd-pop]');
    var hoverCard = $('[data-erd-hover]');

    /* The ERD's own relationship diamonds and their connector lines. */
    var RELS = META.rels || [];
    var tableRels = {};
    RELS.forEach(function (rel) {
      (rel.tables || []).forEach(function (t) {
        if (!tableRels[t]) tableRels[t] = [];
        tableRels[t].push(rel.id);
      });
    });
    var relEls = $$('[data-rel]', svg);
    /* Which side of each relation each table sits on, from the FK direction. */
    var relDir = {};
    RELS.forEach(function (rel) {
      var pair = rel.tables || [];
      if (pair.length !== 2) return;
      var a = pair[0];
      var b = pair[1];
      var aRefsB = (TABLES[a] && TABLES[a].outgoing || []).some(function (fk) { return fk.target === b; });
      var bRefsA = (TABLES[b] && TABLES[b].outgoing || []).some(function (fk) { return fk.target === a; });
      if (aRefsB && !bRefsA) relDir[rel.id] = { child: a, parent: b };
      else if (bRefsA && !aRefsB) relDir[rel.id] = { child: b, parent: a };
    });

    var tour = $('[data-tour]');
    var tourStepEl = $('[data-tour-step]');
    var tourTitleEl = $('[data-tour-title]');
    var tourBodyEl = $('[data-tour-body]');
    var tourPrev = $('[data-tour-prev]');
    var tourNext = $('[data-tour-next]');
    var tourPlay = $('[data-tour-play]');
    var tourPlayLabel = $('[data-tour-play-label]');
    var tourPlayIcon = tourPlay && $('use', tourPlay);
    var tourProgress = $('[data-tour-progress]');

    var tableEls = {};
    $$('.table', svg).forEach(function (el) {
      if (el.getAttribute('data-table')) tableEls[el.getAttribute('data-table')] = el;
    });

    /* Reverse foreign-key list, with the columns involved. */
    var incomingFks = {};
    Object.keys(TABLES).forEach(function (name) {
      (TABLES[name].outgoing || []).forEach(function (fk) {
        if (!incomingFks[fk.target]) incomingFks[fk.target] = [];
        incomingFks[fk.target].push({
          source: name,
          from: fk.from || [],
          to: fk.to || []
        });
      });
    });
    Object.keys(incomingFks).forEach(function (name) {
      incomingFks[name].sort(function (a, b) {
        var bySource = a.source.localeCompare(b.source);
        if (bySource !== 0) return bySource;
        return (a.from || []).join(',').localeCompare((b.from || []).join(','));
      });
    });

    /* State */
    var view = { x: 0, y: 0, w: VB.w, h: VB.h };
    var animId = null;
    var selected = null;
    var hovered = null;
    var activeGroup = 'all';
    var drag = null;
    var pointers = {};
    var pinch = null;
    var suppressClickUntil = 0;

    var compare = false;
    var comparePct = 50;
    var compareShown = 100;
    var compareAnimId = null;
    var compareDrag = null;

    function fullView() {
      return { x: 0, y: 0, w: VB.w, h: VB.h };
    }

    function clampView(v) {
      var w = clamp(v.w, MIN_VIEW_W, MAX_VIEW_W);
      var h = w / VB_RATIO;
      var xMin = Math.min(0, VB.w - w);
      var xMax = Math.max(0, VB.w - w);
      var yMin = Math.min(0, VB.h - h);
      var yMax = Math.max(0, VB.h - h);
      if (selected && pop && !pop.hidden) {
        /* Keep at least a tenth of the map visible while the detail card holds its own strip. */
        var sx = 0.9 * Math.min(w, VB.w);
        var sy = 0.9 * Math.min(h, VB.h);
        xMin -= sx; xMax += sx;
        yMin -= sy; yMax += sy;
      }
      return { x: clamp(v.x, xMin, xMax), y: clamp(v.y, yMin, yMax), w: w, h: h };
    }

    function applyView(v) {
      view = clampView(v);
      var box = view.x.toFixed(2) + ' ' + view.y.toFixed(2) + ' ' + view.w.toFixed(2) + ' ' + view.h.toFixed(2);
      svg.setAttribute('viewBox', box);
      if (zoomReadout) zoomReadout.textContent = Math.round((VB.w / view.w) * 100) + '%';
      updateOverlay();
      positionHover();
    }

    function setView(target, animate, duration) {
      var dest = clampView(target);
      if (animId) { cancelAnimationFrame(animId); animId = null; }
      if (!animate || reducedMotion.matches) {
        applyView(dest);
        return;
      }
      var start = { x: view.x, y: view.y, w: view.w, h: view.h };
      var t0 = null;
      var dur = duration || 520;
      var ease = function (t) { return 1 - Math.pow(1 - t, 3); };

      function frame(now) {
        if (t0 === null) t0 = now;
        var t = Math.min(1, (now - t0) / dur);
        var k = ease(t);
        applyView({
          x: start.x + (dest.x - start.x) * k,
          y: start.y + (dest.y - start.y) * k,
          w: start.w + (dest.w - start.w) * k,
          h: start.h + (dest.h - start.h) * k
        });
        if (t < 1) animId = requestAnimationFrame(frame);
        else { animId = null; applyView(dest); }
      }
      animId = requestAnimationFrame(frame);
    }

    function zoomBy(factor, fx, fy, animate, duration) {
      fx = typeof fx === 'number' ? fx : 0.5;
      fy = typeof fy === 'number' ? fy : 0.5;
      var nw = clamp(view.w / factor, MIN_VIEW_W, VB.w);
      var nh = nw / VB_RATIO;
      var ax = view.x + view.w * fx;
      var ay = view.y + view.h * fy;
      setView({ x: ax - nw * fx, y: ay - nh * fy, w: nw, h: nh }, animate, duration || 200);
    }

    function boundsForTables(names) {
      var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      names.forEach(function (name) {
        var r = LAYOUT[name];
        if (!r) return;
        minX = Math.min(minX, r.x);
        minY = Math.min(minY, r.y);
        maxX = Math.max(maxX, r.x + r.width);
        maxY = Math.max(maxY, r.y + r.height);
      });
      if (!isFinite(minX)) return { x: 0, y: 0, width: VB.w, height: VB.h };
      return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
    }

    function viewForBounds(bounds, pad) {
      pad = pad || 1.35;
      var vw = Math.max(bounds.width * pad, bounds.height * pad * VB_RATIO);
      vw = clamp(vw, MIN_VIEW_W, VB.w);
      var vh = vw / VB_RATIO;
      var cx = bounds.x + bounds.width / 2;
      var cy = bounds.y + bounds.height / 2;
      return clampView({ x: cx - vw / 2, y: cy - vh / 2, w: vw, h: vh });
    }

    function focusForTable(name, duration) {
      var names = [name].concat(relatedList(name));
      var bounds = boundsForTables(names);
      var rb = relationGeometryBounds(tableRels[name] || []);
      if (rb) {
        var padU = 18;
        var gx0 = Math.min(bounds.x, rb.x - padU);
        var gy0 = Math.min(bounds.y, rb.y - padU);
        var gx1 = Math.max(bounds.x + bounds.width, rb.x + rb.width + padU);
        var gy1 = Math.max(bounds.y + bounds.height, rb.y + rb.height + padU);
        bounds = { x: gx0, y: gy0, width: gx1 - gx0, height: gy1 - gy0 };
      }
      var pad = names.length > 5 ? 1.12 : 1.34;
      setView(viewForBand(bounds, pad), duration !== 0, duration || 640);
    }

    function boxGrow(box, x, y) {
      if (!box) return { minX: x, minY: y, maxX: x, maxY: y };
      if (x < box.minX) box.minX = x;
      if (x > box.maxX) box.maxX = x;
      if (y < box.minY) box.minY = y;
      if (y > box.maxY) box.maxY = y;
      return box;
    }

    /* ViewBox bounds of a set of relations: own diamonds, connectors, labels. */
    function relationGeometryBounds(relIds) {
      var wanted = {};
      (relIds || []).forEach(function (id) { wanted[id] = true; });
      if (!relEls.length) return null;
      var rootInv;
      try { rootInv = svg.getScreenCTM().inverse(); } catch (err) { return null; }
      if (!rootInv) return null;
      var box = null;
      relEls.forEach(function (el) {
        var ids = (el.getAttribute('data-rel') || '').split(/\s+/);
        var hit = false;
        for (var i = 0; i < ids.length; i++) if (wanted[ids[i]]) { hit = true; break; }
        if (!hit || !el.getBBox) return;
        var bb, m;
        try {
          bb = el.getBBox();
          m = rootInv.multiply(el.getScreenCTM());
        } catch (err) { return; }
        [[bb.x, bb.y], [bb.x + bb.width, bb.y], [bb.x, bb.y + bb.height], [bb.x + bb.width, bb.y + bb.height]].forEach(function (pt) {
          box = boxGrow(box, m.a * pt[0] + m.c * pt[1] + m.e, m.b * pt[0] + m.d * pt[1] + m.f);
        });
      });
      if (!box) return null;
      return { x: box.minX, y: box.minY, width: box.maxX - box.minX, height: box.maxY - box.minY };
    }

    /* ----- View fitting into the map area left clear by the detail panel ----- */
    function headerInset() {
      var header = document.querySelector('.site-header');
      if (!header) return 0;
      var pos = getComputedStyle(header).position;
      if (pos !== 'sticky' && pos !== 'fixed') return 0;
      return Math.max(0, header.getBoundingClientRect().height);
    }

    function instantScrollToY(y) {
      var root = document.documentElement;
      var prev = root.style.scrollBehavior;
      root.style.scrollBehavior = 'auto';
      window.scrollTo(0, Math.max(0, y));
      root.style.scrollBehavior = prev;
    }

    function ensureStageVisibleForCard() {
      if (!pop || pop.hidden) return;
      var sr = stage.getBoundingClientRect();
      var pr = pop.getBoundingClientRect();
      var topLimit = headerInset() + 8;
      if (isSmallSheet()) {
        if (sr.top < topLimit - 1 || sr.bottom > pr.top - 4) {
          instantScrollToY(window.scrollY + sr.top - topLimit);
        }
      } else if (sr.top < topLimit - 1) {
        instantScrollToY(window.scrollY + sr.top - topLimit);
      }
    }

    function mapBand() {
      var W = stage.clientWidth;
      var H = stage.clientHeight;
      if (!W || !H) return null;
      if (selected && pop && !pop.hidden) {
        if (isSmallSheet()) {
          var sr = stage.getBoundingClientRect();
          var pr = pop.getBoundingClientRect();
          var lo = Math.max(sr.top, 0);
          var hi = Math.min(sr.bottom, pr.top - 8, window.innerHeight);
          if (hi - lo >= 120) {
            return {
              x: 10,
              y: Math.max(0, lo - sr.top) + 8,
              w: Math.max(80, W - 20),
              h: Math.max(60, hi - lo - 16)
            };
          }
          var avail = Math.max(100, pr.top - 8 - sr.top);
          return { x: 10, y: 10, w: Math.max(80, W - 20), h: Math.min(H - 20, avail) };
        }
        var dockW = pop.offsetWidth || 340;
        var left = 14;
        var srect = stage.getBoundingClientRect();
        var topEdge = Math.max(srect.top, headerInset());
        var bottomEdge = Math.min(srect.bottom, window.innerHeight);
        var y0 = clamp(topEdge - srect.top, 0, H);
        var y1 = clamp(bottomEdge - srect.top, 0, H);
        if (y1 - y0 < 160) { y0 = 0; y1 = H; }
        return {
          x: left,
          y: y0 + 14,
          w: Math.max(140, W - dockW - 18 - left),
          h: Math.max(80, y1 - y0 - 28)
        };
      }
      return { x: 12, y: 12, w: Math.max(80, W - 24), h: Math.max(80, H - 24) };
    }

    function viewForBand(bounds, pad) {
      var band = mapBand();
      var W = stage.clientWidth;
      var H = stage.clientHeight;
      if (!band || !W || !H) return viewForBounds(bounds, pad);
      var bw = Math.max(1, bounds.width) * pad;
      var bh = Math.max(1, bounds.height) * pad;
      var s = clamp(Math.min(band.w / bw, band.h / bh), W / MAX_VIEW_W, W / MIN_VIEW_W);
      var vw = W / s;
      var vh = vw / VB_RATIO;
      var bcx = bounds.x + bounds.width / 2;
      var bcy = bounds.y + bounds.height / 2;
      return clampView({
        x: bcx - (band.x + band.w / 2) / s,
        y: bcy - (band.y + band.h / 2) / s,
        w: vw,
        h: vh
      });
    }

    function relatedTo(name) {
      var set = {};
      set[name] = true;
      var t = TABLES[name];
      if (!t) return set;
      (t.outgoing || []).forEach(function (fk) { set[fk.target] = true; });
      (t.incoming || []).forEach(function (src) { set[src] = true; });
      return set;
    }

    function relatedList(name) {
      var set = relatedTo(name);
      delete set[name];
      return Object.keys(set).sort();
    }

    /* ----- Relationship highlight: the map's own diamonds and connectors ----- */
    function highlightRelations(focusName) {
      var on = {};
      var hasFocus = !!(focusName && tableRels[focusName]);
      if (hasFocus) {
        tableRels[focusName].forEach(function (id) {
          var dir = relDir[id];
          if (dir && dir.child === focusName) on[id] = 'out';
          else if (dir && dir.parent === focusName) on[id] = 'in';
          else on[id] = 'out';
        });
      }
      relEls.forEach(function (el) {
        var ids = (el.getAttribute('data-rel') || '').split(/\s+/);
        var dir = null;
        for (var i = 0; i < ids.length; i++) {
          if (on[ids[i]]) { dir = on[ids[i]]; break; }
        }
        el.classList.toggle('is-rel-on', !!dir);
        el.classList.toggle('is-rel-off', hasFocus && !dir);
        el.classList.toggle('is-rel-out', dir === 'out');
        el.classList.toggle('is-rel-in', dir === 'in');
      });
      svg.classList.toggle('is-rel-focus', hasFocus);
    }

    /* ----- Map highlight state ----- */
    function renderMap() {
      var focus = selected;
      var preview = !selected && hovered ? hovered : null;
      var related = focus ? relatedTo(focus) : (preview ? relatedTo(preview) : null);

      Object.keys(tableEls).forEach(function (name) {
        var el = tableEls[name];
        var isSelected = selected === name;
        var isHover = preview === name;
        var isRelated = false;
        var isDim = false;
        var isHoverDim = false;

        if (focus) {
          isRelated = !isSelected && !!related[name];
          isDim = !related[name];
        } else if (preview) {
          isRelated = !isHover && !!related[name];
          isHoverDim = !related[name];
        } else if (activeGroup !== 'all') {
          isDim = (TABLES[name] && TABLES[name].group) !== activeGroup;
        }
        el.classList.toggle('is-selected', isSelected);
        el.classList.toggle('is-hover', isHover);
        el.classList.toggle('is-related', isRelated);
        el.classList.toggle('is-dim', isDim);
        el.classList.toggle('is-hover-dim', isHoverDim);
        el.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
      });

      $$('.erd-filters [data-group]').forEach(function (chip) {
        var on = chip.getAttribute('data-group') === activeGroup;
        chip.classList.toggle('is-active', on);
        chip.setAttribute('aria-pressed', on ? 'true' : 'false');
      });

      updateNavState();
      highlightRelations(focus || preview);
      positionHover();
    }

    /* ----- Table detail popup and hover card ----- */
    function fkPhrase(fk) {
      return (fk.from || []).join(', ') + ' → ' + fk.target + '.' + (fk.to || []).join(', ');
    }

    function popHtml(name) {
      var t = TABLES[name];
      var meta = GROUP_META[t.group] || { label: t.group };
      var outgoing = t.outgoing || [];
      var incoming = incomingFks[name] || [];
      var cols = (t.columns || []).map(function (c) {
        return '<div class="pop-col">' +
          '<code>' + esc(c.name) + '</code>' +
          (c.pk ? '<span class="key">PK</span>' : '') +
          (c.fk ? '<span class="key key--fk">FK</span>' : '') +
          '<span class="col-type">' + esc(c.type || '—') + '</span>' +
        '</div>';
      }).join('');

      var outgoingHtml = outgoing.length
        ? outgoing.map(function (fk) {
            return '<button class="pop-ref" type="button" data-select-table="' + esc(fk.target) + '" data-focus="true">' +
              '<code>' + esc((fk.from || []).join(', ')) + '</code>' +
              '<span class="ref-arrow">→</span>' +
              '<span class="ref-target"><code>' + esc(fk.target) + '</code><span class="ref-dot">.</span><code>' + esc((fk.to || []).join(', ')) + '</code></span>' +
            '</button>';
          }).join('')
        : '<div class="pop-ref"><span>No outgoing foreign keys.</span></div>';

      var incomingHtml = incoming.length
        ? incoming.map(function (r) {
            return '<button class="pop-ref" type="button" data-select-table="' + esc(r.source) + '" data-focus="true">' +
              '<code>' + esc(r.source) + '</code>.<code>' + esc(r.from.join(', ')) + '</code>' +
              '<span class="ref-arrow">→</span>' +
              '<code>' + esc(r.to.join(', ')) + '</code>' +
            '</button>';
          }).join('')
        : '<div class="pop-ref"><span>No incoming foreign keys.</span></div>';

      var colCount = (t.columns || []).length;
      var rowLabel = fmt(t.rows) + (t.rows === 1 ? ' row' : ' rows');
      return '<div class="pop-head">' +
          '<span class="badge badge--' + esc(t.group) + '">' + esc(meta.label) + '</span>' +
          '<span class="pop-rows">' + rowLabel + '</span>' +
          '<button class="pop-close" type="button" data-pop-clear aria-label="Close table details">×</button>' +
        '</div>' +
        '<h3 class="pop-title">' + esc(t.name) + '</h3>' +
        '<p class="pop-summary">' + colCount + (colCount === 1 ? ' column' : ' columns') + ' · ' + outgoing.length + ' foreign key' + (outgoing.length === 1 ? '' : 's') + ' out · ' + incoming.length + ' in</p>' +
        '<div class="pop-sub">Columns</div>' +
        '<div class="pop-cols">' + cols + '</div>' +
        '<div class="pop-sub">References · ' + outgoing.length + '</div>' +
        '<div class="pop-refs">' + outgoingHtml + '</div>' +
        '<div class="pop-sub">Referenced by · ' + incoming.length + '</div>' +
        '<div class="pop-refs">' + incomingHtml + '</div>' +
        '<div class="pop-actions">' +
          '<button class="btn btn-ghost btn-sm" type="button" data-pop-focus>Focus on map</button>' +
          '<button class="btn btn-ghost btn-sm" type="button" data-pop-clear>Close</button>' +
        '</div>';
    }

    function hoverHtml(name, tier) {
      var t = TABLES[name];
      var meta = GROUP_META[t.group] || { label: t.group };
      var out = (t.outgoing || []).length;
      var inc = (incomingFks[name] || []).length;
      var colCount = (t.columns || []).length;
      var colLabel = colCount + (colCount === 1 ? ' col' : ' cols');
      if (tier === 'large') {
        return '<div class="hover-head">' +
            '<span class="badge badge--' + esc(t.group) + '">' + esc(meta.label) + '</span>' +
            '<span class="mono">' + fmt(t.rows) + ' rows</span>' +
          '</div>' +
          '<strong>' + esc(t.name) + '</strong>' +
          '<p>' + colLabel + ' \u00b7 ' + out + ' FK out \u00b7 ' + inc + ' in</p>';
      }
      if (tier === 'mid') {
        return '<div class="hover-head"><span class="mono">' + fmt(t.rows) + ' rows</span></div>' +
          '<strong>' + esc(t.name) + '</strong>' +
          '<p>' + colLabel + ' \u00b7 ' + out + ' FK out</p>';
      }
      return '<span class="hover-m-rows">' + fmt(t.rows) + ' <i>rows</i></span>' +
        '<span class="hover-m-meta">' + colLabel + '</span>' +
        '<span class="hover-m-meta">out ' + out + ' \u00b7 in ' + inc + '</span>';
    }

    function hoverTier(w, h) {
      if (w >= 150 && h >= 84) return 'large';
      if (w >= 104 && h >= 62) return 'mid';
      return 'micro';
    }

    function renderPop() {
      if (!pop) return;
      if (!selected || !TABLES[selected]) {
        pop.hidden = true;
        pop.innerHTML = '';
        stage.classList.remove('has-pop');
        return;
      }
      pop.innerHTML = popHtml(selected);
      pop.hidden = false;
      stage.classList.add('has-pop');
      ensureStageVisibleForCard();
    }

    function anchorForTable(name) {
      var r = LAYOUT[name];
      var rect = stage.getBoundingClientRect();
      if (!r || !rect.width || !rect.height) return null;
      var sx = rect.width / view.w;
      var sy = rect.height / view.h;
      return {
        left: (r.x - view.x) * sx,
        top: (r.y - view.y) * sy,
        width: r.width * sx,
        height: r.height * sy,
        stageW: rect.width,
        stageH: rect.height
      };
    }

    function isSmallSheet() {
      return !!(window.matchMedia && window.matchMedia('(max-width: 720px)').matches);
    }

    /* Visible part of the stage, in stage-local pixels (header and viewport clipped). */
    function visibleStageBox() {
      var sr = stage.getBoundingClientRect();
      if (!sr.width || !sr.height) return null;
      var top = Math.max(sr.top, headerInset());
      var bottom = Math.min(sr.bottom, window.innerHeight);
      var left = Math.max(sr.left, 0);
      var right = Math.min(sr.right, window.innerWidth);
      return {
        left: Math.max(0, left - sr.left),
        top: Math.max(0, top - sr.top),
        right: Math.min(sr.width, right - sr.left),
        bottom: Math.min(sr.height, bottom - sr.top)
      };
    }

    /* Bubble mode: the card is sized to the hovered table rectangle itself so it
       never spills over neighbouring map details. Content adapts to the fit. */
    function placeHover(name) {
      if (!hoverCard || hoverCard.hidden || !name) return;
      var a = anchorForTable(name);
      var clip = visibleStageBox();
      if (!a || !clip) { hoverCard.style.visibility = 'hidden'; return; }
      var x0 = Math.max(Math.ceil(a.left), Math.ceil(clip.left));
      var y0 = Math.max(Math.ceil(a.top), Math.ceil(clip.top));
      var x1 = Math.min(Math.floor(a.left + a.width), Math.floor(clip.right));
      var y1 = Math.min(Math.floor(a.top + a.height), Math.floor(clip.bottom));
      var w = Math.max(0, x1 - x0);
      var h = Math.max(0, y1 - y0);
      if (w < 24 || h < 16) {
        hoverCard.style.visibility = 'hidden';
        hoverCard.style.width = '0px';
        hoverCard.style.height = '0px';
        return;
      }
      hoverCard.style.visibility = '';
      var tier = hoverTier(w, h);
      if (hoverCard.getAttribute('data-for') !== name || hoverCard.getAttribute('data-tier') !== tier) {
        hoverCard.innerHTML = hoverHtml(name, tier);
        hoverCard.setAttribute('data-for', name);
        hoverCard.setAttribute('data-tier', tier);
      }
      hoverCard.style.width = w + 'px';
      hoverCard.style.height = h + 'px';
      hoverCard.style.left = x0 + 'px';
      hoverCard.style.top = y0 + 'px';
    }

    function positionHover() {
      if (!hoverCard || hoverCard.hidden || !hovered) return;
      placeHover(hovered);
    }

    function renderHover() {
      var target = hovered && hovered !== selected && TABLES[hovered] ? hovered : null;
      if (hoverCard) {
        if (!target || isSmallSheet()) {
          hoverCard.hidden = true;
          hoverCard.innerHTML = '';
          hoverCard.removeAttribute('data-for');
          hoverCard.removeAttribute('data-tier');
        } else {
          hoverCard.classList.add('is-over');
          hoverCard.hidden = false;
          hoverCard.style.visibility = '';
          placeHover(target);
        }
      }
    }

    function setHovered(name) {
      if (hovered === name) return;
      hovered = name && TABLES[name] ? name : null;
      renderHover();
      renderMap();
    }

    function clearSelection(opts) {
      selected = null;
      renderPop();
      renderHover();
      renderMap();
      if (opts && opts.fitGroup) {
        if (activeGroup !== 'all') setView(viewForBounds(boundsForTables(GROUPS[activeGroup] || []), (GROUP_META[activeGroup] && GROUP_META[activeGroup].pad) || 1.35), true, 560);
        else setView(fullView(), true, 560);
      }
    }

    function applySelection(name, opts) {
      if (!TABLES[name]) return;
      opts = opts || {};
      if (!opts.fromTour) detachTour();
      selected = name;
      renderPop();
      renderHover();
      renderMap();
      if (opts.focus) focusForTable(name, opts.duration || 520);
    }

    function selectTable(name, opts) {
      opts = opts || {};
      applySelection(name, { focus: opts.focus !== false, duration: opts.duration });
    }

    /* Clicking the pinned table again closes it, like any disclosure control. */
    function toggleTable(name, duration) {
      if (selected === name) {
        detachTour();
        clearSelection({ fitGroup: true });
        return;
      }
      selectTable(name, { focus: true, duration: duration || 560 });
    }

    /* ----- Guided tour: intro, every table, outro ----- */
    var TOUR_MS = 5200;
    var TOUR = [];

    function describeTable(name) {
      var t = TABLES[name];
      if (!t) return '';
      var outgoing = t.outgoing || [];
      var incoming = incomingFks[name] || [];
      var sources = [];
      incoming.forEach(function (r) {
        if (sources.indexOf(r.source) === -1) sources.push(r.source);
      });
      var parts = [];
      parts.push(fmt(t.rows) + (t.rows === 1 ? ' row' : ' rows') + ' across ' + (t.columns || []).length + ' column' + ((t.columns || []).length === 1 ? '' : 's') + '.');
      if (outgoing.length === 1) parts.push('It points to ' + fkPhrase(outgoing[0]) + '.');
      else if (outgoing.length > 1) parts.push('It has ' + outgoing.length + ' foreign keys: ' + outgoing.map(fkPhrase).join('; ') + '.');
      else parts.push('It has no outgoing foreign keys.');
      if (sources.length === 1) parts.push('Referenced by ' + sources[0] + '.');
      else if (sources.length > 1) parts.push('Referenced by ' + sources.length + ' tables: ' + sources.join(', ') + '.');
      else parts.push('Nothing references it.');
      return parts.join(' ');
    }

    (function buildTour() {
      TOUR.push({
        kind: 'intro',
        title: 'One map, 21 tables',
        body: 'Twenty-one tables and 28 foreign-key constraints. Press Play and the map visits every table in turn: it zooms to the table and its neighbours, lights up the diagram\'s own relation diamonds and connector lines, and opens the detail card. Pause any time, or step with Prev and Next.',
        group: 'all',
        duration: 3400
      });
      GROUP_ORDER.forEach(function (group) {
        (GROUPS[group] || []).forEach(function (name) {
          if (!TABLES[name]) return;
          TOUR.push({
            kind: 'table',
            table: name,
            group: group,
            title: name,
            body: describeTable(name),
            duration: TOUR_MS
          });
        });
      });
      TOUR.push({
        kind: 'outro',
        title: '28 constraints, 0 violations',
        body: 'Every relationship ends in a valid row: 28 foreign-key constraints across 730,324 rows with 0 violations. The two views, Monthly_Climate_Summary and Monthly_Wind_Summary, sit beside the 21 tables. Press Replay to walk it again, or click any table to explore at your own pace.',
        group: 'all',
        duration: 5200
      });
    })();

    var tourIndex = 0;
    var tourPlaying = false;
    var tourDetached = false;
    var tourTimer = null;

    function tourLabel() {
      var step = TOUR[tourIndex] || {};
      if (tourDetached) return 'Free explore · tour paused at ' + (tourIndex + 1) + ' / ' + TOUR.length;
      var suffix = step.kind === 'table' && step.group && GROUP_META[step.group] ? ' · ' + GROUP_META[step.group].label : '';
      return 'Tour · ' + (tourIndex + 1) + ' / ' + TOUR.length + suffix;
    }

    function currentDuration() {
      var step = TOUR[tourIndex];
      return (step && step.duration) || TOUR_MS;
    }

    function updateTourUI() {
      if (!tour) return;
      if (tourStepEl) tourStepEl.textContent = tourLabel();
      if (tourPrev) tourPrev.disabled = tourIndex === 0;
      if (tourNext) tourNext.disabled = tourIndex === TOUR.length - 1;
      if (tourPlayLabel) {
        var last = tourIndex === TOUR.length - 1;
        tourPlayLabel.textContent = tourPlaying
          ? 'Pause tour'
          : (last ? 'Replay tour' : ((tourIndex > 0 || tourDetached) ? 'Resume tour' : 'Play tour'));
      }
      if (tourPlayIcon) tourPlayIcon.setAttribute('href', tourPlaying ? '#i-pause' : '#i-play');
      tour.classList.toggle('is-playing', tourPlaying);
      tour.style.setProperty('--tour-ms', currentDuration() + 'ms');
      if (tourProgress) {
        tourProgress.style.animation = 'none';
        if (tourPlaying) {
          void tourProgress.offsetWidth;
          tourProgress.style.animation = '';
        }
      }
    }

    function renderTourStep(animate) {
      var step = TOUR[tourIndex];
      if (!step) return;
      tourDetached = false;
      if (tourTitleEl) tourTitleEl.textContent = step.title;
      if (tourBodyEl) tourBodyEl.textContent = step.body;
      if (step.kind === 'table') {
        activeGroup = step.group;
        applySelection(step.table, { fromTour: true, focus: true, duration: 680 });
      } else {
        activeGroup = 'all';
        selected = null;
        renderPop();
        renderHover();
        renderMap();
        setView(fullView(), animate !== false, 680);
      }
      updateTourUI();
    }

    function clearTourTimer() {
      if (tourTimer) { clearTimeout(tourTimer); tourTimer = null; }
    }

    function armTourTimer() {
      clearTourTimer();
      if (!tourPlaying) return;
      tourTimer = setTimeout(function () {
        if (!tourPlaying) return;
        if (tourIndex < TOUR.length - 1) {
          tourIndex += 1;
          renderTourStep(true);
          armTourTimer();
        } else {
          tourPlaying = false;
          clearTourTimer();
          updateTourUI();
        }
      }, currentDuration());
    }

    function detachTour() {
      if (!tour) return;
      if (tourPlaying) {
        tourPlaying = false;
        clearTourTimer();
      }
      if (!tourDetached) {
        tourDetached = true;
        if (tourTitleEl) tourTitleEl.textContent = 'Explore the map at your own pace';
        if (tourBodyEl) tourBodyEl.textContent = 'Hover or click any table for its columns and relationships, pick a domain above, or press Play to resume the tour.';
        updateTourUI();
      }
    }

    function playTour() {
      if (tourPlaying) {
        tourPlaying = false;
        clearTourTimer();
        updateTourUI();
        return;
      }
      if (tourIndex >= TOUR.length - 1) tourIndex = 0;
      tourDetached = false;
      tourPlaying = true;
      renderTourStep(true);
      armTourTimer();
    }

    function stepTour(delta) {
      var next = clamp(tourIndex + delta, 0, TOUR.length - 1);
      if (next === tourIndex) return;
      tourIndex = next;
      tourDetached = false;
      renderTourStep(true);
      if (tourPlaying) armTourTimer();
      else clearTourTimer();
    }

    /* ----- Compare overlay: draggable divider with animated wipe ----- */
    function updateOverlay() {
      if (!exportImg) return;
      var w = stage.clientWidth;
      var h = stage.clientHeight;
      if (!w || !h) return;
      exportImg.style.left = (-view.x / view.w * w) + 'px';
      exportImg.style.top = (-view.y / view.h * h) + 'px';
      exportImg.style.width = (VB.w / view.w * w) + 'px';
      exportImg.style.height = (VB.h / view.h * h) + 'px';
    }

    function setCompareShown(pct) {
      compareShown = clamp(pct, 0, 100);
      var rounded = Math.round(compareShown);
      if (exportLayer) exportLayer.style.clipPath = 'inset(0 0 0 ' + compareShown.toFixed(2) + '%)';
      if (splitHandle) {
        splitHandle.style.left = compareShown.toFixed(2) + '%';
        splitHandle.setAttribute('aria-valuenow', String(rounded));
        splitHandle.setAttribute('aria-valuetext', rounded + '% live SVG, ' + (100 - rounded) + '% PNG');
      }
      if (compareRange) compareRange.value = String(rounded);
      if (compareOut) compareOut.textContent = rounded + '% live SVG · ' + (100 - rounded) + '% PNG';
    }

    function animateCompare(target, duration, done) {
      if (compareAnimId) { cancelAnimationFrame(compareAnimId); compareAnimId = null; }
      target = clamp(target, 0, 100);
      if (reducedMotion.matches || !duration) {
        setCompareShown(target);
        if (done) done();
        return;
      }
      var start = compareShown;
      var t0 = null;
      function frame(now) {
        if (t0 === null) t0 = now;
        var t = Math.min(1, (now - t0) / duration);
        var k = 1 - Math.pow(1 - t, 3);
        setCompareShown(start + (target - start) * k);
        if (t < 1) compareAnimId = requestAnimationFrame(frame);
        else {
          compareAnimId = null;
          setCompareShown(target);
          if (done) done();
        }
      }
      compareAnimId = requestAnimationFrame(frame);
    }

    function setCompare(on) {
      if (!compareBtn || !comparePanel) return;
      if (compare === on) return;
      compare = on;
      compareBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      compareBtn.textContent = on ? 'Hide compare' : 'Compare export';
      if (splitHandle) splitHandle.tabIndex = on ? 0 : -1;
      if (on) {
        stage.classList.add('is-comparing');
        comparePanel.hidden = false;
        compareRange.value = String(Math.round(comparePct));
        updateOverlay();
        setCompareShown(100);
        animateCompare(comparePct, 720);
      } else {
        stage.classList.remove('is-comparing');
        compareDrag = null;
        if (splitHandle) splitHandle.classList.remove('is-dragging');
        animateCompare(100, 460, function () {
          if (!compare) comparePanel.hidden = true;
        });
      }
    }

    function comparePctFromClientX(clientX) {
      var rect = stage.getBoundingClientRect();
      if (!rect.width) return comparePct;
      return clamp((clientX - rect.left) / rect.width * 100, 0, 100);
    }

    /* ----- Domain dropdowns: each chip opens its own table list ----- */
    var openPanel = null;
    var openChip = null;

    function updateNavState() {
      if (!filterPanelsHost) return;
      $$('[data-filter-panel] [data-nav-table]', filterPanelsHost).forEach(function (item) {
        var on = item.getAttribute('data-nav-table') === selected;
        item.classList.toggle('is-current', on);
        item.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }

    function buildNavGroup(g) {
      var names = (GROUPS[g] || []).slice().sort();
      if (!names.length) return null;
      var groupEl = document.createElement('div');
      groupEl.className = 'erd-nav-group';
      groupEl.setAttribute('data-group', g);
      var groupTitle = document.createElement('p');
      groupTitle.className = 'erd-nav-group-title';
      var dot = document.createElement('span');
      dot.className = 'erd-nav-dot';
      dot.setAttribute('aria-hidden', 'true');
      var nameEl = document.createElement('span');
      nameEl.className = 'erd-nav-group-name';
      nameEl.textContent = (GROUP_META[g] && GROUP_META[g].label) || g;
      var countEl = document.createElement('span');
      countEl.className = 'erd-nav-group-count mono';
      countEl.textContent = String(names.length);
      groupTitle.appendChild(dot);
      groupTitle.appendChild(nameEl);
      groupTitle.appendChild(countEl);
      var list = document.createElement('div');
      list.className = 'erd-nav-list';
      list.setAttribute('role', 'group');
      list.setAttribute('aria-label', ((GROUP_META[g] && GROUP_META[g].label) || g) + ' tables');
      names.forEach(function (name) {
        if (!TABLES[name]) return;
        var item = document.createElement('button');
        item.className = 'erd-nav-item';
        item.type = 'button';
        item.setAttribute('data-nav-table', name);
        item.setAttribute('aria-pressed', 'false');
        item.textContent = name;
        list.appendChild(item);
      });
      groupEl.appendChild(groupTitle);
      groupEl.appendChild(list);
      return groupEl;
    }

    function buildFilterPanels() {
      if (!filterPanelsHost) return;
      filterChips.forEach(function (chip) {
        var group = chip.getAttribute('data-group');
        if (!group) return;
        var panel = document.createElement('div');
        panel.className = 'erd-nav-panel erd-filter-panel';
        panel.id = 'erd-filter-' + group;
        panel.setAttribute('data-filter-panel', group);
        panel.setAttribute('role', 'group');
        var label = group === 'all'
          ? 'All ' + Object.keys(TABLES).length + ' tables'
          : (((GROUP_META[group] && GROUP_META[group].label) || group) + ' tables');
        panel.setAttribute('aria-label', label);
        panel.hidden = true;
        var head = document.createElement('div');
        head.className = 'erd-nav-head';
        head.innerHTML = '<div><p class="erd-nav-kicker mono">' + esc(label) + '</p><p class="erd-nav-title">Pick a table to pin its columns and relationships</p></div>';
        panel.appendChild(head);
        var groupsEl = document.createElement('div');
        groupsEl.className = 'erd-nav-groups';
        var keys = group === 'all' ? GROUP_ORDER : [group];
        keys.forEach(function (key) {
          var groupEl = buildNavGroup(key);
          if (groupEl) groupsEl.appendChild(groupEl);
        });
        panel.appendChild(groupsEl);
        filterPanelsHost.appendChild(panel);
        chip.setAttribute('aria-controls', panel.id);
      });
      updateNavState();
    }

    function positionPanel(panel, chip) {
      if (!panel || panel.hidden || !chip || !workbench) return;
      var wb = workbench.getBoundingClientRect();
      if (!wb.width || !wb.height) return;
      var wbW = workbench.clientWidth;
      var wbH = workbench.clientHeight;
      var wbTop = wb.top + workbench.clientTop;
      var wbLeft = wb.left + workbench.clientLeft;
      var br = chip.getBoundingClientRect();
      var pw = panel.offsetWidth;
      var pad = 8;
      var gap = 8;
      var header = document.querySelector('.site-header');
      var viewTop = header ? Math.max(0, header.getBoundingClientRect().bottom) : 0;
      var left = clamp(br.left - wbLeft, pad, Math.max(pad, wbW - pw - pad));
      var triggerTop = br.bottom - wbTop + gap;
      var minTop = Math.max(pad, viewTop + pad - wbTop);
      var maxBottom = Math.min(wbH - pad, window.innerHeight - wbTop - pad);
      var top = Math.max(minTop, Math.min(triggerTop, Math.max(minTop, maxBottom - 120)));
      var maxH = Math.min(540, Math.max(80, maxBottom - top));
      panel.style.left = left + 'px';
      panel.style.top = top + 'px';
      panel.style.maxHeight = maxH + 'px';
    }

    function closePanel(returnFocus) {
      if (!openPanel) return;
      var chip = openChip;
      openPanel.hidden = true;
      if (chip) {
        chip.setAttribute('aria-expanded', 'false');
        chip.classList.remove('is-open');
      }
      openPanel = null;
      openChip = null;
      if (returnFocus && chip) {
        try { chip.focus({ preventScroll: true }); } catch (err) { chip.focus(); }
      }
    }

    function openPanelFor(chip, focusItem) {
      if (!filterPanelsHost || !chip) return;
      var group = chip.getAttribute('data-group');
      var panel = $('[data-filter-panel="' + group + '"]', filterPanelsHost);
      if (!panel) return;
      if (openPanel && openPanel !== panel) closePanel(false);
      openPanel = panel;
      openChip = chip;
      panel.hidden = false;
      chip.setAttribute('aria-expanded', 'true');
      chip.classList.add('is-open');
      updateNavState();
      positionPanel(panel, chip);
      if (focusItem) {
        var item = $('.erd-nav-item.is-current', panel) || $('.erd-nav-item', panel);
        if (item) {
          try { item.focus({ preventScroll: true }); } catch (err) { item.focus(); }
        }
      }
    }

    function pickFromNav(name) {
      if (!TABLES[name]) return;
      var group = TABLES[name].group;
      var trigger = openChip;
      if (activeGroup !== 'all' && activeGroup !== group) activeGroup = 'all';
      closePanel(false);
      detachTour();
      selectTable(name, { focus: true });
      if (trigger) {
        try { trigger.focus({ preventScroll: true }); } catch (err) { trigger.focus(); }
      }
    }

    buildFilterPanels();

    if (filterPanelsHost) {
      filterPanelsHost.addEventListener('click', function (e) {
        var item = e.target.closest ? e.target.closest('[data-nav-table]') : null;
        if (!item) return;
        pickFromNav(item.getAttribute('data-nav-table'));
      });
    }
    if (workbench) {
      workbench.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && openPanel && !openPanel.hidden) {
          e.preventDefault();
          e.stopPropagation();
          closePanel(true);
        }
      });
      workbench.addEventListener('focusout', function (e) {
        if (!openPanel || openPanel.hidden) return;
        var next = e.relatedTarget;
        if (!next) return;
        if (openChip && openChip.contains(next)) return;
        if (openPanel.contains(next)) return;
        closePanel(false);
      });
    }
    document.addEventListener('click', function (e) {
      if (!openPanel || openPanel.hidden) return;
      if (openChip && openChip.contains(e.target)) return;
      if (openPanel.contains(e.target)) return;
      closePanel(false);
    });

    /* ----- Toolbar controls ----- */
    filterChips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        var group = chip.getAttribute('data-group');
        if (openPanel && openChip === chip) { closePanel(true); return; }
        detachTour();
        setGroup(group);
        openPanelFor(chip, true);
      });
      chip.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (!openPanel || openChip !== chip) {
            detachTour();
            setGroup(chip.getAttribute('data-group'));
            openPanelFor(chip, true);
          }
        }
      });
    });

    $$('[data-zoom]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        detachTour();
        zoomBy(btn.getAttribute('data-zoom') === 'in' ? 1.3 : 1 / 1.3, 0.5, 0.5, true, 190);
      });
    });

    var fitBtn = $('[data-fit]');
    if (fitBtn) {
      fitBtn.addEventListener('click', function () {
        detachTour();
        setView(fullView(), true, 480);
      });
    }

    function setGroup(group, opts) {
      if (group !== 'all' && !GROUPS[group]) group = 'all';
      opts = opts || {};
      activeGroup = group;
      selected = null;
      renderPop();
      renderHover();
      renderMap();
      if (opts.fit !== false) {
        if (group === 'all') setView(fullView(), true, 560);
        else {
          var pad = opts.pad || (GROUP_META[group] && GROUP_META[group].pad) || 1.35;
          setView(viewForBounds(boundsForTables(GROUPS[group]), pad), true, 560);
        }
      }
    }

    if (compareBtn && comparePanel) {
      compareBtn.addEventListener('click', function () {
        detachTour();
        setCompare(!compare);
      });
    }
    if (compareRange) {
      compareRange.addEventListener('input', function () {
        comparePct = clamp(Number(compareRange.value) || 0, 0, 100);
        if (compareAnimId) { cancelAnimationFrame(compareAnimId); compareAnimId = null; }
        setCompareShown(comparePct);
      });
    }
    if (splitHandle) {
      splitHandle.addEventListener('pointerdown', function (e) {
        if (!compare) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        if (compareAnimId) { cancelAnimationFrame(compareAnimId); compareAnimId = null; }
        compareDrag = { pointerId: e.pointerId };
        splitHandle.classList.add('is-dragging');
        try { splitHandle.setPointerCapture(e.pointerId); } catch (err) {}
        try { splitHandle.focus({ preventScroll: true }); } catch (err) {}
      });
      window.addEventListener('pointermove', function (e) {
        if (!compareDrag || e.pointerId !== compareDrag.pointerId || !compare) return;
        e.stopPropagation();
        var pct = comparePctFromClientX(e.clientX);
        comparePct = Math.round(pct * 10) / 10;
        setCompareShown(pct);
      });
      var endCompareDrag = function (e) {
        if (!compareDrag) return;
        if (e && e.pointerId !== undefined && e.pointerId !== compareDrag.pointerId) return;
        splitHandle.classList.remove('is-dragging');
        try { splitHandle.releasePointerCapture(compareDrag.pointerId); } catch (err) {}
        compareDrag = null;
        comparePct = Math.round(compareShown);
        if (compareRange) compareRange.value = String(comparePct);
      };
      window.addEventListener('pointerup', endCompareDrag);
      window.addEventListener('pointercancel', endCompareDrag);
      splitHandle.addEventListener('lostpointercapture', endCompareDrag);
      splitHandle.addEventListener('dblclick', function (e) {
        if (!compare) return;
        e.preventDefault();
        e.stopPropagation();
        comparePct = 50;
        if (compareRange) compareRange.value = '50';
        animateCompare(50, 300);
      });
      splitHandle.addEventListener('keydown', function (e) {
        if (!compare) return;
        var step = e.shiftKey ? 10 : 2;
        var next = comparePct;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next = comparePct - step;
        else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next = comparePct + step;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = 100;
        else return;
        e.preventDefault();
        e.stopPropagation();
        comparePct = clamp(Math.round(next), 0, 100);
        if (compareRange) compareRange.value = String(comparePct);
        animateCompare(comparePct, 170);
      });
    }

    /* ----- Popup, hover card and table selection ----- */
    if (pop) {
      pop.addEventListener('click', function (e) {
        var pick = e.target.closest('[data-select-table]');
        if (pick) {
          selectTable(pick.getAttribute('data-select-table'), { focus: pick.getAttribute('data-focus') === 'true' });
          return;
        }
        var closeBtn = e.target.closest('[data-pop-clear]');
        if (closeBtn) {
          detachTour();
          clearSelection({ fitGroup: true });
          return;
        }
        var focusBtn = e.target.closest('[data-pop-focus]');
        if (focusBtn && selected) {
          focusForTable(selected, 460);
          return;
        }
      });
    }

    function tableFromEvent(e) {
      return e.target && e.target.closest ? e.target.closest('.table') : null;
    }

    svg.addEventListener('pointerover', function (e) {
      if (e.pointerType === 'touch') return;
      if (performance.now() < suppressClickUntil) return;
      if (drag || pinch) return;
      var g = tableFromEvent(e);
      if (!g) return;
      setHovered(g.getAttribute('data-table'));
    });
    svg.addEventListener('pointerout', function (e) {
      var g = tableFromEvent(e);
      if (!g) return;
      var to = e.relatedTarget;
      if (to && g.contains && g.contains(to)) return;
      if (hovered === g.getAttribute('data-table')) setHovered(null);
    });
    stage.addEventListener('pointerleave', function () {
      if (hovered) setHovered(null);
    });

    svg.addEventListener('click', function (e) {
      if (performance.now() < suppressClickUntil) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      var g = e.target.closest ? e.target.closest('.table') : null;
      if (g) {
        toggleTable(g.getAttribute('data-table'));
        return;
      }
      if (selected) {
        detachTour();
        clearSelection({ fitGroup: true });
      }
    });

    /* ----- Stage keyboard ----- */
    stage.addEventListener('keydown', function (e) {
      if (e.target === splitHandle) return;
      var tableHit = e.target.closest ? e.target.closest('.table') : null;
      if (tableHit) {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
          e.preventDefault();
          toggleTable(tableHit.getAttribute('data-table'), 520);
        }
        return;
      }
      var handled = true;
      var pan = view.w * 0.08;
      if (e.key === 'ArrowLeft') { detachTour(); setView({ x: view.x - pan, y: view.y, w: view.w, h: view.h }, true, 150); }
      else if (e.key === 'ArrowRight') { detachTour(); setView({ x: view.x + pan, y: view.y, w: view.w, h: view.h }, true, 150); }
      else if (e.key === 'ArrowUp') { detachTour(); setView({ x: view.x, y: view.y - pan, w: view.w, h: view.h }, true, 150); }
      else if (e.key === 'ArrowDown') { detachTour(); setView({ x: view.x, y: view.y + pan, w: view.w, h: view.h }, true, 150); }
      else if (e.key === '+' || e.key === '=') { detachTour(); zoomBy(1.3, 0.5, 0.5, true, 170); }
      else if (e.key === '-' || e.key === '_') { detachTour(); zoomBy(1 / 1.3, 0.5, 0.5, true, 170); }
      else if (e.key === '0' || e.key.toLowerCase() === 'f') { detachTour(); setView(fullView(), true, 440); }
      else if (e.key === 'Escape') {
        if (selected) { detachTour(); clearSelection({ fitGroup: true }); } else handled = false;
      } else handled = false;
      if (handled) e.preventDefault();
    });

    /* ----- Pan, pinch zoom, wheel zoom ----- */
    function pointerList() {
      return Object.keys(pointers).map(function (id) { return pointers[id]; });
    }

    function startPinch() {
      var pts = pointerList();
      if (pts.length < 2) return;
      var a = pts[0], b = pts[1];
      var rect = stage.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      drag = null;
      stage.classList.remove('is-dragging');
      pinch = {
        pointerIds: [a.id, b.id],
        dist: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)),
        cx: ((a.x + b.x) / 2 - rect.left) / rect.width,
        cy: ((a.y + b.y) / 2 - rect.top) / rect.height,
        view: { x: view.x, y: view.y, w: view.w, h: view.h }
      };
      detachTour();
      if (hovered) setHovered(null);
      if (animId) { cancelAnimationFrame(animId); animId = null; }
      stage.classList.add('is-pinching');
      pinch.pointerIds.forEach(function (id) {
        try { stage.setPointerCapture(id); } catch (err) {}
      });
    }

    stage.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (pinch) return;
      if (e.target.closest && e.target.closest('.erd-pop, .erd-split-handle')) return;
      var onTable = !!(e.target.closest && e.target.closest('.table'));
      pointers[e.pointerId] = { id: e.pointerId, x: e.clientX, y: e.clientY };
      if (e.pointerType === 'touch') {
        if (Object.keys(pointers).length >= 2) {
          e.preventDefault();
          startPinch();
          return;
        }
        if (onTable) return;
        drag = {
          pointerId: e.pointerId,
          sx: e.clientX,
          sy: e.clientY,
          view: { x: view.x, y: view.y, w: view.w, h: view.h },
          moved: false
        };
        try { stage.setPointerCapture(e.pointerId); } catch (err) {}
        return;
      }
      if (onTable) {
        delete pointers[e.pointerId];
        return;
      }
      drag = {
        pointerId: e.pointerId,
        sx: e.clientX,
        sy: e.clientY,
        view: { x: view.x, y: view.y, w: view.w, h: view.h },
        moved: false
      };
      try { stage.setPointerCapture(e.pointerId); } catch (err) {}
    });

    stage.addEventListener('pointermove', function (e) {
      var p = pointers[e.pointerId];
      if (p) { p.x = e.clientX; p.y = e.clientY; }

      if (pinch) {
        if (pinch.pointerIds.indexOf(e.pointerId) === -1) return;
        var active = pointerList().filter(function (q) {
          return pinch && pinch.pointerIds.indexOf(q.id) !== -1;
        });
        if (active.length < 2) return;
        var a = active[0], b = active[1];
        var dist = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
        var rect = stage.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        var factor = dist / pinch.dist;
        var midX = (((a.x + b.x) / 2) - rect.left) / rect.width;
        var midY = (((a.y + b.y) / 2) - rect.top) / rect.height;
        var nw = clamp(pinch.view.w / factor, MIN_VIEW_W, VB.w);
        var nh = nw / VB_RATIO;
        var anchorX = pinch.view.x + pinch.view.w * pinch.cx;
        var anchorY = pinch.view.y + pinch.view.h * pinch.cy;
        applyView({
          x: anchorX - nw * midX,
          y: anchorY - nh * midY,
          w: nw,
          h: nh
        });
        return;
      }

      if (!drag || e.pointerId !== drag.pointerId) return;
      var dx = e.clientX - drag.sx;
      var dy = e.clientY - drag.sy;
      if (!drag.moved && Math.sqrt(dx * dx + dy * dy) > 4) {
        drag.moved = true;
        detachTour();
        if (hovered) setHovered(null);
        if (animId) { cancelAnimationFrame(animId); animId = null; }
        stage.classList.add('is-dragging');
      }
      if (!drag.moved) return;
      var drect = stage.getBoundingClientRect();
      if (!drect.width || !drect.height) return;
      applyView({
        x: drag.view.x - dx * (drag.view.w / drect.width),
        y: drag.view.y - dy * (drag.view.h / drect.height),
        w: drag.view.w,
        h: drag.view.h
      });
    });

    function endPointer(e) {
      if (e && e.pointerId !== undefined) delete pointers[e.pointerId];
      if (pinch) {
        if (!e || pinch.pointerIds.indexOf(e.pointerId) !== -1 || e.pointerId === undefined) {
          var ids = pinch.pointerIds;
          pinch = null;
          stage.classList.remove('is-pinching');
          suppressClickUntil = performance.now() + 400;
          ids.forEach(function (id) {
            try { stage.releasePointerCapture(id); } catch (err) {}
            delete pointers[id];
          });
          drag = null;
        }
        return;
      }
      if (!drag || (e && e.pointerId !== drag.pointerId)) return;
      stage.classList.remove('is-dragging');
      try { stage.releasePointerCapture(drag.pointerId); } catch (err) {}
      drag = null;
    }
    stage.addEventListener('pointerup', endPointer);
    stage.addEventListener('pointercancel', endPointer);

    stage.addEventListener('wheel', function (e) {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.target.closest && e.target.closest('.erd-pop')) return;
      e.preventDefault();
      detachTour();
      var rect = stage.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      var fx = clamp((e.clientX - rect.left) / rect.width, 0, 1);
      var fy = clamp((e.clientY - rect.top) / rect.height, 0, 1);
      var delta = e.deltaY;
      if (e.deltaMode === 1) delta *= 16;
      else if (e.deltaMode === 2) delta *= rect.height;
      var factor = clamp(Math.exp(-delta * 0.0015), 0.45, 2.2);
      zoomBy(factor, fx, fy, false);
    }, { passive: false });

    /* ----- Tour controls ----- */
    if (tour) {
      if (tourPrev) tourPrev.addEventListener('click', function () { stepTour(-1); });
      if (tourNext) tourNext.addEventListener('click', function () { stepTour(1); });
      if (tourPlay) tourPlay.addEventListener('click', playTour);
    }

    /* ----- Layout observers ----- */
    function onResize() {
      updateOverlay();
      positionHover();
      if (openPanel && openChip) positionPanel(openPanel, openChip);
      if (selected && pop && !pop.hidden && !drag && !pinch && !compareDrag) {
        focusForTable(selected, 0);
      }
    }
    if ('ResizeObserver' in window) {
      new ResizeObserver(onResize).observe(stage);
    }
    window.addEventListener('resize', onResize);
    if (window.matchMedia) {
      var smallMq = window.matchMedia('(max-width: 720px)');
      if (smallMq.addEventListener) smallMq.addEventListener('change', onResize);
      else if (smallMq.addListener) smallMq.addListener(onResize);
    }

    /* ----- Start ----- */
    if (splitHandle) splitHandle.tabIndex = -1;
    if (comparePanel) comparePanel.hidden = true;
    if (exportLayer) exportLayer.style.clipPath = 'inset(0 0 0 100%)';
    setCompareShown(100);
    renderTourStep(false);
    applyView(fullView());
    svg.classList.add('is-ready');
  })();

  /* -----------------------------------------------------------
     5. Poster strip and lightbox (live HTML posters)
     ----------------------------------------------------------- */
  (function initPosters() {
    var slides = $$('[data-poster-slide]');
    var viewport = $('[data-poster-viewport]');
    var dotsEl = $('[data-poster-dots]');
    var prevBtn = $('[data-poster-prev]');
    var nextBtn = $('[data-poster-next]');
    var countEl = $('[data-poster-count]');
    var dialog = $('[data-poster-dialog]');
    if (!slides.length || !viewport || !dialog) return;

    var dlgFrame = $('[data-poster-dialog-frame]', dialog);
    var dlgCanvas = $('[data-poster-dialog-canvas]', dialog);
    var dlgTitle = $('[data-poster-dialog-title]', dialog);
    var dlgCaption = $('[data-poster-dialog-caption]', dialog);
    var dlgNote = $('[data-poster-dialog-note]', dialog);
    var dlgCount = $('[data-poster-dialog-count]', dialog);
    var dlgPrev = $('[data-poster-dialog-prev]', dialog);
    var dlgNext = $('[data-poster-dialog-next]', dialog);
    var dlgClose = $('[data-poster-close]', dialog);
    var dialogIndex = 0;
    var opener = null;

    /* Posters are authored at 1080 x 1350; fit each live sheet to its frame. */
    function fitPosterFrame(frame) {
      if (!frame) return;
      var canvas = $('.poster-canvas', frame);
      if (!canvas) return;
      var w = frame.clientWidth;
      if (!w) return;
      canvas.style.transform = 'scale(' + (w / 1080) + ')';
    }

    function fitPosterFrames() {
      $$('.poster-frame').forEach(fitPosterFrame);
    }

    function slideStep() {
      if (slides.length < 2) return slides[0].getBoundingClientRect().width || 300;
      return slides[1].offsetLeft - slides[0].offsetLeft;
    }

    function scrollToSlide(index) {
      var left = slides[index].offsetLeft - slides[0].offsetLeft;
      try {
        viewport.scrollTo({
          left: left,
          behavior: reducedMotion.matches ? 'auto' : 'smooth'
        });
      } catch (e) {
        viewport.scrollLeft = left;
      }
    }

    var dots = [];
    if (dotsEl) {
      slides.forEach(function (slide, i) {
        var dot = document.createElement('button');
        dot.type = 'button';
        dot.setAttribute('aria-label', 'Show poster ' + (i + 1));
        dot.addEventListener('click', function () { scrollToSlide(i); });
        dotsEl.appendChild(dot);
        dots.push(dot);
      });
    }

    var raf = 0;
    function updateCarousel() {
      raf = 0;
      var vp = viewport.getBoundingClientRect();
      var first = null;
      var last = null;
      slides.forEach(function (slide, i) {
        var r = slide.getBoundingClientRect();
        var visible = Math.min(r.right, vp.right) - Math.max(r.left, vp.left);
        if (visible > r.width * 0.5) {
          if (first === null) first = i;
          last = i;
        }
      });
      if (first === null) {
        var step = slideStep() || 1;
        first = clamp(Math.round(viewport.scrollLeft / step), 0, slides.length - 1);
        last = first;
      }
      if (countEl) {
        countEl.textContent = first === last
          ? pad2(first + 1) + ' / ' + pad2(slides.length)
          : pad2(first + 1) + '–' + pad2(last + 1) + ' / ' + pad2(slides.length);
      }
      dots.forEach(function (dot, i) {
        if (i === first) dot.setAttribute('aria-current', 'true');
        else dot.removeAttribute('aria-current');
      });
      if (prevBtn) prevBtn.disabled = viewport.scrollLeft <= 4;
      if (nextBtn) nextBtn.disabled = viewport.scrollLeft >= viewport.scrollWidth - viewport.clientWidth - 4;
    }

    function onScroll() {
      if (!raf) raf = requestAnimationFrame(updateCarousel);
    }
    viewport.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    if ('ResizeObserver' in window) new ResizeObserver(onScroll).observe(viewport);

    if (prevBtn) {
      prevBtn.addEventListener('click', function () {
        var step = slideStep();
        var current = Math.round(viewport.scrollLeft / (step || 1));
        scrollToSlide(clamp(current - 1, 0, slides.length - 1));
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', function () {
        var step = slideStep();
        var current = Math.round(viewport.scrollLeft / (step || 1));
        scrollToSlide(clamp(current + 1, 0, slides.length - 1));
      });
    }

    viewport.addEventListener('keydown', function (e) {
      if (e.target !== viewport) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        var step = slideStep();
        var current = Math.round(viewport.scrollLeft / (step || 1));
        scrollToSlide(clamp(current + 1, 0, slides.length - 1));
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        var st = slideStep();
        var cur = Math.round(viewport.scrollLeft / (st || 1));
        scrollToSlide(clamp(cur - 1, 0, slides.length - 1));
      }
    });

    function renderDialog(index) {
      dialogIndex = (index + slides.length) % slides.length;
      var slide = slides[dialogIndex];
      var btn = $('.poster-open', slide);
      var sourceCanvas = btn && $('.poster-canvas', btn);
      if (dlgCanvas && sourceCanvas) {
        dlgCanvas.innerHTML = sourceCanvas.innerHTML;
        dlgCanvas.setAttribute('aria-hidden', 'true');
      }
      if (dlgTitle) dlgTitle.textContent = slide.getAttribute('data-title') || '';
      if (dlgCaption) dlgCaption.textContent = slide.getAttribute('data-caption') || '';
      if (dlgNote) dlgNote.innerHTML = slide.getAttribute('data-note') || '';
      if (dlgCount) dlgCount.textContent = pad2(dialogIndex + 1) + ' / ' + pad2(slides.length);
      if (dialog.open) {
        requestAnimationFrame(function () {
          fitPosterFrame(dlgFrame);
          requestAnimationFrame(function () { fitPosterFrame(dlgFrame); });
        });
      }
    }

    function openDialog(index) {
      opener = document.activeElement;
      renderDialog(index);
      if (typeof dialog.showModal === 'function') {
        if (!dialog.open) dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
      document.documentElement.style.overflow = 'hidden';
      if (dlgClose) dlgClose.focus();
      requestAnimationFrame(function () {
        fitPosterFrame(dlgFrame);
        requestAnimationFrame(function () { fitPosterFrame(dlgFrame); });
      });
    }

    function closeDialog() {
      if (typeof dialog.close === 'function') {
        if (dialog.open) dialog.close();
      } else {
        dialog.removeAttribute('open');
        onDialogClosed();
      }
    }

    function onDialogClosed() {
      document.documentElement.style.overflow = '';
      if (opener && typeof opener.focus === 'function') opener.focus();
      opener = null;
    }

    slides.forEach(function (slide, i) {
      var btn = $('.poster-open', slide);
      if (!btn) return;
      btn.addEventListener('click', function () { openDialog(i); });
      btn.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
          e.preventDefault();
          openDialog(i);
        }
      });
    });

    if (dlgClose) dlgClose.addEventListener('click', closeDialog);
    if (dlgPrev) dlgPrev.addEventListener('click', function () { renderDialog(dialogIndex - 1); });
    if (dlgNext) dlgNext.addEventListener('click', function () { renderDialog(dialogIndex + 1); });

    dialog.addEventListener('click', function (e) {
      if (e.target === dialog) closeDialog();
    });
    dialog.addEventListener('close', onDialogClosed);

    dialog.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); renderDialog(dialogIndex - 1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); renderDialog(dialogIndex + 1); }
    });

    /* Fit sheet transforms, and re-fit when frames resize (carousel/dialog). */
    fitPosterFrames();
    if ('ResizeObserver' in window) {
      $$('.poster-frame').forEach(function (frame) {
        new ResizeObserver(function () { fitPosterFrame(frame); }).observe(frame);
      });
    }
    window.addEventListener('resize', fitPosterFrames);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(fitPosterFrames);
    }
    updateCarousel();
    window.addEventListener('load', function () {
      fitPosterFrames();
      updateCarousel();
    }, { once: true });
  })();
})();
