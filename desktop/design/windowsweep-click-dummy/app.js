/* ============================================================================
   windowsweep desktop dummy - the shell
   Loaded SYNCHRONOUSLY from <head> (no defer), so the axis pass runs before the
   body is parsed and therefore before first paint - while still keeping ONE axis
   table. Appearance applied late is a colour flash; density or text size applied
   late is a REFLOW.

   🔴 This file OWNS every piece of shared chrome it drives - the rail, the theme
   panel and its toggle, the toast stack. Nothing is hand-copied
   into a page (click-dummy pitfall 4: four silent defects in one dummy, of which
   the owner saw one). Zero innerHTML; createElement + textContent only.
   ============================================================================ */
(function () {
  'use strict';

  var NS = 'wsdummy';
  var PREFS_KEY = 'prefs';

  /* The checked-in classic bundle is built from desktop's installed
     strata-storage package so the dummy also works over file://. */
  var storage = window.WindowSweepStrata.defineStorage({
    namespace: NS,
    adapters: { localStorage: {}, memory: {} },
    defaultStorages: ['localStorage', 'memory']
  });
  var adapter = 'localStorage';
  try {
    storage.setSync('__probe', 'x', { storage: adapter });
    if (storage.getSync('__probe', { storage: adapter }) !== 'x') throw new Error('Storage probe failed');
    storage.removeSync('__probe', { storage: adapter });
  } catch (e) { adapter = 'memory'; }
  var store = {
    backend: adapter,
    get: function (k, dflt) {
      try {
        var value = storage.getSync(k, { storage: adapter });
        if (value != null) return value;
        if (adapter === 'localStorage') {
          var old = storage.importRawSync(NS + ':' + k, k, { storage: adapter });
          if (old != null) {
            var parsed = JSON.parse(old);
            if (parsed && typeof parsed === 'object' && 'v' in parsed) {
              storage.setSync(k, parsed.v, { storage: adapter });
              return parsed.v;
            }
          }
        }
      } catch (e) { /* a damaged demo value falls back to the supplied default */ }
      return dflt;
    },
    set: function (k, v) {
      try { storage.setSync(k, v, { storage: adapter }); }
      catch (e) {
        adapter = 'memory'; this.backend = adapter;
        storage.setSync(k, v, { storage: adapter });
      }
    },
    clearAll: function () {
      storage.clearSync({ storage: adapter });
    }
  };

  /* -------------------------------------------------------------------------
     🔴 THE AXIS REGISTRY - ONE table. The pre-paint pass iterates it, the panel
     renders from it, one applyAxis() writes it. Adding an axis is one row, so an
     axis cannot be half-added. The recorded failure this prevents: a project
     whose CSS was byte-faithful across six axes while only three were ever
     WRITTEN to the DOM.
     ------------------------------------------------------------------------- */
  var AXES = [
    { key: 'theme',        attr: 'data-theme',         label: 'Appearance',      def: 'dark',
      values: [ {v:'light', t:'Light'}, {v:'dark', t:'Dark'}, {v:'system', t:'System'} ], preview: 'appearance' },
    { key: 'palette',      attr: 'data-palette',       label: 'Colour treatment', def: 'lime',
      values: [ {v:'lime', t:'Lime'}, {v:'sky', t:'Sky'}, {v:'plum', t:'Plum'} ], preview: 'swatch' },
    { key: 'radius',       attr: 'data-radius',        label: 'Corner radius',   def: 'medium',
      values: [ {v:'none',t:'None'}, {v:'small',t:'Small'}, {v:'medium',t:'Medium'}, {v:'large',t:'Large'}, {v:'full',t:'Full'} ], preview: 'radius' },
    { key: 'density',      attr: 'data-density',       label: 'Density',         def: 'comfortable',
      values: [ {v:'compact',t:'Compact'}, {v:'comfortable',t:'Comfortable'}, {v:'spacious',t:'Spacious'} ], preview: 'density' },
    { key: 'typeScale',    attr: 'data-type-scale',    label: 'Text size',       def: 'medium',
      values: [ {v:'small',t:'Small'}, {v:'medium',t:'Medium'}, {v:'large',t:'Large'} ], preview: 'typescale' },
    { key: 'font',         attr: 'data-font',          label: 'Typeface',        def: 'grotesque',
      values: [ {v:'grotesque',t:'Archivo'}, {v:'native',t:'Segoe'} ], preview: 'font' },
    { key: 'surfaceStyle', attr: 'data-surface-style', label: 'Panel background', def: 'solid',
      values: [ {v:'solid',t:'Solid'}, {v:'translucent',t:'Translucent'} ], preview: 'surface' },
    { key: 'motion',       attr: 'data-motion',        label: 'Motion',          def: 'system',
      values: [ {v:'system',t:'System'}, {v:'full',t:'Full'}, {v:'reduced',t:'Reduced'} ], preview: 'motion' },
    // 🔴 the ONE axis that defaults off - a product that beeps unasked gets muted
    //    at the OS level and loses the channel permanently
    { key: 'sound',        attr: 'data-sound',         label: 'Sound',           def: 'off',
      values: [ {v:'on',t:'On'}, {v:'off',t:'Off'} ], preview: 'sound' }
  ];

  var prefs = store.get(PREFS_KEY, {}) || {};

  /* URL overrides are SHOWN, never persisted - a reviewer who links
     ?palette=plum&theme=light must not have it follow them for the session. */
  var urlOverride = {};
  try {
    var q = new URLSearchParams(location.search);
    AXES.forEach(function (a) {
      var raw = q.get(a.key) || q.get(a.attr.replace(/^data-/, ''));
      if (raw && a.values.some(function (x) { return x.v === raw; })) urlOverride[a.key] = raw;
    });
  } catch (e) { /* ignore */ }

  function axisValue(key) {
    if (key in urlOverride) return urlOverride[key];
    var a = AXES.filter(function (x) { return x.key === key; })[0];
    if (!a) return undefined;
    var v = prefs[key];
    return a.values.some(function (x) { return x.v === v; }) ? v : a.def;
  }

  function resolveAppearance() {
    var t = axisValue('theme');
    if (t === 'system') {
      try { return matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'; }
      catch (e) { return 'dark'; }
    }
    return t;
  }

  /* 🔴 ONE apply path, iterating the ONE table. Nothing writes an axis attribute
     anywhere else in this codebase. */
  function applyAllAxes() {
    var el = document.documentElement;
    AXES.forEach(function (a) { el.setAttribute(a.attr, axisValue(a.key)); });
    el.setAttribute('data-appearance', resolveAppearance());   // the RESOLVED value
    el.style.colorScheme = resolveAppearance();
  }
  applyAllAxes();                                              // <- before first paint

  try {
    matchMedia('(prefers-color-scheme: light)').addEventListener('change', function () {
      if (axisValue('theme') === 'system') applyAllAxes();
    });
  } catch (e) { /* ignore */ }

  function setAxis(key, v) {
    delete urlOverride[key];
    prefs[key] = v;
    store.set(PREFS_KEY, prefs);
    applyAllAxes();
    renderPanelState();
  }

  /* -------------------------------------------------------------------------
     The motion decision consults BOTH the axis and the OS. A media query cannot
     see the axis, so anything that asks the query directly lets the setting
     appear in the panel, persist correctly, and change nothing.
     ------------------------------------------------------------------------- */
  function prefersReducedMotion() {
    var m = axisValue('motion');
    if (m === 'reduced') return true;
    if (m === 'full') return false;
    try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }

  /* -------------------------------------------------------------------------
     NAVIGATION - single source. One project hand-copied its sidebar into 31
     files, ended up with five divergent navigations, and only 38 of 49 pages
     were reachable by clicking.
     ------------------------------------------------------------------------- */
  var NAV = [
    { group: 'Reclaim' },
    { href: 'index.html',     label: 'Home',      icon: 'home' },
    { href: 'sections.html',  label: 'Sections',  icon: 'list',  count: 'sections' },
    { href: 'picker.html',    label: 'Choose',    icon: 'user',  count: 'interactive' },
    { href: 'run.html',       label: 'Run',       icon: 'play' },
    { group: 'Records' },
    { href: 'history.html',   label: 'History',   icon: 'clock' },
    { href: 'report.html',    label: 'Reports',   icon: 'doc' },
    { group: 'You' },
    { href: 'account.html',   label: 'Account',   icon: 'user' },
    { href: 'plans.html',     label: 'Plans',     icon: 'doc' },
    { href: 'plans.html?tab=team', label: 'Team', icon: 'user' },
    { href: 'settings.html',  label: 'Settings',  icon: 'gear' },
    { href: 'elevation.html', label: 'Admin',     icon: 'backend' },
    { group: 'Prototype' },
    { href: 'pages.html',     label: 'Contents',  icon: 'list' },
    { href: 'gallery.html',   label: 'Components', icon: 'doc' }
  ];

  var ICONS = {
    home: 'M3 9.5 10 4l7 5.5V16a1 1 0 0 1-1 1h-4v-4H8v4H4a1 1 0 0 1-1-1z',
    list: 'M6 5h11M6 10h11M6 15h11M3 5h.01M3 10h.01M3 15h.01',
    play: 'M6 4l10 6-10 6z',
    clock: 'M10 3a7 7 0 1 0 0 14A7 7 0 0 0 10 3zm0 3.4V10l2.6 1.6',
    doc: 'M5 3h6l4 4v10H5zM11 3v4h4',
    user: 'M10 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM4 17c0-3 2.7-4.6 6-4.6s6 1.6 6 4.6',
    gear: 'M10 12.6a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 0 0 0 5.2zM10 2.6v1.8M10 15.6v1.8M17.4 10h-1.8M4.4 10H2.6M15.2 4.8l-1.3 1.3M6.1 13.9l-1.3 1.3M15.2 15.2l-1.3-1.3M6.1 6.1 4.8 4.8',
    sun: 'M10 13.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM10 1.8v1.6M10 16.6v1.6M18.2 10h-1.6M3.4 10H1.8M15.8 4.2l-1.1 1.1M5.3 14.7l-1.1 1.1M15.8 15.8l-1.1-1.1M5.3 5.3 4.2 4.2',
    close: 'M5 5l10 10M15 5 5 15',
    min: 'M4 10h12',
    max: 'M5 5h10v10H5z',
    menu: 'M3 6h14M3 10h14M3 14h14',
    tour: 'M10 2v3M10 15v3M2 10h3M15 10h3M7 7a3 3 0 1 1 5 2.4c-1.2.8-2 1.3-2 2.6M10 15h.01',
    /* The Admin rail entry has always named this icon (NAV below) and the map never
       defined it, so svgIcon fell back to 'doc' - the same mark as Reports and
       Components. Drawn now, the path the app draws (GATE 4 round 8 prep). */
    backend: 'M3 5h14v4H3zM3 11h14v4H3zM6 7h.01M6 13h.01'
  };

  function svgIcon(name, size) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 20 20');
    s.setAttribute('fill', 'none');
    s.setAttribute('stroke', 'currentColor');
    s.setAttribute('stroke-width', '1.6');
    s.setAttribute('stroke-linecap', 'round');
    s.setAttribute('stroke-linejoin', 'round');
    s.setAttribute('aria-hidden', 'true');
    if (size) { s.style.width = size + 'px'; s.style.height = size + 'px'; }
    var p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', ICONS[name] || ICONS.doc);
    s.appendChild(p);
    return s;
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function currentPage() {
    var f = location.pathname.split('/').pop();
    return f && f.length ? f : 'index.html';
  }

  function buildRail(mount) {
    if (!mount || mount.dataset.built === '1') return;
    mount.dataset.built = '1';
    /* The drawer button's aria-controls names this (D-54). */
    if (!mount.id) mount.id = 'ws-rail';
    var here = currentPage();
    NAV.forEach(function (item) {
      if (item.group) { mount.appendChild(el('div', 'rail-group caps', item.group)); return; }
      var a = el('a', 'rail-item');
      a.href = item.href;
      a.appendChild(svgIcon(item.icon));
      a.appendChild(el('span', null, item.label));
      /* 1.5.0: counted from seed.js as Shell.tsx counts the engine's catalogue; the
         literals here had stayed at 1.1.0's 26 and 4. */
      var S = window.wsSeed;
      if (item.count && S) a.appendChild(el('span', 'rail-badge', String(item.count === 'sections' ? S.SECTIONS.length
        : S.SECTIONS.filter(function (s) { return s.batch === 'interactive'; }).length)));
      if (item.soon) {
        a.appendChild(el('span', 'rail-badge', 'soon'));
        a.setAttribute('aria-disabled', 'true');
        a.addEventListener('click', function (ev) {
          ev.preventDefault();
          toast('That screen is in the next batch of this dummy – the direction is what is under review now.');
        });
      }
      if ((item.href === here && !(here === 'plans.html' && new URLSearchParams(location.search).get('tab') === 'team')) || (here === 'plans.html' && item.href.indexOf('plans.html?tab=') === 0 && new URLSearchParams(location.search).get('tab') === 'team')) a.setAttribute('aria-current', 'page');
      mount.appendChild(a);
    });

    // the rail had ~500px of dead space below the nav; a compact readout uses it and
    // keeps the number in view on every screen, not only Home
    var foot = el('div', 'rail-foot');
    foot.appendChild(el('span', 'caps ink-3', 'Reclaimable'));
    var big = el('span', 'num t-md wide accent-ink');
    big.setAttribute('data-ws-text', 'reclaimBtn');
    big.textContent = '-';
    foot.appendChild(big);
    var sub = el('span', 't-xs ink-3');
    sub.appendChild(el('span', null, 'across '));
    var n = el('span', 'num');
    n.setAttribute('data-ws-text', 'sectionCount');
    n.textContent = '0';
    sub.appendChild(n);
    sub.appendChild(el('span', null, ' sections'));
    foot.appendChild(sub);
    mount.appendChild(foot);
    if (here !== 'splash.html' && here !== 'consent.html') {
      var walk = el('a', 'rail-item', 'Walk through windowsweep');
      walk.href = 'walkthrough.html';
      walk.setAttribute('data-ws-walkthrough-link', '');
      mount.appendChild(walk);
    }
  }

  /* -------------------------------------------------------------------------
     THE ONE THEME PANEL. Built here, by the same code that drives it, behind an
     idempotent guard - and its toggle is injected into a container whose name is
     the SAME on every page (pitfall 10: a whole preferences UI present in the DOM
     and unreachable, because two shells called the action cluster different
     things).
     ------------------------------------------------------------------------- */
  var panelEls = null;

  function buildPanel() {
    if (document.querySelector('.sheet[data-ws-panel]')) return;

    var scrim = el('div', 'sheet-scrim');
    scrim.hidden = true;
    var sheet = el('aside', 'sheet');
    sheet.hidden = true;
    sheet.setAttribute('data-ws-panel', '');
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.setAttribute('aria-label', 'Appearance');

    var hd = el('div', 'sheet-hd');
    hd.appendChild(el('h2', 't-md', 'Appearance'));
    var close = el('button', 'btn btn-ghost btn-sm');
    close.style.marginInlineStart = 'auto';
    close.setAttribute('aria-label', 'Close appearance panel');
    close.appendChild(svgIcon('close', 14));
    hd.appendChild(close);
    sheet.appendChild(hd);

    var bd = el('div', 'sheet-bd');
    AXES.forEach(function (a) {
      var wrap = el('div');
      var lab = el('span', 'axis-name caps', a.label);
      lab.id = 'axis-' + a.key;
      wrap.appendChild(lab);
      var group = el('div', 'cards');
      group.setAttribute('role', 'radiogroup');
      group.setAttribute('aria-labelledby', lab.id);
      a.values.forEach(function (val) {
        var card = el('button', 'card-sel');
        card.type = 'button';
        card.setAttribute('role', 'radio');
        card.dataset.axis = a.key;
        card.dataset.value = val.v;
        card.appendChild(previewFor(a, val.v));
        card.appendChild(el('span', null, val.t));
        card.addEventListener('click', function () { setAxis(a.key, val.v); });
        group.appendChild(card);
      });
      wrap.appendChild(group);
      bd.appendChild(wrap);
    });

    var note = el('p', 't-xs ink-3');
    note.textContent = 'Saved to this machine. Add ?palette=plum&theme=light to any link to show a look ' +
                       'without saving it.';
    bd.appendChild(note);
    sheet.appendChild(bd);

    document.body.appendChild(scrim);
    document.body.appendChild(sheet);
    panelEls = { scrim: scrim, sheet: sheet };

    function closePanel() {
      scrim.hidden = true; sheet.hidden = true;
      var t = document.querySelector('[data-ws-theme-toggle]');
      if (t) t.focus();
    }
    scrim.addEventListener('click', closePanel);
    close.addEventListener('click', closePanel);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !sheet.hidden) closePanel();
    });
    renderPanelState();
  }

  /* 🔴 Each card previews its OWN value - a radius card drawn at its radius, a
     treatment card showing that treatment's real surface/ink/accent triad. A
     card that only carries a word is a dropdown wearing a border. */
  function previewFor(axis, v) {
    var p = el('span', 'prev');
    if (axis.preview === 'radius') {
      var r = el('span', 'prev-radius');
      r.style.borderRadius = ({ none: '0', small: '2px', medium: '4px', large: '7px', full: '9px' })[v];
      p.appendChild(r);
    } else if (axis.preview === 'swatch') {
      var sw = el('span', 'prev-swatch');
      ['--c-panel', '--c-ink-2', '--c-accent'].forEach(function (tok) {
        var i = el('i');
        // read the value FROM that treatment, not from the live one
        i.style.background = 'var(' + tok + ')';
        sw.appendChild(i);
      });
      sw.setAttribute('data-palette', v);
      sw.setAttribute('data-appearance', resolveAppearance());
      p.appendChild(sw);
    } else if (axis.preview === 'density') {
      var d = el('span', 'prev-density');
      var gap = ({ compact: '2px', comfortable: '4px', spacious: '6px' })[v];
      d.style.gap = gap;
      for (var i2 = 0; i2 < 3; i2++) d.appendChild(el('i'));
      p.appendChild(d);
    } else if (axis.preview === 'typescale') {
      var t = el('span', null, 'Ag');
      t.style.fontSize = ({ small: '10px', medium: '13px', large: '17px' })[v];
      t.style.fontFamily = 'var(--ff-display)';
      p.appendChild(t);
    } else if (axis.preview === 'font') {
      var f = el('span', null, 'Ag');
      f.style.fontSize = '14px';
      f.style.fontFamily = v === 'native'
        ? "'Segoe UI Variable Display','Segoe UI',system-ui,sans-serif"
        : "'Archivo','Segoe UI',system-ui,sans-serif";
      p.appendChild(f);
    } else if (axis.preview === 'appearance') {
      var ap = el('span', 'prev-appearance');
      var l = el('i'), rr = el('i');
      l.style.background = v === 'dark' ? 'oklch(.2 0 0)' : 'oklch(.97 0 0)';
      rr.style.background = v === 'light' ? 'oklch(.97 0 0)' : 'oklch(.2 0 0)';
      ap.appendChild(l); ap.appendChild(rr);
      p.appendChild(ap);
    } else if (axis.preview === 'surface') {
      var s2 = el('span', 'prev-radius');
      s2.style.borderRadius = '3px';
      s2.style.background = v === 'translucent'
        ? 'color-mix(in oklab, var(--c-ink) 22%, transparent)'
        : 'var(--c-ink-3)';
      s2.style.borderColor = 'transparent';
      p.appendChild(s2);
    } else if (axis.preview === 'motion') {
      p.appendChild(el('span', null, v === 'reduced' ? '||' : (v === 'full' ? '>>>' : '>>')));
    } else if (axis.preview === 'sound') {
      p.appendChild(el('span', null, v === 'on' ? '♪' : '—'));
    }
    return p;
  }

  function renderPanelState() {
    document.querySelectorAll('.card-sel[data-axis]').forEach(function (c) {
      var on = axisValue(c.dataset.axis) === c.dataset.value;
      c.setAttribute('aria-checked', on ? 'true' : 'false');
      c.tabIndex = on ? 0 : -1;
    });
    document.querySelectorAll('.prev-swatch[data-palette]').forEach(function (s) {
      s.setAttribute('data-appearance', resolveAppearance());
    });
  }

  function openPanel() {
    buildPanel();
    if (!panelEls) return;
    panelEls.scrim.hidden = false;
    panelEls.sheet.hidden = false;
    renderPanelState();
    var first = panelEls.sheet.querySelector('.card-sel[aria-checked="true"]');
    if (first) first.focus();
  }

  /* -------------------------------------------------------------------------
     TOASTS - the fallback channel, for what happens ELSEWHERE. A visible state
     change at the control is always preferred.
     ------------------------------------------------------------------------- */
  function toastMount() {
    var m = document.querySelector('.toasts');
    if (!m) {
      m = el('div', 'toasts');
      m.setAttribute('aria-live', 'polite');
      document.body.appendChild(m);
    }
    return m;
  }

  function toast(msg, opts) {
    opts = opts || {};
    var m = toastMount();
    var t = el('div', 'toast');
    if (opts.assertive) t.setAttribute('role', 'alert');
    t.appendChild(el('span', null, msg));
    if (opts.undo) {
      var u = el('button', 'btn btn-sm undo', 'Undo');
      u.addEventListener('click', function () { opts.undo(); t.remove(); });
      t.appendChild(u);
    }
    m.appendChild(t);
    setTimeout(function () { t.remove(); }, opts.undo ? 8000 : 4200);
    return t;
  }

  /* -------------------------------------------------------------------------
     GATES. §12f: none of this class of defect has a gate unless one is built, so
     these run on demand from demo.js and each is designed to be watched failing.
     ------------------------------------------------------------------------- */
  var gates = {
    /* The table, the rendered panel and the DOM must agree on the SAME count.
       Asserting an axis is "declared" is what passed while five of nine were
       never written - so this reads the live attribute off <html>. */
    axes: function () {
      var missing = [], mismatched = [];
      AXES.forEach(function (a) {
        var live = document.documentElement.getAttribute(a.attr);
        if (live == null) { missing.push(a.key); return; }
        if (live !== axisValue(a.key)) mismatched.push(a.key + '=' + live);
      });
      var cards = new Set();
      document.querySelectorAll('.card-sel[data-axis]').forEach(function (c) { cards.add(c.dataset.axis); });
      return {
        pass: missing.length === 0 && mismatched.length === 0 && cards.size === AXES.length,
        declared: AXES.length, written: AXES.length - missing.length, inPanel: cards.size,
        missing: missing, mismatched: mismatched
      };
    },

    /* This checks the package's scoped key list; the review command in README
       also reads the physical browser key outside application code. */
    storageNamespace: function () {
      store.set('__gate', 'x');
      var keys = storage.keysSync({ storage: adapter });
      var ok = store.get('__gate', null) === 'x' && keys.indexOf('__gate') !== -1;
      storage.removeSync('__gate', { storage: adapter });
      return { pass: ok, logicalKey: '__gate', backend: store.backend,
               physicalKeyProof: 'Run the browser probe in design/README.md' };
    },

    /* 🔴 documentElement.scrollWidth returns the viewport width whatever overflows
       when html is overflow-x:clip - it hid a 775px topbar in a 320px viewport.
       Walk the elements instead. */
    overflow: function () {
      var vw = document.documentElement.clientWidth, bad = [], skipped = 0;
      /* 🔴 A FIXED ANCESTOR counts, not only a fixed element. The off-canvas drawer
         is position:fixed and translated -100%, so it is correctly off-screen - but
         its 36 descendants are statically positioned inside it and a naive
         `position === 'fixed'` test reports every one of them as an overflow. That
         over-reporting is the gate's own bug, and it is the shape a new gate almost
         always has first. */
      function inFixed(n) {
        for (var p = n; p && p !== document.body; p = p.parentElement) {
          if (getComputedStyle(p).position === 'fixed') return true;
        }
        return false;
      }
      document.querySelectorAll('body *').forEach(function (n) {
        var r = n.getBoundingClientRect();
        if (r.width === 0) return;
        if (!(r.right > vw + 1.5 || r.left < -1.5)) return;
        // wide content is allowed to scroll inside its OWN container, never the body
        if (n.closest('.xscroll, .logview, .toasts')) { skipped++; return; }
        if (inFixed(n)) { skipped++; return; }
        bad.push(n.tagName.toLowerCase() + '.' + (typeof n.className === 'string' ? n.className : '') +
                 ' @' + Math.round(r.right));
      });
      return { pass: bad.length === 0, viewport: vw, offenders: bad.slice(0, 12),
               count: bad.length, allowed: skipped };
    }
  };

  /* -------------------------------------------------------------------------
     THE TITLE BAR is built here too, for the same reason the panel is. Copied
     into three pages by hand it would work on all three today and lose its
     [data-ws-actions] mount on one of them the first time a page is edited -
     which is pitfall 10 exactly: a complete preferences UI present in the DOM
     and unreachable, with nothing erroring.
     ------------------------------------------------------------------------- */
  function buildTitlebar(bar) {
    if (!bar || bar.dataset.built === '1') return;
    bar.dataset.built = '1';
    var licenceInactive = currentPage() === 'licence-inactive.html';

    /* GATE 4 round 8, D-54: the button says what it opens and whether it is open
       (aria-controls, aria-expanded), and Escape closes the drawer, since it covers
       the content while open - what the window already does. */
    var drawer = el('button', 'btn btn-ghost btn-sm tb-interactive drawer-btn');
    drawer.setAttribute('aria-label', 'Menu');
    drawer.setAttribute('aria-controls', 'ws-rail');
    drawer.setAttribute('aria-expanded', 'false');
    drawer.appendChild(svgIcon('menu', 15));
    function setDrawer(open) {
      document.documentElement.setAttribute('data-drawer', open ? 'open' : 'closed');
      drawer.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    drawer.addEventListener('click', function () {
      setDrawer(document.documentElement.getAttribute('data-drawer') !== 'open');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && document.documentElement.getAttribute('data-drawer') === 'open') setDrawer(false);
    });
    if (!licenceInactive) bar.appendChild(drawer);

    var svgNS = 'http://www.w3.org/2000/svg';
    var mark = document.createElementNS(svgNS, 'svg');
    mark.setAttribute('class', 'tb-mark');
    mark.setAttribute('viewBox', '0 0 24 24');
    mark.setAttribute('fill', 'none');
    mark.setAttribute('aria-hidden', 'true');
    [['M2 17c4.5 0 5-9 10-9s5.5 6 10 6', '3.4', '1'],
     ['M2 21c4.5 0 5-6 10-6s5.5 4 10 4', '2', '.45']].forEach(function (d) {
      var p = document.createElementNS(svgNS, 'path');
      p.setAttribute('d', d[0]);
      p.setAttribute('stroke', 'var(--c-accent)');
      p.setAttribute('stroke-width', d[1]);
      p.setAttribute('stroke-linecap', 'round');
      p.setAttribute('opacity', d[2]);
      mark.appendChild(p);
    });
    bar.appendChild(mark);

    bar.appendChild(el('span', 'tb-title', 'windowsweep'));

    var ver = el('span', 'badge badge-outline mono', '1.1.0');
    ver.setAttribute('data-ws-text', 'engineVersion');
    bar.appendChild(ver);

    if (!licenceInactive) {
      bar.appendChild(el('span', 'tb-sep only-wide'));
      var user = el('span', 'badge badge-neutral only-wide', 'standard user');
      user.title = 'Admin sections need a Windows permission prompt this window cannot answer.';
      bar.appendChild(user);
      bar.appendChild(el('span', 'badge badge-warn only-wide', 'design dummy · demo data'));
    }

    // the ONE mount point the theme toggle goes into, with ONE name, everywhere
    var actions = el('div', 'wincontrols tb-interactive');
    actions.setAttribute('data-ws-actions', '');
    bar.appendChild(actions);

    var wc = el('div', 'wincontrols tb-interactive');
    [['min', 'Minimise', ''], ['max', 'Maximise', ''], ['close', 'Close', ' wc-close']].forEach(function (c) {
      var b = el('button', 'wc' + c[2]);
      b.setAttribute('aria-label', c[1]);
      b.appendChild(svgIcon(c[0], 13));
      wc.appendChild(b);
    });
    bar.appendChild(wc);
  }

  /* Shared 1.4.0 legal and release surfaces. One owner builds each piece on every
     page; URL parameters drive review states and never become saved preferences. */
  function buildNotices() {
    var q = new URLSearchParams(location.search);
    var here = currentPage();
    var release = q.get('release');
    if (release === 'clear') { store.set('releaseNoticeDismissed:1.4.0', false); return; }
    /* THE LEGAL BAR (N-001) is the first-run surface: the Consent screen is retired
       (N-016) and nothing routes to it. Seen THE MOMENT IT SHOWS on this PC
       (`legalSeen:device`) and on the signed-in account (`legalSeen:account:<email>`,
       the stand-in for mark_legal_notice_seen()); either side teaches the other, so a
       second machine or a later sign-in never shows it again. Never on a task page,
       and such a page marks nothing. `?legal=1` previews it and marks nothing. */
    var legalPreview = q.get('legal') === '1';
    var taskPage = ['run.html', 'picker.html', 'elevation.html', 'splash.html', 'consent.html', 'licence-inactive.html'].indexOf(here) !== -1;
    var account = window.wsdb && window.wsdb.facts.signedIn && window.wsdb.facts.email;
    var accountKey = account ? 'legalSeen:account:' + String(account).toLowerCase() : null;
    var seenDevice = store.get('legalSeen:device', null), seenAccount = accountKey ? store.get(accountKey, null) : null;
    if (accountKey && seenDevice && !seenAccount) store.set(accountKey, seenDevice);
    if (seenAccount && !seenDevice) store.set('legalSeen:device', seenAccount);
    if (!release && !taskPage && (legalPreview || !(seenDevice || seenAccount)) && !document.querySelector('[data-ws-legal]')) {
      /* drawn by legal-bar.js, loaded only now (as tours.js is), which marks it seen once it is drawn */
      var markSeen = legalPreview ? null : function () {
        var seenAt = new Date().toISOString();
        store.set('legalSeen:device', seenAt);
        if (accountKey) store.set(accountKey, seenAt);
      };
      /* read by boot()'s tour hint, which waits for the bar to close (D90): two notes never stack */
      window.wsLegalPending = true;
      var legalJs = document.createElement('script');
      legalJs.src = 'legal-bar.js';
      legalJs.onload = function () { if (window.wsLegal) window.wsLegal.show(markSeen); };
      document.head.appendChild(legalJs);
    }

    if (!release || document.querySelector('[data-ws-release]')) return;
    if (release === 'notice' && store.get('releaseNoticeDismissed:1.4.0', false)) return;
    var block = release !== 'notice';
    var host = el('section', block ? 'ws-release-block' : 'ws-release-notice');
    host.setAttribute('data-ws-release', '');
    host.setAttribute('role', block ? 'dialog' : 'status');
    if (block) { host.setAttribute('aria-modal', 'true'); host.setAttribute('aria-labelledby', 'ws-release-title'); }
    var box = el('div', 'panel pad ws-release-box');
    box.appendChild(el('p', 'caps ink-3', 'Design dummy · release gate'));
    var title = el('h2', 't-lg wide', block ? 'windowsweep 1.4.0 is required.' : 'windowsweep 1.4.0 is required from the next start.');
    title.id = 'ws-release-title'; box.appendChild(title);
    box.appendChild(el('p', 't-sm', block
      ? release === 'next' ? 'It was announced in an earlier session. From this start, nothing else in windowsweep works until it is installed.' : 'Nothing else in windowsweep works until it is installed.'
      : 'Until then, this copy works as it does now. Update now installs it and restarts windowsweep.'));
    if (block) {
      var reason = el('p', 'ws-release-reason', q.get('reason') || '{{reason}}');
      box.appendChild(reason);
      box.appendChild(el('p', 'mono t-sm ink-3', 'Running 1.3.2 · required 1.4.0'));
      box.appendChild(el('p', 't-sm ink-3', 'Your settings and history are untouched.'));
    }
    var status = el('p', 't-sm'); status.setAttribute('role', 'status'); box.appendChild(status);
    if (release === 'offline') status.textContent = 'This machine is offline. Reconnect, then try the update again.';
    if (release === 'failed') status.textContent = 'The update did not install: {{message}}';
    var actions = el('div', 'ws-release-actions');
    var update = el('button', 'btn btn-primary', release === 'offline' || release === 'failed' ? 'Try again' : block ? 'Update' : 'Update now'); update.type = 'button';
    update.addEventListener('click', function () {
      update.dataset.state = 'pending'; status.textContent = 'Downloading 1.4.0 · 0%';
      setTimeout(function () { status.textContent = 'Downloaded and verified.'; update.dataset.state = 'done'; }, 750);
      setTimeout(function () { status.textContent = 'Installing. windowsweep restarts when it finishes.'; }, 1500);
      setTimeout(function () { store.set('releaseNoticeDismissed:1.4.0', false); location.href = here; }, 2600);
    });
    actions.appendChild(update);
    if (!block) {
      var later = el('button', 'btn', 'Later'); later.type = 'button'; later.addEventListener('click', function () { store.set('releaseNoticeDismissed:1.4.0', true); host.remove(); }); actions.appendChild(later);
    }
    box.appendChild(actions);
    if (release === 'failed') {
      var fallback = el('p', 't-sm ink-3', 'If the retry fails while connected, download the installer from the release page and run it.');
      box.appendChild(fallback);
      var link = el('a', 'lnk t-sm', 'Open the release page'); link.href = 'https://github.com/aoneahsan/windowsweep/releases'; link.target = '_blank'; link.rel = 'noopener'; link.appendChild(el('span', 'visually-hidden', ' (opens in a new tab)')); box.appendChild(link);
      box.appendChild(el('p', 't-sm ink-3', 'If the installer also fails, open a support issue.'));
      var support = el('a', 'lnk t-sm', 'Open support issues'); support.href = 'https://github.com/aoneahsan/windowsweep/issues'; support.target = '_blank'; support.rel = 'noopener'; support.appendChild(el('span', 'visually-hidden', ' (opens in a new tab)')); box.appendChild(support);
    }
    host.appendChild(box); document.body.appendChild(host);
    if (block) { var app = document.querySelector('.app'); if (app) app.inert = true; update.focus(); }
  }

  /* The lowest version still accepted (update flow layer 3), read from Native Update. The release gate
     speaks first. ?floor=observe (no limit named) · starts (2 left) · last (the next start) · block */
  function buildFloor() {
    var floor = new URLSearchParams(location.search).get('floor');
    if (!floor || document.querySelector('[data-ws-release]')) return;
    var block = floor === 'block';
    var host = el('section', block ? 'ws-release-block' : 'ws-release-notice');
    host.setAttribute('data-ws-floor', '');
    host.setAttribute('role', block ? 'alertdialog' : 'status');
    if (block) { host.setAttribute('aria-modal', 'true'); host.setAttribute('aria-labelledby', 'ws-floor-title'); }
    var box = el('div', 'panel pad ws-release-box');
    box.appendChild(el('p', 'caps ink-3', 'Release update'));
    var title = el('h2', 't-lg wide', block ? 'windowsweep 1.6.0 or newer is required.' : 'This copy of windowsweep is old.');
    title.id = 'ws-floor-title'; box.appendChild(title);
    box.appendChild(el('p', 't-sm', block ? 'Nothing else in windowsweep works until it is installed.'
      : floor === 'starts' ? 'It is 1.5.0. Starts left before 1.6.0 or newer is required: 2.'
      : floor === 'last' ? 'It is 1.5.0. The next start needs 1.6.0 or newer.'
      : 'It is 1.5.0. Install 1.6.0 or newer when no cleanup is running.'));
    if (block) {
      box.appendChild(el('p', 'mono t-sm ink-3', 'Running 1.5.0 · required 1.6.0'));
      box.appendChild(el('p', 't-sm ink-3', 'Your settings and history are untouched.'));
    }
    var status = el('p', 't-sm'); status.setAttribute('role', 'status'); box.appendChild(status);
    var actions = el('div', 'ws-release-actions');
    var update = el('button', 'btn btn-primary', block ? 'Update' : 'Update now'); update.type = 'button';
    update.addEventListener('click', function () {
      update.disabled = true; status.textContent = 'Checking for the update…';
      setTimeout(function () { status.textContent = 'Downloading 1.6.0 · 40%'; }, 700);
      setTimeout(function () { status.textContent = 'Installing. windowsweep restarts when it finishes.'; }, 1500);
      setTimeout(function () { location.href = location.pathname; }, 2600);
    });
    actions.appendChild(update);
    if (!block) {
      var later = el('button', 'btn', 'Later'); later.type = 'button';
      later.addEventListener('click', function () { host.remove(); }); actions.appendChild(later);
    }
    box.appendChild(actions); host.appendChild(box); document.body.appendChild(host);
    if (block) { var app = document.querySelector('.app'); if (app) app.inert = true; update.focus(); }
  }

  /* ------------------------------------------------------------------------- */
  function boot() {
    buildTitlebar(document.querySelector('[data-ws-titlebar]'));
    buildRail(document.querySelector('[data-ws-rail]'));
    buildPanel();
    buildNotices();
    buildFloor();

    // the theme toggle is injected by the SAME owner that builds the panel and the
    // bar it lands in, so the three cannot disagree
    var host = document.querySelector('[data-ws-actions]');
    var tourPages = ['index.html', 'sections.html', 'picker.html', 'run.html', 'history.html', 'report.html', 'account.html', 'settings.html', 'plans.html'];
    if (host && tourPages.indexOf(currentPage()) !== -1 && !host.querySelector('[data-ws-tour-open]')) {
      var tour = el('button', 'btn btn-ghost btn-sm tb-interactive');
      tour.type = 'button';
      tour.setAttribute('data-ws-tour-open', '');
      tour.setAttribute('aria-label', 'Tour this page');
      tour.title = 'Tour this page';
      tour.appendChild(svgIcon('tour', 15));
      host.appendChild(tour);
      if (!document.querySelector('link[href="tours.css"]')) {
        var hintCss = document.createElement('link');
        hintCss.rel = 'stylesheet'; hintCss.href = 'tours.css'; document.head.appendChild(hintCss);
      }
      var loaded = false;
      function loadTours(done) {
        if (loaded && window.wsTours) { done(); return; }
        var script = document.createElement('script');
        script.src = 'tours.js';
        script.onload = function () { loaded = true; done(); };
        document.head.appendChild(script);
      }
      tour.addEventListener('click', function () { loadTours(function () { window.wsTours.open(); }); });
      var tourParam = new URLSearchParams(location.search).get('tour');
      if (tourParam) loadTours(function () { window.wsTours.open(Number(tourParam)); });
      else if (!document.querySelector('[data-ws-release]') &&
        (currentPage() !== 'run.html' || /ready|not started/i.test((document.querySelector('[data-ws-text="runState"]') || {}).textContent || ''))) {
        var accountKey = window.wsdb && window.wsdb.facts.signedIn ? String(window.wsdb.facts.email || 'account').toLowerCase() : 'browser';
        var key = 'tourHint:' + accountKey + ':' + currentPage();
        if (!store.get(key, false)) {
          var offerHint = function () {
            store.set(key, true);
            var hint = el('div', 'ws-tour-hint');
            hint.setAttribute('role', 'status');
            hint.appendChild(el('span', null, 'New here? Take the tour.'));
            var show = el('button', 'btn btn-sm', 'Show me');
            show.type = 'button';
            show.addEventListener('click', function () { hint.remove(); tour.click(); });
            hint.appendChild(show);
            var close = el('button', 'btn btn-ghost btn-sm', 'Close');
            close.type = 'button';
            close.addEventListener('click', function () { hint.remove(); });
            hint.appendChild(close);
            host.appendChild(hint);
            var elapsed = 0;
            var timer = setInterval(function () {
              if (!hint.isConnected) { clearInterval(timer); return; }
              if (hint.matches(':hover') || hint.contains(document.activeElement)) return;
              elapsed += 1000;
              if (elapsed >= 8000) { hint.remove(); clearInterval(timer); }
            }, 1000);
          };
          /* D90: while the legal bar is up the hint waits, and comes 1.2 s after it closes,
             as the app's TourControl does - the two notes never stack */
          if (window.wsLegalPending) {
            document.addEventListener('ws-legal-closed', function () { setTimeout(offerHint, 1200); }, { once: true });
          } else offerHint();
        }
      }
    }
    if (host && !host.querySelector('[data-ws-theme-toggle]')) {
      var b = el('button', 'btn btn-ghost btn-sm tb-interactive');
      b.setAttribute('data-ws-theme-toggle', '');
      b.setAttribute('aria-label', 'Appearance settings');
      b.title = 'Appearance';
      b.appendChild(svgIcon('sun', 15));
      b.addEventListener('click', openPanel);
      host.appendChild(b);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.ws = {
    AXES: AXES, NAV: NAV,
    store: store, axisValue: axisValue, setAxis: setAxis,
    prefersReducedMotion: prefersReducedMotion,
    openPanel: openPanel, toast: toast, icon: svgIcon, el: el,
    gates: gates, ns: NS,
    resetAll: function () { store.clearAll(); location.reload(); }
  };
})();
