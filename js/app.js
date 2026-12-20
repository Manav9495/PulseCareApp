/* MP-OWNER-MARKER:6e78a41e3bb9b320 :: Owner: Manav Tyagi (Manav Portfolio) · Domain: manavportfolio.in · Contact: contact@manavportfolio.in · Personal property, education and inspiration viewing only; reuse requires prior written permission. Do not remove this marker. */
/* PulseCare mobile web app (PWA) — same shell pattern as worknest-app:
   static views in index.html toggled by showView(), floating pill tab bar,
   bottom-sheet modals, device frame on desktop / full-screen on phones.
   Screens: Home (hero quick booking, categories, popular tests, packages,
   Up Next, steps, stories, Gold, blogs, cities, FAQ) · Tests (pathology/
   radiology hub, families, test detail with sticky book bar) · Packages ·
   Booking flow (centres -> centre -> review & pay -> booking detail with
   retry/cancel) · Profile (login/sign-up/forgot).
   Shares storage keys with the PulseCare website (basket, bookings, draft,
   session, account) so state carries across on the same origin.
   Demo only — no real payments or accounts leave the browser. */
(function () {
  'use strict';

  /* The app always boots at the top of Home: never restore the browser's
     previous window scroll position over the initial view. */
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  var BASKET_KEY = 'pulsecare-basket-v1';
  var BOOKINGS_KEY = 'pulsecare-bookings-v1';
  var DRAFT_KEY = 'pulsecare-booking-draft-v1';
  var SESSION_KEY = 'pulsecare-session-v1';
  var ACCOUNT_KEY = 'pulsecare-account-v1';
  var CITY_KEY = 'pulsecare-city-v1';
  var NOTIF_KEY = 'pulsecare-notifications-v1';
  var SLOTS = ['Morning (8–11 am)', 'Afternoon (11 am–4 pm)', 'Evening (4–8 pm)'];
  var SLOT_SHORT = [
    { label: 'Morning', range: '8–11 am' },
    { label: 'Afternoon', range: '11 am–4 pm' },
    { label: 'Evening', range: '4–8 pm' }
  ];
  var NO_TAB_VIEWS = ['test', 'centres', 'centre', 'checkout', 'booking-detail'];

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function inr(n) { return '₹' + Number(n).toLocaleString('en-IN'); }
  function offPct(item) { return Math.round((1 - item.price / item.mrp) * 100); }
  function icon(id) { return '<svg class="icon" aria-hidden="true"><use href="#' + id + '"/></svg>'; }
  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function fmtDate(iso) {
    if (!iso) return '—';
    var d = new Date(String(iso).slice(0, 10) + 'T00:00:00');
    return isNaN(d) ? iso : d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  }
  function validEmail(raw) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(raw || '').trim()); }
  function validPhone(raw) {
    var digits = String(raw || '').replace(/\D/g, '');
    if (digits.length === 12 && digits.indexOf('91') === 0) digits = digits.slice(2);
    return /^[6-9]\d{9}$/.test(digits) ? digits : null;
  }
  function hashPassword(pw) {
    var h = 5381; var s = String(pw);
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return 'h' + h.toString(36);
  }
  function readJSON(key) { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; } }
  function writeJSON(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }
  function removeKey(key) { try { localStorage.removeItem(key); } catch (e) {} }
  function memberInitials(name) {
    return String(name || '?').split(' ').filter(Boolean).map(function (w) { return w[0]; }).slice(0, 2).join('').toUpperCase() || '?';
  }
  function starsRow() {
    var out = '';
    for (var i = 0; i < 5; i++) out += '<svg class="icon" aria-hidden="true"><use href="#i-star"/></svg>';
    return '<span class="stars" role="img" aria-label="Rated 5 out of 5">' + out + '</span>';
  }

  /* ---------- catalogue (reference data: js/data.js) ---------- */
  var DATA = window.PULSECARE_DATA || { pathologyGroups: [], radiologyGroups: [], packages: [], blogs: [], cities: [] };
  var CATALOG = {};
  var FAMILIES = {};
  function flatten(groups, kindName, kindKey) {
    (groups || []).forEach(function (g) {
      FAMILIES[g.id] = { id: g.id, name: g.name, kind: kindName, kindKey: kindKey, img: g.img, desc: g.desc, meta: g.meta, code: g.code, tests: g.tests };
      g.tests.forEach(function (t) {
        CATALOG[t.id] = {
          id: t.id, name: t.name, code: t.code, desc: t.desc, price: t.price, mrp: t.mrp,
          sample: t.sample, time: t.time, tag: t.tag || '', kind: kindName, kindKey: kindKey,
          familyId: g.id, familyName: g.name, img: g.img
        };
      });
    });
  }
  flatten(DATA.pathologyGroups, 'Pathology test', 'pathology');
  flatten(DATA.radiologyGroups, 'Radiology test', 'radiology');
  (DATA.packages || []).forEach(function (pkg, i) {
    CATALOG[pkg.id] = {
      id: pkg.id, name: pkg.name, code: 'PC-H-00' + (i + 1), desc: pkg.desc, price: pkg.price, mrp: pkg.mrp,
      sample: 'Home visit', time: pkg.testsCount ? pkg.testsCount + ' tests included' : 'Reports in 24 hrs',
      tag: pkg.popular ? 'Popular' : '', kind: 'Health package', kindKey: 'packages',
      familyId: 'packages', familyName: 'Health Packages',
      img: DATA.pathologyGroups && DATA.pathologyGroups[6] ? DATA.pathologyGroups[6].img : '',
      features: pkg.features, testsCount: pkg.testsCount, popular: !!pkg.popular
    };
  });
  /* Gold membership is a bookable basket item on the website (PC-GOLD). */
  CATALOG['pulsecare-gold'] = {
    id: 'pulsecare-gold', name: 'PulseCare Gold membership, 1 year', code: 'PC-GOLD',
    desc: 'Lower prices on every test, free home collection, and a yearly health summary call with a PulseCare care coordinator.',
    price: 999, mrp: 1999, sample: 'No visit needed', time: 'Active for 1 year', tag: 'Gold',
    kind: 'Membership', kindKey: 'packages', familyId: 'packages', familyName: 'Health Packages',
    img: DATA.pathologyGroups && DATA.pathologyGroups[6] ? DATA.pathologyGroups[6].img : ''
  };
  FAMILIES['packages'] = { id: 'packages', name: 'Health Packages', kind: 'Health package', kindKey: 'packages', tests: DATA.packages || [] };

  var CENTRES = window.PULSECARE_CENTRES || [];
  var CENTRE_BY_ID = {};
  CENTRES.forEach(function (c) { CENTRE_BY_ID[c.id] = c; });
  function centreOffers(centre, item) { return !!centre && !!item && centre.families.indexOf(item.familyId) !== -1; }
  function centrePrice(item, centre) { return Math.max(10, Math.round((item.price * centre.priceFactor) / 10) * 10); }
  function centreTotal(ids, centre) {
    return ids.reduce(function (s, id) { return CATALOG[id] ? s + centrePrice(CATALOG[id], centre) : s; }, 0);
  }
  function minPriceOfFamily(fam) {
    return Math.min.apply(null, fam.tests.map(function (t) { return CATALOG[t.id] ? CATALOG[t.id].price : t.price; }));
  }
  function popularTests() {
    return Object.keys(CATALOG).filter(function (id) {
      var t = CATALOG[id];
      return t.tag === 'Popular' && t.familyId !== 'packages';
    }).map(function (id) { return CATALOG[id]; });
  }

  /* ---------- FAQ + stories (from the reference website) ---------- */
  var FAQ_DATA = {
    general: [
      { q: 'Are PulseCare labs and centres accredited?', a: 'We list labs that hold NABL accreditation and imaging centres with AERB approval. The partner list is reviewed every quarter, and accreditation details appear on the report.' },
      { q: 'Who can see my health data?', a: 'Reports and personal details stay against your account and are shared only with you and the treating clinician you choose. You can ask us to delete your account data at any time.' }
    ],
    booking: [
      { q: 'How does home sample collection work?', a: 'A trained phlebotomist visits your address in the slot you choose, collects the sample in sealed tubes in front of you, and scans it into the app. You can follow it from pickup to the lab bench.' },
      { q: 'Can I reschedule or cancel a booking?', a: 'Yes. Home collection can be rescheduled or cancelled free of charge up to 2 hours before your slot. Radiology appointments need 24 hours\u2019 notice because the centre reserves a fixed slot.' }
    ],
    reports: [
      { q: 'When will my report be ready?', a: 'Most pathology tests report within 4 to 24 hours and radiology tests within 24 hours. The expected reporting time sits on every test before you add it, and we send an SMS and app alert when the report is ready.' },
      { q: 'Do I need to fast before my test?', a: 'It depends on the test. Lipid profiles and some glucose tests ask for 8 to 12 hours without food; water is fine. The fasting tag on a test and your booking confirmation both state what applies.' }
    ]
  };
  var BLOG_FAMILY = ['lipid-profile', 'thyroid', 'diabetes', 'vitamins'];

  /* ---------- storage: basket / draft / bookings / session ---------- */
  function getBasketIds() {
    return (readJSON(BASKET_KEY) || []).filter(function (id) { return CATALOG[id]; });
  }
  function setBasketIds(ids) { writeJSON(BASKET_KEY, ids); }
  function getDraft() { return readJSON(DRAFT_KEY) || {}; }
  function saveDraft(patch) {
    var d = Object.assign({}, getDraft(), patch);
    writeJSON(DRAFT_KEY, d);
    return d;
  }
  function getBookings() { return readJSON(BOOKINGS_KEY) || []; }
  function saveBookings(list) { writeJSON(BOOKINGS_KEY, list); }
  function getSession() { return readJSON(SESSION_KEY); }
  function getAccount() { return readJSON(ACCOUNT_KEY); }
  function getCity() {
    var saved = null;
    try { saved = localStorage.getItem(CITY_KEY); } catch (e) {}
    if (saved && DATA.cities.some(function (c) { return c.name === saved; })) return saved;
    return 'Bengaluru';
  }
  function makeRef() {
    var existing = getBookings().map(function (b) { return b.ref; });
    var ref;
    do { ref = 'PC-' + Math.floor(10000 + Math.random() * 90000); } while (existing.indexOf(ref) !== -1);
    return ref;
  }
  function upcomingBookings() {
    var today = todayISO();
    return getBookings()
      .filter(function (b) { return (b.status === 'confirmed' || b.status === 'booked_pay_at_centre') && String(b.date) >= today; })
      .sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  }

  /* ---------- state + router (worknest showView pattern) ---------- */
  var S = {
    view: 'home',
    params: {},
    stack: [],
    flowReturn: null,
    seg: 'pathology',
    testQuery: '',
    searchCat: 'pathology',
    popFilter: 'all',
    faqCat: 'general',
    authMode: 'login',
    city: getCity(),
    pendingCancel: null,
    blogFamily: null
  };
  var shell = $('#appShell');
  var mainEl = $('#appMain');
  /* Lock the shell scroll at 0 on desktop (worknest): the frame shell must
     never scroll, only .app-main does. */
  if (shell) shell.addEventListener('scroll', function () { if (shell.scrollTop) shell.scrollTop = 0; }, { passive: true });

  function scrollElIntoMain(el, behavior) {
    if (!el) return;
    if (mainEl && getComputedStyle(mainEl).overflowY !== 'visible') {
      var mainRect = mainEl.getBoundingClientRect();
      var r = el.getBoundingClientRect();
      mainEl.scrollTo({ top: Math.max(0, mainEl.scrollTop + (r.top - mainRect.top)), behavior: behavior || 'smooth' });
    } else {
      el.scrollIntoView({ behavior: behavior || 'smooth', block: 'start' });
    }
  }

  function showView(name, params) {
    S.view = name;
    S.params = params || {};
    if (name === 'home') renderHomeDynamic();
    else if (name === 'tests') renderTests();
    else if (name === 'family') renderFamily(S.params.id);
    else if (name === 'test') renderTest(S.params.id);
    else if (name === 'packages') renderPackages();
    else if (name === 'centres') renderCentres();
    else if (name === 'centre') renderCentre();
    else if (name === 'checkout') renderCheckout();
    else if (name === 'bookings') renderBookings();
    else if (name === 'booking-detail') renderBookingDetail(S.params.ref);
    else if (name === 'profile') renderProfile();

    $all('.app-view').forEach(function (v) { v.hidden = v.dataset.view !== name; });
    var tabMap = { home: 'home', tests: 'tests', family: 'tests', test: 'tests', packages: 'packages', bookings: 'bookings', 'booking-detail': 'bookings', profile: 'profile' };
    var tab = tabMap[name] || '';
    $all('.app-tab').forEach(function (t) {
      var on = t.dataset.nav === tab;
      t.classList.toggle('active', on);
      if (on) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
    });
    shell.classList.toggle('no-tabbar', NO_TAB_VIEWS.indexOf(name) !== -1);
    shell.classList.toggle('has-bookbar', name === 'test');
    if (name !== 'test') hideBookbar();
    if (mainEl) mainEl.scrollTop = 0;
    if (shell) shell.scrollTop = 0;
    window.scrollTo({ top: 0 });
    syncBasketUI();
  }
  function goTab(tab) {
    S.stack = [];
    S.flowReturn = null;
    showView(tab, {});
  }
  function push(view, params) {
    S.stack.push({ view: S.view, params: S.params });
    showView(view, params || {});
  }
  function goBack() {
    var prev = S.stack.pop();
    if (prev) { showView(prev.view, prev.params); return; }
    if (S.view === 'booking-detail') { goTab('bookings'); return; }
    if (S.view === 'family' || S.view === 'test') { goTab('tests'); return; }
    if (S.view === 'centres' || S.view === 'centre' || S.view === 'checkout') {
      var dest = S.flowReturn || 'home';
      S.flowReturn = null;
      goTab(['home', 'tests', 'packages', 'bookings', 'profile'].indexOf(dest) !== -1 ? dest : 'home');
      return;
    }
    goTab('home');
  }

  /* ---------- toast + modals ---------- */
  var toastEl = $('#toast');
  var toastTimer = null;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 3200);
  }
  function showError(el, msg) {
    if (!el) return;
    el.textContent = msg || '';
    if (el.classList.contains('form-error')) el.hidden = !msg;
  }
  function fail(errorEl, field, msg) {
    showError(errorEl, msg);
    if (field) { field.setAttribute('aria-invalid', 'true'); if (field.focus) field.focus(); }
  }
  function openModal(id) {
    var m = typeof id === 'string' ? document.getElementById(id) : id;
    if (!m) return;
    m.hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function closeModal(m) {
    if (!m) return;
    m.hidden = true;
    var anyOpen = $all('.modal-backdrop').some(function (x) { return !x.hidden; });
    if (!anyOpen) document.body.style.overflow = '';
  }
  function closeTopModal() {
    var open = $all('.modal-backdrop').filter(function (x) { return !x.hidden; });
    if (open.length) closeModal(open[open.length - 1]);
  }

  /* ---------- shared fragments ---------- */
  function topbar(title) {
    return '<div class="view-topbar"><button class="icon-circle-btn" type="button" data-action="back" aria-label="Go back">' + icon('i-back') + '</button>' +
      '<span class="view-title">' + esc(title) + '</span></div>';
  }
  function addBtnHTML(t, mini) {
    if (mini) {
      return '<button class="mini-add" type="button" data-action="add" data-add="' + esc(t.id) + '" aria-pressed="false" aria-label="Add ' + esc(t.name) + ' to basket">' + icon('i-basket') + '</button>';
    }
    return '<button class="add-btn" type="button" data-action="add" data-add="' + esc(t.id) + '" aria-pressed="false">' +
      '<span class="add-state-icon">' + icon('i-basket') + '</span><span data-add-label>Add</span></button>';
  }
  function priceHTML(t) {
    return '<span class="price">' + inr(t.price) + '</span> <span class="price-mrp">' + inr(t.mrp) + '</span> <span class="price-off">' + offPct(t) + '% off</span>';
  }
  function starsHTML(rating, reviews) {
    return starsRow() + '<span class="mono" style="font-size:var(--text-xs)">' + Number(rating).toFixed(1) + ' (' + Number(reviews).toLocaleString('en-IN') + ')</span>';
  }
  function testRowHTML(t) {
    return '<div class="m-card row-card test-row-card"><div class="test-row-main">' +
      '<p class="mono" style="font-size:var(--text-xs);color:var(--accent-dark)">' + esc(t.code) + (t.tag ? ' · ' + esc(t.tag) : '') + '</p>' +
      '<p class="test-row-name"><a href="#" data-action="open-test" data-id="' + esc(t.id) + '">' + esc(t.name) + '</a></p>' +
      '<p class="test-row-desc">' + esc(t.desc) + '</p>' +
      '<p class="test-row-meta mono">' + esc(t.sample) + ' · ' + esc(t.time) + '</p></div>' +
      '<div class="row-price">' + priceHTML(t) + '<div style="margin-top:var(--space-2)">' + addBtnHTML(t) + '</div></div></div>';
  }
  function syncBasketUI() {
    var ids = getBasketIds();
    $all('[data-basket-count]').forEach(function (el) {
      el.textContent = String(ids.length);
      el.hidden = ids.length === 0;
    });
    $all('[data-add]').forEach(function (btn) {
      var added = ids.indexOf(btn.getAttribute('data-add')) !== -1;
      btn.classList.toggle('is-added', added);
      btn.setAttribute('aria-pressed', added ? 'true' : 'false');
      var label = btn.querySelector('[data-add-label]');
      if (label) label.textContent = added ? 'Added' : 'Add';
      var use = btn.querySelector('use');
      if (use) use.setAttribute('href', added ? '#i-check' : '#i-basket');
      if (btn.classList.contains('mini-add')) {
        var item = CATALOG[btn.getAttribute('data-add')];
        btn.setAttribute('aria-label', (added ? 'Remove ' : 'Add ') + (item ? item.name : 'item') + (added ? ' from basket' : ' to basket'));
      }
    });
  }
  function toggleBasket(id) {
    if (!CATALOG[id]) return;
    var ids = getBasketIds();
    var at = ids.indexOf(id);
    if (at === -1) { ids.push(id); toast('Added ' + CATALOG[id].name + ' to basket'); }
    else { ids.splice(at, 1); toast('Removed ' + CATALOG[id].name); }
    setBasketIds(ids);
    syncBasketUI();
    if (!$('#basketModal').hidden) renderBasketSheet();
  }
  function renderBasketSheet() {
    var ids = getBasketIds();
    var itemsEl = $('#basketItems'), emptyEl = $('#basketEmpty'), footEl = $('#basketFoot');
    if (!itemsEl) return;
    if (!ids.length) {
      itemsEl.innerHTML = '';
      emptyEl.hidden = false;
      footEl.hidden = true;
      return;
    }
    emptyEl.hidden = true;
    footEl.hidden = false;
    var total = 0, mrpTotal = 0;
    itemsEl.innerHTML = ids.map(function (id) {
      var t = CATALOG[id];
      total += t.price; mrpTotal += t.mrp;
      return '<div class="basket-item"><span style="flex:1;min-width:0"><strong>' + esc(t.name) + '</strong><br><small class="mono" style="color:var(--muted)">' + esc(t.code) + ' · ' + esc(t.kind) + '</small></span>' +
        '<span class="mono" style="font-weight:700">' + inr(t.price) + '</span>' +
        '<button class="member-remove" type="button" data-action="add" data-add="' + esc(id) + '" aria-label="Remove ' + esc(t.name) + '">Remove</button></div>';
    }).join('');
    $('#basketTotal').textContent = inr(total);
    $('#basketSave').textContent = 'You save ' + inr(mrpTotal - total) + ' vs MRP';
    syncBasketUI();
  }
  function openBasket() {
    renderBasketSheet();
    openModal('basketModal');
  }

  /* ---------- detail book bar ---------- */
  function hideBookbar() {
    var bar = $('#detailBookbar');
    if (bar) bar.hidden = true;
  }
  function renderBookbar(item) {
    var bar = $('#detailBookbar');
    if (!bar || !item) { hideBookbar(); return; }
    $('#bookbarPrice').innerHTML = '<small>' + esc(item.code) + '</small>' +
      '<strong>' + inr(item.price) + '</strong> <span class="price-mrp">' + inr(item.mrp) + '</span>';
    $('#bookbarAdd').innerHTML = addBtnHTML(item);
    $('#bookbarBook').setAttribute('data-id', item.id);
    bar.hidden = false;
    syncBasketUI();
  }

  /* ---------- search sheet (quick booking) ---------- */
  function searchItems(cat) {
    return Object.keys(CATALOG).filter(function (id) {
      var t = CATALOG[id];
      if (cat === 'packages') return t.familyId === 'packages' && id !== 'pulsecare-gold';
      return t.kindKey === cat;
    }).map(function (id) { return CATALOG[id]; });
  }
  function fillSearchOptions() {
    var sel = $('#searchTestSel');
    if (!sel) return;
    var items = searchItems(S.searchCat);
    var groups = {};
    items.forEach(function (t) { (groups[t.familyName] = groups[t.familyName] || []).push(t); });
    sel.innerHTML = '<option value="">Select a test…</option>' + Object.keys(groups).map(function (fam) {
      return '<optgroup label="' + esc(fam) + '">' + groups[fam].map(function (t) {
        return '<option value="' + esc(t.id) + '">' + esc(t.name) + ' · ' + inr(t.price) + '</option>';
      }).join('') + '</optgroup>';
    }).join('');
    updateSearchSummary();
  }
  function updateSearchSummary() {
    var sel = $('#searchTestSel');
    var sum = $('#searchSummary');
    if (!sel || !sum) return;
    var item = CATALOG[sel.value];
    sum.innerHTML = item
      ? '<span>' + esc(item.code) + ' · ' + esc(item.time) + ' · ' + esc(item.sample) + '</span><strong class="mono">' + inr(item.price) + '</strong>'
      : '<span>Select a test to see its price and report time.</span>';
  }
  function setSearchCat(cat) {
    S.searchCat = cat;
    $all('.search-cat').forEach(function (b) {
      var on = b.getAttribute('data-search-cat') === cat;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    fillSearchOptions();
  }
  function openSearch(presetCat) {
    if (presetCat) setSearchCat(presetCat);
    var dateEl = $('#searchDate');
    if (dateEl) {
      dateEl.min = todayISO();
      if (!dateEl.value) dateEl.value = todayISO();
    }
    var locEl = $('#searchLoc');
    if (locEl && !locEl.value.trim()) locEl.value = S.city;
    var err = $('#searchError');
    if (err) { err.textContent = ''; err.hidden = true; }
    openModal('searchModal');
    var sel = $('#searchTestSel');
    if (sel) setTimeout(function () { sel.focus(); }, 80);
  }

  /* ---------- flow helpers ---------- */
  function flowTestIds() {
    var raw = S.params.tests || S.params.test || '';
    var ids = String(raw).split(',').map(function (s) { return s.trim(); }).filter(function (id) { return CATALOG[id]; });
    if (ids.length) return ids;
    var draft = getDraft();
    if (draft.testIds && draft.testIds.length) return draft.testIds.filter(function (id) { return CATALOG[id]; });
    return getBasketIds();
  }
  function startFlow(testIds, extra) {
    var ids = (testIds || []).filter(function (id) { return CATALOG[id]; });
    saveDraft(Object.assign({ testIds: ids, centreId: null, members: getDraft().members || [] }, extra || {}));
    if (NO_TAB_VIEWS.indexOf(S.view) === -1) S.flowReturn = S.view;
    S.stack = [];
    showView('centres', Object.assign({}, extra || {}, { tests: ids.join(',') }));
  }
  function centresFiltered(testIds, city, q, sort) {
    var list = CENTRES.filter(function (c) {
      if (city && c.city !== city) return false;
      if (q && (c.name + ' ' + c.area + ' ' + c.city).toLowerCase().indexOf(q) === -1) return false;
      return testIds.every(function (id) { return centreOffers(c, CATALOG[id]); });
    });
    list.sort(function (a, b) {
      if (sort === 'distance') return a.distanceKm - b.distanceKm;
      if (sort === 'rating') return b.rating - a.rating;
      if (sort === 'price') return centreTotal(testIds, a) - centreTotal(testIds, b);
      return (b.rating - a.rating) || (a.distanceKm - b.distanceKm);
    });
    return list;
  }
  function memberId() { return 'm' + Date.now().toString(36) + Math.floor(Math.random() * 999); }

  /* ---------- HOME ---------- */
  function renderPopular() {
    var wrap = $('#popularTrack');
    if (!wrap) return;
    var items = popularTests().filter(function (t) { return S.popFilter === 'all' || t.kindKey === S.popFilter; });
    if (!items.length) {
      wrap.innerHTML = '<p class="muted-sm" style="padding:var(--space-4) 0">No popular tests in this category yet.</p>';
      return;
    }
    wrap.innerHTML = items.map(function (t) {
      return '<article class="m-card pop-card" data-action="open-test" data-id="' + esc(t.id) + '" tabindex="0" role="button" aria-label="View ' + esc(t.name) + '">' +
        '<img src="' + esc(t.img) + '" alt="" width="400" height="240" loading="lazy" decoding="async">' +
        '<div class="pop-body"><p class="pop-name">' + esc(t.name) + '</p>' +
        '<p class="pop-meta mono">' + esc(t.code) + ' · ' + esc(t.time) + '</p>' +
        '<div class="pop-foot"><span class="price" style="font-size:15px">' + inr(t.price) + '</span>' + addBtnHTML(t, true) + '</div></div></article>';
    }).join('');
    syncBasketUI();
  }
  function renderHomePackages() {
    var wrap = $('#homePackages');
    if (!wrap) return;
    wrap.innerHTML = (DATA.packages || []).map(function (pkg) {
      var item = CATALOG[pkg.id];
      if (!item) return '';
      return '<article class="pkg-mini" data-action="goto-packages" tabindex="0" role="button" aria-label="View ' + esc(pkg.name) + '">' +
        '<span class="mono">' + esc(item.code) + (pkg.popular ? ' · Most booked' : '') + '</span>' +
        '<h4>' + esc(pkg.name) + '</h4><p>' + esc(pkg.desc) + '</p>' +
        '<div class="pkg-mini-foot"><span class="price">' + inr(pkg.price) + '</span>' + addBtnHTML(item, true) + '</div></article>';
    }).join('');
  }
  function renderUpNext() {
    var wrap = $('#upNextWrap');
    if (!wrap) return;
    var ups = upcomingBookings();
    if (!ups.length) {
      wrap.innerHTML = '<div class="upnext-card is-empty"><strong style="font-size:1rem">No upcoming bookings</strong>' +
        '<p class="muted-sm mt-2">Your next confirmed visit will appear here as a ticket with its date box and booking ID.</p>' +
        '<button class="btn-primary btn-sm empty-cta" type="button" data-action="open-search">Book a test</button></div>';
      return;
    }
    var cards = ups.map(function (b) {
      var d = new Date(String(b.date).slice(0, 10) + 'T00:00:00');
      var day = isNaN(d) ? '—' : String(d.getDate());
      var mon = isNaN(d) ? '' : d.toLocaleDateString('en-IN', { month: 'short' });
      var meta = STATUS_META[b.status] || STATUS_META.cancelled;
      return '<article class="upnext-card"><div class="upnext-top">' +
        '<span class="upnext-date"><small>' + esc(mon.toUpperCase()) + '</small><strong>' + esc(day) + '</strong><small>' + esc(b.slot ? b.slot.split(' ')[0] : '') + '</small></span>' +
        '<span class="upnext-body"><strong>' + esc(b.tests.map(function (t) { return t.name; }).join(', ')) + '</strong>' +
        '<small>' + esc(b.centre.name) + ' · ' + esc(fmtDate(b.date)) + '</small></span></div>' +
        '<div class="upnext-foot"><span class="mono" style="font-weight:700;color:var(--accent-dark)">' + esc(b.ref) + '</span>' +
        '<span style="display:flex;gap:8px;align-items:center"><span class="status-chip ' + meta.cls + '">' + esc(meta.label) + '</span>' +
        '<button class="btn-ghost btn-sm" type="button" data-action="open-booking" data-ref="' + esc(b.ref) + '">Details</button></span></div></article>';
    }).join('');
    wrap.innerHTML = '<div class="upnext-track" id="upNextTrack">' + cards + '</div>' +
      (ups.length > 1 ? '<div class="upnext-dots" id="upNextDots">' + ups.map(function (_, i) {
        return '<button type="button" class="bento-dot' + (i === 0 ? ' active' : '') + '" data-action="upnext-dot" data-idx="' + i + '" aria-label="Upcoming booking ' + (i + 1) + '"></button>';
      }).join('') + '</div>' : '');
    var track = $('#upNextTrack');
    if (track) bindTrackDots(track, $('#upNextDots'));
  }
  function bindTrackDots(track, dotsWrap) {
    if (!track || !dotsWrap) return;
    track.addEventListener('scroll', function () {
      var step = track.clientWidth * 0.88;
      var idx = Math.max(0, Math.min(dotsWrap.children.length - 1, Math.round(track.scrollLeft / step)));
      $all('.bento-dot', dotsWrap).forEach(function (d, i) { d.classList.toggle('active', i === idx); });
    }, { passive: true });
  }
  function renderBlogs() {
    var wrap = $('#blogsWrap');
    if (!wrap) return;
    wrap.innerHTML = (DATA.blogs || []).map(function (b, i) {
      var parts = String(b.date || '').split(' ');
      var day = parts[0] || '';
      var mon = parts[1] || '';
      return '<button class="m-card blog-row" type="button" data-action="open-blog" data-idx="' + i + '">' +
        '<span class="blog-date"><small>' + esc(mon.toUpperCase()) + '</small><strong>' + esc(day) + '</strong></span>' +
        '<span class="blog-main"><strong>' + esc(b.title) + '</strong><small>' + esc(b.cat) + ' · ' + esc(b.mins) + ' min read</small></span>' +
        '<img class="blog-thumb" src="' + esc(b.img) + '" alt="" width="160" height="160" loading="lazy" decoding="async">' +
        '<span class="row-chevron">' + icon('i-chevron') + '</span></button>';
    }).join('');
  }
  function renderCities() {
    var wrap = $('#citiesWrap');
    if (!wrap) return;
    wrap.innerHTML = (DATA.cities || []).map(function (c) {
      return '<button class="m-card city-row" type="button" data-action="city-pick" data-city="' + esc(c.name) + '">' +
        '<span class="row-chevron">' + icon('i-pin') + '</span>' +
        '<span class="city-main"><strong>' + esc(c.name) + '</strong><small>' + esc((c.areas || []).join(' · ')) + '</small></span>' +
        '<span class="city-count">' + c.centres + ' centres</span>' +
        '<span class="row-chevron">' + icon('i-chevron') + '</span></button>';
    }).join('');
  }
  function renderFaq() {
    var list = $('#faqList');
    if (!list) return;
    $all('[data-faq-cat]').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-faq-cat') === S.faqCat); });
    list.innerHTML = (FAQ_DATA[S.faqCat] || []).map(function (item, i) {
      return '<div class="faq-item' + (i === 0 ? ' open' : '') + '">' +
        '<button type="button" class="faq-q" data-action="faq-toggle" aria-expanded="' + (i === 0) + '">' + esc(item.q) + '<span class="faq-icon" aria-hidden="true">+</span></button>' +
        '<div class="faq-a"><p>' + esc(item.a) + '</p></div></div>';
    }).join('');
  }
  function updateBell() {
    var dot = $('#bellDot');
    if (dot) dot.hidden = upcomingBookings().length === 0;
  }
  function renderHomeDynamic() {
    var label = $('#heroCityLabel');
    if (label) label.textContent = S.city;
    renderPopular();
    renderHomePackages();
    renderUpNext();
    renderBlogs();
    renderCities();
    renderFaq();
    updateBell();
  }

  /* ---------- TESTS HUB ---------- */
  function testsResultsHTML() {
    var q = S.testQuery.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    if (q) {
      var hits = Object.keys(CATALOG).filter(function (id) {
        var t = CATALOG[id];
        if (t.familyId === 'packages') return false;
        var blob = (t.name + ' ' + t.code + ' ' + t.familyName + ' ' + t.kind).toLowerCase().replace(/[^a-z0-9]/g, '');
        return blob.indexOf(q) !== -1;
      }).map(function (id) { return CATALOG[id]; });
      if (!hits.length) {
        return '<div class="m-card pad-card" style="text-align:center"><strong>No tests match \u201C' + esc(S.testQuery) + '\u201D</strong><p class="muted-sm mt-2">Try a name or code like TSH, MRI or PC-P-004.</p></div>';
      }
      return '<p class="mono muted-sm" style="margin-bottom:var(--space-3)">' + hits.length + ' match' + (hits.length === 1 ? '' : 'es') + '</p>' +
        '<div class="list-stack">' + hits.map(testRowHTML).join('') + '</div>';
    }
    var kind = S.seg;
    var famIds = Object.keys(FAMILIES).filter(function (id) { return FAMILIES[id].kindKey === kind; });
    return '<div class="list-stack">' + famIds.map(function (fid) {
      var fam = FAMILIES[fid];
      return '<button class="m-card row-card" type="button" data-action="open-family" data-kind="' + kind + '" data-id="' + esc(fid) + '">' +
        '<img class="row-thumb" src="' + esc(fam.img) + '" alt="" width="200" height="200" loading="lazy" decoding="async">' +
        '<span class="row-main"><span class="row-name" style="display:block">' + esc(fam.name) + '</span>' +
        '<span class="row-sub mono" style="display:block">' + esc(fam.code) + ' · ' + fam.tests.length + ' tests · from ' + inr(minPriceOfFamily(fam)) + '</span></span>' +
        '<span class="row-chevron">' + icon('i-chevron') + '</span></button>';
    }).join('') + '</div>' +
    '<div class="sec-head"><h3>All ' + (kind === 'pathology' ? 'pathology' : 'radiology') + ' tests</h3></div>' +
    '<div class="list-stack">' + famIds.map(function (fid) {
      return FAMILIES[fid].tests.map(function (raw) { return CATALOG[raw.id]; }).filter(Boolean).map(testRowHTML).join('');
    }).join('') + '</div>';
  }
  function renderTests() {
    $all('[data-action="tests-seg"]').forEach(function (b) {
      var on = b.getAttribute('data-seg') === S.seg;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var input = $('#testsSearch');
    if (input && input.value !== S.testQuery) input.value = S.testQuery;
    var out = $('#testsResults');
    if (out) out.innerHTML = testsResultsHTML();
    syncBasketUI();
  }

  /* ---------- FAMILY + TEST DETAIL ---------- */
  function renderFamily(fid) {
    var wrap = $('#familyWrap');
    var fam = FAMILIES[fid];
    if (!wrap) return;
    if (!fam || fid === 'packages') {
      wrap.innerHTML = topbar('Family') + '<div class="banner banner-error"><strong>Family not found.</strong></div>';
      return;
    }
    var tests = fam.tests.map(function (t) { return CATALOG[t.id]; }).filter(Boolean);
    var hours = [];
    tests.forEach(function (t) { var m = /(\d+)\s*hrs/.exec(t.time); if (m) hours.push(Number(m[1])); });
    var range = hours.length
      ? (Math.min.apply(null, hours) !== Math.max.apply(null, hours) ? 'Reports in ' + Math.min.apply(null, hours) + '–' + Math.max.apply(null, hours) + ' hrs' : 'Reports in ' + hours[0] + ' hrs')
      : fam.meta;
    wrap.innerHTML = topbar(fam.name) +
      '<figure class="detail-figure"><img class="detail-img" src="' + esc(fam.img) + '" alt="' + esc(fam.name) + '" width="800" height="600"><figcaption class="detail-plate">' + esc(fam.code) + ' · ' + esc(fam.name) + '</figcaption></figure>' +
      '<p class="code-row"><span class="code-chip">' + esc(fam.code) + '</span>' + (tests[0] && tests[0].tag ? '<span class="tag-chip">' + esc(tests[0].tag) + '</span>' : '') + '</p>' +
      '<h1 class="screen-h1 mt-2">' + esc(fam.name) + '</h1>' +
      '<p class="screen-desc">' + esc(fam.desc) + '</p>' +
      '<div class="chip-row mt-3"><span class="chip">' + tests.length + ' tests</span><span class="chip">From ' + inr(minPriceOfFamily(fam)) + '</span><span class="chip">' + esc(range) + '</span></div>' +
      '<div class="sec-head"><h3>Tests in this family</h3></div>' +
      '<div class="list-stack">' + tests.map(testRowHTML).join('') + '</div>';
  }
  function renderTest(id) {
    var wrap = $('#testWrap');
    if (!wrap) return;
    var t = CATALOG[id];
    if (!t) {
      hideBookbar();
      wrap.innerHTML = topbar('Test') + '<div class="banner banner-error"><strong>Test not found.</strong></div>';
      return;
    }
    var fam = FAMILIES[t.familyId];
    var para2 = t.kindKey === 'radiology'
      ? 'This study is performed at an AERB-approved PulseCare partner imaging centre by appointment. A radiologist reports the images, and your report is delivered to your phone within the time shown for this test.'
      : t.kindKey === 'packages'
        ? 'One visit covers the whole profile: samples are collected in a single appointment and every included test is reported together, with a doctor summary call included.'
        : 'A trained phlebotomist collects your sample at home or at a PulseCare partner centre, in the slot you choose. The sample is sealed and scanned in front of you, tracked to the laboratory bench, and your report is delivered to your phone with every value explained in plain words.';
    var siblings = fam && fam.tests ? fam.tests.map(function (raw) { return CATALOG[raw.id]; }).filter(Boolean) : [];
    wrap.innerHTML = topbar(t.name) +
      '<figure class="detail-figure"><img class="detail-img" src="' + esc(t.img) + '" alt="' + esc(t.familyName) + '" width="800" height="600"><figcaption class="detail-plate">' + esc(t.code) + ' · ' + esc(t.familyName) + '</figcaption></figure>' +
      '<p class="code-row"><span class="code-chip">' + esc(t.code) + '</span>' + (t.tag ? '<span class="tag-chip">' + esc(t.tag) + '</span>' : '') + '<span class="tag-chip">' + esc(t.kind) + '</span></p>' +
      '<h1 class="screen-h1 mt-2">' + esc(t.name) + '</h1>' +
      '<p class="screen-desc">' + esc(t.desc) + '</p>' +
      '<p class="ink2-sm mt-3" style="font-size:15px">' + esc(para2) + '</p>' +
      '<ul class="facts">' +
        '<li><span>Category</span><strong>' + esc(t.kind) + '</strong></li>' +
        '<li><span>Test family</span><strong>' + (fam && fam.id !== 'packages' ? '<a href="#" data-action="open-family" data-kind="' + esc(fam.kindKey) + '" data-id="' + esc(t.familyId) + '">' + esc(t.familyName) + '</a>' : esc(t.familyName)) + '</strong></li>' +
        '<li><span>Sample / visit</span><strong>' + esc(t.sample) + '</strong></li>' +
        '<li><span>Report time</span><strong class="mono">' + esc(t.time) + '</strong></li>' +
        '<li><span>Accession code</span><strong class="mono">' + esc(t.code) + '</strong></li>' +
      '</ul>' +
      '<div class="m-card pad-card mt-5 price-card">' +
        '<p class="mono" style="font-size:var(--text-xs);color:var(--accent-dark)">' + esc(t.code) + '</p>' +
        '<p class="mt-1">' + priceHTML(t) + '</p>' +
        '<div class="stack mt-3">' + addBtnHTML(t) +
        '<button class="btn-primary btn-block" type="button" data-action="book-test" data-id="' + esc(t.id) + '">Book now — choose a centre</button></div>' +
        '<p class="muted-sm mt-3" style="font-size:var(--text-xs)">Pay online now, or pay at your centre visit. No centre fees added later.</p>' +
      '</div>' +
      (siblings.length > 1 ? '<div class="sec-head"><h3>More ' + esc(t.familyName) + ' tests</h3></div><div class="list-stack">' +
        siblings.map(function (s) {
          var cur = s.id === t.id;
          return '<div class="m-card row-card' + (cur ? ' is-current' : '') + '" style="cursor:pointer" data-action="open-test" data-id="' + esc(s.id) + '">' +
            '<div class="row-main"><p class="row-name">' + esc(s.name) + (cur ? ' <span class="viewing-chip">Viewing</span>' : '') + '</p>' +
            '<p class="row-sub mono">' + esc(s.code) + ' · ' + esc(s.time) + '</p></div>' +
            '<span class="mono" style="font-weight:700">' + inr(s.price) + '</span></div>';
        }).join('') + '</div>' : '');
    renderBookbar(t);
  }

  /* ---------- PACKAGES ---------- */
  function renderPackages() {
    var wrap = $('#packagesWrap');
    if (!wrap) return;
    wrap.innerHTML = (DATA.packages || []).map(function (pkg) {
      var item = CATALOG[pkg.id];
      if (!item) return '';
      var feats = pkg.features.map(function (f) { return '<li>' + icon('i-check') + '<span>' + esc(f) + '</span></li>'; }).join('');
      return '<article class="m-card pkg-full' + (pkg.popular ? ' is-popular' : '') + '">' +
        '<p class="code-row" style="margin-top:0"><span class="mono pkg-code" style="font-size:var(--text-xs)">' + esc(item.code) + '</span>' +
        (pkg.popular ? '<span class="tag-chip">Most booked</span>' : '') +
        '<span class="mono muted-sm" style="margin-inline-start:auto">' + pkg.testsCount + ' tests</span></p>' +
        '<h3 class="pkg-name">' + esc(pkg.name) + '</h3>' +
        '<p class="pkg-desc">' + esc(pkg.desc) + '</p>' +
        '<ul class="pkg-features">' + feats + '</ul>' +
        '<div class="pkg-foot"><p>' + priceHTML(item) + '</p>' +
          '<div class="pkg-actions">' + addBtnHTML(item) +
          '<button class="btn-primary btn-sm" type="button" data-action="book-test" data-id="' + esc(pkg.id) + '">Book now</button></div></div></article>';
    }).join('') +
    '<div class="sec-head"><h3>Compare at a glance</h3></div>' +
    '<div class="m-card" style="padding:var(--space-2) var(--space-5)">' + (DATA.packages || []).map(function (pkg) {
      var item = CATALOG[pkg.id];
      if (!item) return '';
      return '<div class="compare-row"><span style="flex:1;min-width:0"><strong>' + esc(pkg.name) + '</strong><br><small class="mono muted-sm">' + esc(item.code) + ' · ' + pkg.testsCount + ' tests</small></span>' +
        '<span class="mono" style="font-weight:700">' + inr(pkg.price) + '</span>' +
        '<button class="btn-ghost btn-sm" type="button" data-action="book-test" data-id="' + esc(pkg.id) + '">Book</button></div>';
    }).join('') + '</div>' +
    '<p class="muted-sm mt-3">Best for: Executive Total Body — complete annual screening · Comprehensive Basic — routine yearly checkup · Essential Wellness — regular monitoring on a budget · Diabetes Care — blood-sugar &amp; kidney monitoring.</p>';
    syncBasketUI();
  }

  /* ---------- BOOKING FLOW: centres ---------- */
  function renderCentres() {
    var testIds = flowTestIds();
    var draft = getDraft();
    saveDraft({
      testIds: testIds,
      date: S.params.date || draft.date || todayISO(),
      slot: S.params.slot || draft.slot || SLOTS[0],
      phone: S.params.phone || draft.phone || '',
      location: S.params.location || draft.location || ''
    });
    var descEl = $('#centresDesc'), chipsEl = $('#centresChips'), countEl = $('#centresCount'), resEl = $('#centresResults');
    if (!descEl) return;
    if (!testIds.length) {
      descEl.innerHTML = '';
      chipsEl.innerHTML = '';
      countEl.textContent = '';
      resEl.innerHTML = '<div class="banner banner-error"><strong>No tests selected yet.</strong> Pick a test from Home or Tests first — then we will list every centre that offers it.</div>' +
        '<button class="btn-primary btn-block mt-4" type="button" data-nav="tests">Browse tests</button>';
      return;
    }
    descEl.textContent = 'Centres that offer ' + testIds.map(function (id) { return CATALOG[id].name; }).join(', ') + '.';
    chipsEl.innerHTML = testIds.map(function (id) {
      return '<span class="chip chip-on">' + esc(CATALOG[id].name) +
        '<button type="button" class="chip-x" data-action="remove-flow-test" data-id="' + esc(id) + '" aria-label="Remove ' + esc(CATALOG[id].name) + '">' + icon('i-x') + '</button></span>';
    }).join('');
    /* city filter options (built once from centre catalogue) */
    var citySel = $('#centreCity');
    if (citySel && citySel.querySelectorAll('option').length <= 1) {
      var cities = [];
      CENTRES.forEach(function (c) { if (cities.indexOf(c.city) === -1) cities.push(c.city); });
      cities.sort();
      citySel.innerHTML = '<option value="">All cities</option>' + cities.map(function (c) {
        return '<option value="' + esc(c) + '">' + esc(c) + '</option>';
      }).join('');
    }
    if (citySel && S.params.city) citySel.value = S.params.city;
    else if (citySel && !citySel.value) citySel.value = S.city;
    var sortSel = $('#centreSort');
    if (sortSel && S.params.sort) sortSel.value = S.params.sort;
    renderCentresResults(testIds);
  }
  function renderCentresResults(testIds) {
    testIds = testIds || flowTestIds();
    var cityEl = $('#centreCity'), qEl = $('#centreSearch'), sortEl = $('#centreSort');
    var resEl = $('#centresResults'), countEl = $('#centresCount');
    if (!resEl) return;
    var city = cityEl ? cityEl.value : '';
    var q = qEl ? qEl.value.trim().toLowerCase() : '';
    var sort = sortEl ? sortEl.value : 'recommended';
    var list = centresFiltered(testIds, city, q, sort);
    if (countEl) countEl.textContent = list.length === 1 ? '1 centre offers all selected tests' : list.length + ' centres offer all selected tests';
    if (!list.length) {
      resEl.innerHTML = '<div class="m-card pad-card" style="text-align:center"><strong style="display:block;margin-bottom:var(--space-1)">No centres match</strong><span class="muted-sm">No single centre offers every selected test with those filters. Remove a test chip above, or clear the search.</span></div>';
      return;
    }
    resEl.innerHTML = '<div class="list-stack">' + list.map(function (c) {
      return '<article class="m-card centre-card">' +
        '<img src="' + esc(c.img) + '" alt="" loading="lazy" decoding="async">' +
        '<div class="centre-body">' +
          '<h3 style="font-size:var(--text-base)">' + esc(c.name) + '</h3>' +
          '<p class="centre-meta">' + icon('i-pin') + '<span>' + esc(c.area) + ', ' + esc(c.city) + ' · ' + c.distanceKm.toFixed(1) + ' km</span></p>' +
          '<p class="stars-row">' + starsHTML(c.rating, c.reviews) + '<span class="muted-sm">' + icon('i-clock') + ' ' + esc(c.hours) + '</span></p>' +
          '<div class="chip-row mt-3">' + c.facilities.map(function (f) { return '<span class="chip">' + esc(f) + '</span>'; }).join('') + '</div>' +
          '<div class="centre-tests">' + testIds.map(function (id) { var t = CATALOG[id]; return '<div class="ct-row"><span>' + esc(t.name) + '</span><span class="mono">' + inr(centrePrice(t, c)) + '</span></div>'; }).join('') + '</div>' +
          '<div style="display:flex;align-items:center;justify-content:space-between;margin-top:var(--space-3);gap:var(--space-3)">' +
            '<span><small class="muted-sm" style="display:block;font-size:11px">Selected tests</small><strong class="mono">' + inr(centreTotal(testIds, c)) + '</strong></span>' +
            '<button class="btn-primary btn-sm" type="button" data-action="open-centre" data-id="' + esc(c.id) + '">View &amp; book</button></div>' +
        '</div></article>';
    }).join('') + '</div>';
  }

  /* ---------- BOOKING FLOW: centre detail ---------- */
  function membersListHTML(members) {
    if (!members.length) return '<p class="muted-sm">No family members added yet — add at least one person this booking is for.</p>';
    return members.map(function (m) {
      return '<div class="member-card"><span class="avatar" aria-hidden="true">' + esc(memberInitials(m.name)) + '</span>' +
        '<span><strong>' + esc(m.name) + '</strong><br><small class="muted-sm">' + esc(m.relation) + ' · Age ' + esc(m.age) + ' · ' + esc(m.gender) + '</small></span>' +
        '<button class="member-remove" type="button" data-action="remove-member" data-id="' + esc(m.id) + '">Remove</button></div>';
    }).join('');
  }
  function renderCentreMembersInto(members) {
    var wrap = $('#membersList');
    if (wrap) wrap.innerHTML = membersListHTML(members);
  }
  function renderCentre() {
    var wrap = $('#centreWrap');
    if (!wrap) return;
    var centre = CENTRE_BY_ID[S.params.centre || (getDraft().centreId || '')];
    if (!centre) {
      wrap.innerHTML = topbar('Centre') +
        '<div class="banner banner-error"><strong>Centre not found.</strong> That centre link is invalid. Go back to the centre list and pick a centre that offers your tests.</div>' +
        '<button class="btn-primary btn-block mt-4" type="button" data-action="goto-centres">Choose a centre</button>';
      return;
    }
    saveDraft({ centreId: centre.id });
    var selected = flowTestIds().filter(function (id) { return centreOffers(centre, CATALOG[id]); });
    var draft = getDraft();
    var members = (draft.members || []).slice();
    var who = getSession() || getAccount() || {};
    var dateVal = S.params.date || draft.date || todayISO();
    var slotVal = S.params.slot || draft.slot || SLOTS[0];

    var testChecks = selected.map(function (id) {
      var t = CATALOG[id];
      return '<label class="check-row"><input type="checkbox" data-test-check="' + esc(id) + '" checked>' +
        '<span><strong>' + esc(t.name) + '</strong><br><small class="mono muted-sm">' + esc(t.code) + ' · ' + esc(t.time) + '</small></span>' +
        '<span class="row-price mono">' + inr(centrePrice(t, centre)) + '</span></label>';
    }).join('');
    var available = Object.keys(CATALOG).filter(function (id) { return centreOffers(centre, CATALOG[id]) && selected.indexOf(id) === -1; });
    var groups = {};
    available.forEach(function (id) { var t = CATALOG[id]; (groups[t.familyName] = groups[t.familyName] || []).push(t); });
    var addOptions = '<option value="">Choose another test available here…</option>' + Object.keys(groups).map(function (fam) {
      return '<optgroup label="' + esc(fam) + '">' + groups[fam].map(function (t) {
        return '<option value="' + esc(t.id) + '">' + esc(t.name) + ' · ' + inr(centrePrice(t, centre)) + '</option>';
      }).join('') + '</optgroup>';
    }).join('');

    wrap.innerHTML = topbar('Centre & booking') +
      '<figure class="detail-figure"><img class="detail-img" src="' + esc(centre.img) + '" alt="' + esc(centre.name) + '" width="800" height="500"><figcaption class="detail-plate">' + esc(centre.area) + ' · ' + esc(centre.city) + '</figcaption></figure>' +
      '<h1 class="screen-h1 mt-4" style="font-size:1.5rem">' + esc(centre.name) + '</h1>' +
      '<p class="ink2-sm mt-2">' + icon('i-pin') + ' ' + esc(centre.area) + ', ' + esc(centre.city) + ' · ' + centre.distanceKm.toFixed(1) + ' km · ' + esc(centre.hours) + '</p>' +
      '<p class="stars-row">' + starsHTML(centre.rating, centre.reviews) + '</p>' +
      '<div class="chip-row mt-3">' + centre.facilities.map(function (f) { return '<span class="chip">' + esc(f) + '</span>'; }).join('') + '</div>' +
      '<h3 class="mt-5" style="font-size:var(--text-base)">Services at this centre</h3>' +
      '<div class="chip-row mt-3">' + centre.families.map(function (fid) {
        var fam = FAMILIES[fid];
        return '<span class="chip">' + esc(fam ? fam.name : fid) + '</span>';
      }).join('') + '</div>' +
      '<p class="ink2-sm mt-3"><strong style="color:var(--ink)">Address:</strong> ' + esc(centre.address) + '<br>' +
        icon('i-phone') + ' <a href="tel:+919876543210" class="mono">' + esc(centre.phoneDisplay) + '</a> <span class="muted-sm" style="font-size:var(--text-xs)">(placeholder)</span></p>' +

      '<div class="m-card pad-card mt-6">' +
        '<h3 style="font-size:var(--text-lg)">Book at this centre</h3>' +
        '<ol class="bk-steps"><li>1 · Centre</li><li aria-hidden="true">›</li><li class="on">2 · Date &amp; members</li><li aria-hidden="true">›</li><li>3 · Review &amp; pay</li></ol>' +
        '<div class="stack mt-3">' +
          '<div class="m-field"><label class="m-label" for="bk-date">Preferred date</label><input class="m-input" id="bk-date" type="date" value="' + esc(dateVal) + '"></div>' +
          '<div class="m-field"><span class="m-label">Time slot</span><div class="slot-row" role="radiogroup" aria-label="Time slot">' +
            SLOTS.map(function (s, i) {
              return '<label class="slot-pill"><input type="radio" name="bk-slot" value="' + esc(s) + '"' + (slotVal === s ? ' checked' : '') + '><span><strong>' + SLOT_SHORT[i].label + '</strong><small>' + SLOT_SHORT[i].range + '</small></span></label>';
            }).join('') + '</div></div>' +
        '</div>' +
        '<h4 class="mt-5" style="font-size:var(--text-base)">Your tests</h4>' +
        '<div id="selectedTestsList" class="stack mt-3">' + (testChecks || '<p class="muted-sm">None selected yet — add a test available here below.</p>') + '</div>' +
        '<div style="display:flex;gap:var(--space-2);margin-top:var(--space-3)"><select class="m-select" id="addTestSelect" aria-label="Add another test available at this centre" style="flex:1">' + addOptions + '</select>' +
          '<button class="btn-ghost btn-sm" type="button" data-action="add-flow-test" style="flex:none">Add test</button></div>' +

        '<h4 class="mt-6" style="font-size:var(--text-base)">Family members</h4>' +
        '<p class="ink2-sm">Add everyone this booking is for — yourself first, then family.</p>' +
        '<div class="stack mt-3">' +
          '<div class="m-field"><label class="m-label" for="member-name">Full name</label><input class="m-input" id="member-name" type="text" placeholder="e.g. Priya Sharma" value="' + esc(who.name || '') + '"></div>' +
          '<div class="grid-3">' +
            '<div class="m-field"><label class="m-label" for="member-age">Age</label><input class="m-input" id="member-age" type="number" min="1" max="120" inputmode="numeric" placeholder="Age"></div>' +
            '<div class="m-field"><label class="m-label" for="member-gender">Gender</label><select class="m-select" id="member-gender"><option value="">Select</option><option>Female</option><option>Male</option><option>Other</option></select></div>' +
            '<div class="m-field"><label class="m-label" for="member-relation">Relation</label><select class="m-select" id="member-relation"><option>Self</option><option>Spouse</option><option>Parent</option><option>Child</option><option>Sibling</option><option>Other</option></select></div>' +
          '</div>' +
          '<div class="m-field"><label class="m-label" for="member-phone">Mobile (optional)</label><input class="m-input" id="member-phone" type="tel" inputmode="tel" placeholder="10-digit mobile number" value="' + esc(who.phone || '') + '"></div>' +
          '<p class="field-error" id="memberError" hidden></p>' +
          '<button class="btn-ghost btn-block" type="button" data-action="add-member">Add family member</button>' +
        '</div>' +
        '<div class="list-stack mt-3" id="membersList">' + membersListHTML(members) + '</div>' +
        '<p class="field-error mt-3" id="centreFormError" hidden></p>' +
        '<button class="btn-primary btn-block mt-4" type="button" data-action="centre-continue">Review &amp; pay ' + icon('i-arrow') + '</button>' +
      '</div>';
    var d = $('#bk-date');
    if (d) d.min = todayISO();
  }

  /* ---------- BOOKING FLOW: checkout ---------- */
  function checkoutTotals(testIds, centre) {
    var subtotal = centreTotal(testIds, centre);
    var mrpTotal = testIds.reduce(function (s, id) { return CATALOG[id] ? s + CATALOG[id].mrp : s; }, 0);
    return { subtotal: subtotal, mrpTotal: mrpTotal, savings: mrpTotal - subtotal, total: subtotal };
  }
  function checkoutMembersHTML(members, selectedSet) {
    if (!members.length) return '<p class="field-error">No family members yet — add at least one below.</p>';
    return members.map(function (m) {
      return '<div class="check-row"><input type="checkbox" id="memchk-' + esc(m.id) + '" data-member-check="' + esc(m.id) + '"' + (selectedSet.has(m.id) ? ' checked' : '') + '>' +
        '<label for="memchk-' + esc(m.id) + '" style="flex:1;min-width:0"><strong>' + esc(m.name) + '</strong><br><small class="muted-sm">' + esc(m.relation) + ' · Age ' + esc(m.age) + ' · ' + esc(m.gender) + '</small></label>' +
        '<button class="member-remove" type="button" data-action="co-remove-member" data-id="' + esc(m.id) + '">Remove</button></div>';
    }).join('');
  }
  function renderCheckoutMembersInto() {
    var wrap = $('#coMembers');
    if (!wrap) return;
    var draft = getDraft();
    var members = (draft.members || []).slice();
    var selected = new Set(draft.selectedMemberIds && draft.selectedMemberIds.length ? draft.selectedMemberIds : members.map(function (m) { return m.id; }));
    wrap.innerHTML = checkoutMembersHTML(members, selected);
  }
  function syncCheckoutDraftFromDom() {
    var patch = {};
    var nameEl = $('#payer-name'), phoneEl = $('#payer-phone'), emailEl = $('#payer-email');
    if (nameEl || phoneEl || emailEl) {
      patch.payer = {
        name: nameEl ? nameEl.value : '',
        phone: phoneEl ? phoneEl.value : '',
        email: emailEl ? emailEl.value : ''
      };
    }
    var dateEl = $('#co-date'), slotEl = $('#co-slot');
    if (dateEl) patch.date = dateEl.value;
    if (slotEl) patch.slot = slotEl.value;
    var methodRadio = $('input[name="paymethod"]:checked');
    if (methodRadio) patch.payMethod = methodRadio.value;
    var selected = [];
    $all('[data-member-check]').forEach(function (cb) { if (cb.checked) selected.push(cb.getAttribute('data-member-check')); });
    if ($('#coMembers')) patch.selectedMemberIds = selected;
    if (Object.keys(patch).length) saveDraft(patch);
  }
  function renderCheckout() {
    var wrap = $('#checkoutWrap');
    if (!wrap) return;
    var draft = getDraft();
    var centre = draft.centreId ? CENTRE_BY_ID[draft.centreId] : null;
    var testIds = (draft.testIds && draft.testIds.length ? draft.testIds : getBasketIds()).filter(function (id) { return CATALOG[id]; });
    if (!centre || !testIds.length) {
      wrap.innerHTML = topbar('Review & pay') +
        '<div class="banner banner-error"><strong>Nothing to check out yet.</strong> Choose your tests and a centre first — then you will land here to confirm family members, the centre address and payment.</div>' +
        '<button class="btn-primary btn-block mt-4" type="button" data-action="goto-centres">Choose a centre</button>';
      return;
    }
    var members = (draft.members || []).slice();
    members.forEach(function (m) { if (!m.id) m.id = 'm' + Math.random().toString(36).slice(2, 8); });
    var selectedMembers = new Set(draft.selectedMemberIds && draft.selectedMemberIds.length ? draft.selectedMemberIds : members.map(function (m) { return m.id; }));
    var totals = checkoutTotals(testIds, centre);
    var who = getSession() || getAccount() || {};
    var payer = draft.payer || {};
    var slotVal = draft.slot && SLOTS.indexOf(draft.slot) !== -1 ? draft.slot : SLOTS[0];
    var method = draft.payMethod === 'online' ? 'online' : 'centre';

    var testsHTML = testIds.map(function (id) {
      var t = CATALOG[id];
      return '<div class="compare-row"><span style="flex:1;min-width:0"><strong>' + esc(t.name) + '</strong><br><small class="mono muted-sm">' + esc(t.code) + ' · ' + esc(t.familyName) + '</small></span>' +
        '<span class="mono" style="font-weight:700">' + inr(centrePrice(t, centre)) + '</span>' +
        '<button class="member-remove" type="button" data-action="co-remove-test" data-id="' + esc(id) + '" style="margin:0">Remove</button></div>';
    }).join('');

    wrap.innerHTML = topbar('Review & pay') +
      '<ol class="bk-steps"><li><a href="#" data-action="goto-centres">1 · Centre</a></li><li aria-hidden="true">›</li><li><a href="#" data-action="back">2 · Date &amp; members</a></li><li aria-hidden="true">›</li><li class="on">3 · Review &amp; pay</li></ol>' +

      '<div class="m-card pad-card"><h3 style="font-size:var(--text-base)">Your tests</h3><div id="coTests">' + testsHTML + '</div></div>' +

      '<div class="m-card pad-card mt-4"><h3 style="font-size:var(--text-base)">Family members</h3>' +
        '<p class="ink2-sm">Tick everyone this booking is for. Add or remove members before confirming.</p>' +
        '<div class="stack mt-3" id="coMembers">' + checkoutMembersHTML(members, selectedMembers) + '</div>' +
        '<div class="stack mt-4">' +
          '<div class="m-field"><label class="m-label" for="cm-name">Full name</label><input class="m-input" id="cm-name" type="text" placeholder="e.g. Rohan Sharma"></div>' +
          '<div class="grid-3">' +
            '<div class="m-field"><label class="m-label" for="cm-age">Age</label><input class="m-input" id="cm-age" type="number" min="1" max="120" inputmode="numeric" placeholder="Age"></div>' +
            '<div class="m-field"><label class="m-label" for="cm-gender">Gender</label><select class="m-select" id="cm-gender"><option value="">Select</option><option>Female</option><option>Male</option><option>Other</option></select></div>' +
            '<div class="m-field"><label class="m-label" for="cm-relation">Relation</label><select class="m-select" id="cm-relation"><option>Self</option><option>Spouse</option><option>Parent</option><option>Child</option><option>Sibling</option><option>Other</option></select></div>' +
          '</div>' +
          '<p class="field-error" id="coMemberError" hidden></p>' +
          '<button class="btn-ghost btn-block" type="button" data-action="co-add-member">Add family member</button>' +
        '</div></div>' +

      '<div class="m-card pad-card mt-4"><h3 style="font-size:var(--text-base)">Date &amp; time</h3>' +
        '<div class="grid-2 mt-3">' +
          '<div class="m-field"><label class="m-label" for="co-date">Preferred date</label><input class="m-input" id="co-date" type="date" value="' + esc(draft.date && draft.date >= todayISO() ? draft.date : todayISO()) + '"></div>' +
          '<div class="m-field"><label class="m-label" for="co-slot">Time slot</label><select class="m-select" id="co-slot">' +
            SLOTS.map(function (s) { return '<option' + (s === slotVal ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select></div>' +
        '</div></div>' +

      '<div class="m-card pad-card mt-4"><h3 style="font-size:var(--text-base)">Your details</h3>' +
        '<div class="stack mt-3">' +
          '<div class="m-field"><label class="m-label" for="payer-name">Full name</label><input class="m-input" id="payer-name" type="text" autocomplete="name" value="' + esc(payer.name || who.name || '') + '" placeholder="Who is booking?"></div>' +
          '<div class="m-field"><label class="m-label" for="payer-phone">Mobile number</label><input class="m-input" id="payer-phone" type="tel" inputmode="tel" autocomplete="tel" value="' + esc(payer.phone || who.phone || draft.phone || '') + '" placeholder="10-digit mobile number"></div>' +
          '<div class="m-field"><label class="m-label" for="payer-email">Email (optional)</label><input class="m-input" id="payer-email" type="email" autocomplete="email" value="' + esc(payer.email || who.email || '') + '" placeholder="you@example.com"></div>' +
        '</div></div>' +

      '<div class="m-card pad-card mt-4"><h3 style="font-size:var(--text-base)">Payment</h3>' +
        '<div class="stack mt-3">' +
          '<label class="pay-option"><input type="radio" name="paymethod" value="centre"' + (method === 'centre' ? ' checked' : '') + '><span><strong style="display:block">Pay at centre</strong><small class="ink2-sm">Pay ' + inr(totals.total) + ' at the centre on your visit. Nothing charged now.</small></span></label>' +
          '<label class="pay-option"><input type="radio" name="paymethod" value="online"' + (method === 'online' ? ' checked' : '') + '><span><strong style="display:block">Pay online now</strong><small class="ink2-sm">Demo card: 4242… succeeds, …0002 declines.</small></span></label>' +
        '</div>' +
        '<div id="onlinePanel"' + (method === 'online' ? '' : ' hidden') + ' class="mt-4">' +
          '<div class="m-field"><label class="m-label" for="card-number">Card number</label><input class="m-input mono" id="card-number" inputmode="numeric" autocomplete="cc-number" placeholder="4242 4242 4242 4242"></div>' +
          '<div class="grid-2 mt-3">' +
            '<div class="m-field"><label class="m-label" for="card-expiry">Expiry</label><input class="m-input mono" id="card-expiry" inputmode="numeric" autocomplete="cc-exp" placeholder="12/28"></div>' +
            '<div class="m-field"><label class="m-label" for="card-cvv">CVV</label><input class="m-input mono" id="card-cvv" inputmode="numeric" autocomplete="cc-csc" placeholder="123"></div>' +
          '</div></div></div>' +

      '<div class="m-card pad-card mt-4"><h3 style="font-size:var(--text-base)">Confirm centre</h3>' +
        '<h4 class="mt-2" style="font-size:var(--text-base)">' + esc(centre.name) + '</h4>' +
        '<p class="ink2-sm mt-1">' + esc(centre.address) + '<br>' + esc(centre.area) + ', ' + esc(centre.city) + ' · ' + centre.distanceKm.toFixed(1) + ' km away<br>' +
        icon('i-clock') + ' ' + esc(centre.hours) + ' · ' + icon('i-phone') + ' ' + esc(centre.phoneDisplay) + '</p>' +
        '<p class="mt-2"><a href="#" data-action="goto-centres" style="font-weight:600;color:var(--accent-dark)">Change centre</a></p>' +
        '<div class="summary-rows">' +
          '<div class="summary-row"><span>Tests at centre prices</span><strong class="mono">' + inr(totals.subtotal) + '</strong></div>' +
          '<div class="summary-row"><span>MRP total</span><span class="mono">' + inr(totals.mrpTotal) + '</span></div>' +
          '<div class="summary-row"><span>Centre / collection fee</span><strong class="mono">Included</strong></div>' +
          '<div class="summary-row summary-save"><span>You save ' + inr(totals.savings) + '</span><span></span></div>' +
          '<div class="summary-row summary-total"><span>Total</span><span class="mono">' + inr(totals.total) + '</span></div>' +
        '</div>' +
        '<div class="banner banner-error" id="checkoutAlert" hidden style="margin-top:var(--space-4)"></div>' +
        '<button class="btn-primary btn-block mt-4" type="button" data-action="confirm-booking" id="confirmBookingBtn">Confirm booking ' + icon('i-arrow') + '</button>' +
        '<p class="muted-sm mt-2" style="text-align:center;font-size:var(--text-xs)">Demo checkout — no real payment is taken.</p>' +
        '<div class="trust-row">' +
          '<span class="trust-item">' + icon('i-shield') + 'Sealed &amp; scanned sample</span>' +
          '<span class="trust-item">' + icon('i-clock') + 'Free reschedule · 2 hrs before</span>' +
          '<span class="trust-item">' + icon('i-report') + 'Report by SMS &amp; app</span>' +
        '</div>' +
      '</div>';
    var cd = $('#co-date');
    if (cd) cd.min = todayISO();
  }
  function confirmBooking() {
    var draft = getDraft();
    var centre = CENTRE_BY_ID[draft.centreId || ''];
    var testIds = (draft.testIds && draft.testIds.length ? draft.testIds : getBasketIds()).filter(function (id) { return CATALOG[id]; });
    var alertEl = $('#checkoutAlert');
    function alertFail(field, msg) {
      if (!alertEl) return;
      alertEl.textContent = msg;
      alertEl.hidden = false;
      scrollElIntoMain(alertEl, 'smooth');
      if (field) { field.setAttribute('aria-invalid', 'true'); if (field.focus) field.focus(); }
    }
    if (!centre) { alertFail(null, 'Choose a centre first, then come back to review and pay.'); return; }
    if (!testIds.length) { alertFail(null, 'Add at least one test before confirming your booking.'); return; }
    var members = (draft.members || []).slice();
    var selectedIds = new Set(draft.selectedMemberIds && draft.selectedMemberIds.length ? draft.selectedMemberIds : members.map(function (m) { return m.id; }));
    $all('[data-member-check]').forEach(function (cb) {
      if (cb.checked) selectedIds.add(cb.getAttribute('data-member-check'));
      else selectedIds.delete(cb.getAttribute('data-member-check'));
    });
    if (!selectedIds.size) { alertFail(null, 'Select at least one family member this booking is for.'); return; }
    var dateEl = $('#co-date'), slotEl = $('#co-slot');
    if (!dateEl.value || dateEl.value < todayISO()) { alertFail(dateEl, 'Pick today or a future date for your visit.'); return; }
    var payerName = $('#payer-name'), payerPhone = $('#payer-phone'), payerEmail = $('#payer-email');
    if (payerName.value.trim().length < 3) { alertFail(payerName, 'Enter your full name for the booking confirmation.'); return; }
    var phone = validPhone(payerPhone.value);
    if (!phone) { alertFail(payerPhone, 'Enter a valid 10-digit mobile number — your booking ID arrives by SMS.'); return; }
    var email = payerEmail.value.trim();
    if (email && !validEmail(email)) { alertFail(payerEmail, 'Enter a valid email address, or leave it blank.'); return; }
    var methodRadio = $('input[name="paymethod"]:checked');
    var method = methodRadio ? methodRadio.value : 'centre';
    var cardEl = $('#card-number'), expEl = $('#card-expiry'), cvvEl = $('#card-cvv');
    var cardDigits = '';
    if (method === 'online') {
      cardDigits = cardEl.value.replace(/\D/g, '');
      if (cardDigits.length !== 16) { alertFail(cardEl, 'Enter the 16-digit card number. Demo success card: 4242 4242 4242 4242.'); return; }
      var parts = expEl.value.split('/');
      var expOk = parts.length === 2 && /^\d{2}$/.test(parts[0]) && /^\d{2}$/.test(parts[1]) && Number(parts[0]) >= 1 && Number(parts[0]) <= 12;
      if (!expOk) { alertFail(expEl, 'Enter the card expiry as MM/YY.'); return; }
      if (new Date(2000 + Number(parts[1]), Number(parts[0]), 1) <= new Date()) { alertFail(expEl, 'This card has expired — enter a future expiry date.'); return; }
      if (!/^\d{3,4}$/.test(cvvEl.value.trim())) { alertFail(cvvEl, 'Enter the 3-digit CVV on the back of the card.'); return; }
    }
    if (alertEl) alertEl.hidden = true;
    var btn = $('#confirmBookingBtn');
    if (btn) { btn.disabled = true; btn.textContent = method === 'online' ? 'Processing payment…' : 'Confirming booking…'; }
    var totals = checkoutTotals(testIds, centre);
    var booking = {
      ref: makeRef(),
      createdAt: new Date().toISOString(),
      status: method === 'online' ? 'confirmed' : 'booked_pay_at_centre',
      testIds: testIds.slice(),
      tests: testIds.map(function (id) {
        var item = CATALOG[id];
        return { id: item.id, name: item.name, code: item.code, familyName: item.familyName, price: centrePrice(item, centre), mrp: item.mrp };
      }),
      total: totals.total,
      mrpTotal: totals.mrpTotal,
      savings: totals.savings,
      centre: { id: centre.id, name: centre.name, address: centre.address, area: centre.area, city: centre.city, phoneDisplay: centre.phoneDisplay, hours: centre.hours },
      date: dateEl.value,
      slot: slotEl.value,
      members: members.filter(function (m) { return selectedIds.has(m.id); }),
      payer: { name: payerName.value.trim(), phone: phone, email: email },
      paymentMethod: method,
      paidAmount: method === 'online' ? totals.total : 0,
      paymentError: null,
      cancelledAt: null
    };
    function finish(declined) {
      if (declined) {
        booking.status = 'payment_failed';
        booking.paidAmount = 0;
        booking.paymentError = 'Your card was declined by the bank (demo decline). No amount was charged — retry payment or pay at the centre.';
      }
      var list = getBookings();
      list.unshift(booking);
      saveBookings(list);
      var remaining = getBasketIds().filter(function (id) { return testIds.indexOf(id) === -1; });
      setBasketIds(remaining);
      removeKey(DRAFT_KEY);
      S.stack = [];
      S.flowReturn = null;
      updateBell();
      showView('booking-detail', { ref: booking.ref });
    }
    if (method === 'online') {
      setTimeout(function () { finish(cardDigits.slice(-4) === '0002'); }, 900);
    } else {
      finish(false);
    }
  }

  /* ---------- BOOKINGS ---------- */
  var STATUS_META = {
    confirmed: { label: 'Confirmed — Paid Online', cls: 'status-ok' },
    booked_pay_at_centre: { label: 'Confirmed — Pay at Centre', cls: 'status-warn' },
    payment_failed: { label: 'Payment Not Processed', cls: 'status-error' },
    cancelled: { label: 'Cancelled', cls: 'status-error' }
  };
  function renderBookings() {
    var wrap = $('#bookingsWrap');
    if (!wrap) return;
    var bookings = getBookings();
    if (!bookings.length) {
      wrap.innerHTML = '<div class="m-card pad-card" style="text-align:center;padding:var(--space-8) var(--space-5)">' +
        '<p style="font-weight:700">No bookings yet</p>' +
        '<p class="muted-sm mt-2">Bookings you confirm here will appear with their booking IDs and status.</p>' +
        '<button class="btn-primary btn-sm mt-4" type="button" data-nav="tests">Browse tests</button></div>';
      return;
    }
    wrap.innerHTML = '<div class="list-stack">' + bookings.map(function (b) {
      var meta = STATUS_META[b.status] || STATUS_META.cancelled;
      return '<button class="m-card row-card" type="button" data-action="open-booking" data-ref="' + esc(b.ref) + '">' +
        '<span class="row-main"><span class="mono" style="font-size:var(--text-xs);color:var(--accent-dark)">' + esc(b.ref) + '</span>' +
        '<span class="row-name" style="display:block">' + esc(b.tests.map(function (t) { return t.name; }).join(', ')) + '</span>' +
        '<span class="row-sub" style="display:block">' + esc(b.centre.name) + ' · ' + esc(fmtDate(b.date)) + '</span></span>' +
        '<span class="status-chip ' + meta.cls + '">' + esc(meta.label) + '</span></button>';
    }).join('') + '</div>';
  }
  function findBooking(ref) {
    var found = null;
    getBookings().forEach(function (b) { if (b.ref === ref) found = b; });
    return found;
  }
  function updateBookingByRef(ref, mutator) {
    saveBookings(getBookings().map(function (b) {
      if (b.ref !== ref) return b;
      var copy = JSON.parse(JSON.stringify(b));
      mutator(copy);
      return copy;
    }));
  }
  function renderBookingDetail(ref) {
    var wrap = $('#bookingDetailWrap');
    if (!wrap) return;
    var booking = findBooking(ref);
    if (!booking) {
      wrap.innerHTML = topbar('Booking') +
        '<div class="banner banner-error"><strong>Booking not found.</strong> We could not find a booking with ID ' + esc(ref || '—') + ' on this device. Check the ID on your confirmation (it looks like PC-12345).</div>' +
        '<button class="btn-primary btn-block mt-4" type="button" data-nav="tests">Book a test</button>';
      return;
    }
    var meta = STATUS_META[booking.status] || STATUS_META.cancelled;
    var bannerCls = booking.status === 'confirmed' ? 'banner-ok' : (booking.status === 'booked_pay_at_centre' ? 'banner-warn' : 'banner-error');
    var bannerHTML = '';
    if (booking.status === 'confirmed') bannerHTML = '<strong>Booking confirmed.</strong> ' + inr(booking.paidAmount) + ' paid online. Show your booking ID at the centre.';
    else if (booking.status === 'booked_pay_at_centre') bannerHTML = '<strong>Booking confirmed — pay at centre.</strong> Pay ' + inr(booking.total) + ' at ' + esc(booking.centre.name) + ' on ' + esc(fmtDate(booking.date)) + '. Show your booking ID when you arrive.';
    else if (booking.status === 'payment_failed') bannerHTML = '<strong>Payment was not processed.</strong> ' + esc(booking.paymentError || 'The payment did not go through.') + ' Retry payment below, or switch to pay at centre.';
    else bannerHTML = '<strong>This booking was cancelled and will not be processed.</strong> Cancelled on ' + esc(booking.cancelledAt ? fmtDate(booking.cancelledAt.slice(0, 10)) : '—') + '. No amount is due.';

    var actions = '';
    if (booking.status === 'payment_failed') {
      actions = '<div class="m-card pad-card mt-4"><h3 style="font-size:var(--text-base)">Retry payment</h3>' +
        '<p class="ink2-sm">Demo: 4242 4242 4242 4242 succeeds; a card ending 0002 is declined.</p>' +
        '<div class="stack mt-3">' +
          '<div class="m-field"><label class="m-label" for="retry-card">Card number</label><input class="m-input mono" id="retry-card" inputmode="numeric" placeholder="4242 4242 4242 4242"></div>' +
          '<div class="grid-2">' +
            '<div class="m-field"><label class="m-label" for="retry-expiry">Expiry</label><input class="m-input mono" id="retry-expiry" inputmode="numeric" placeholder="12/28"></div>' +
            '<div class="m-field"><label class="m-label" for="retry-cvv">CVV</label><input class="m-input mono" id="retry-cvv" inputmode="numeric" placeholder="123"></div>' +
          '</div>' +
          '<p class="field-error" id="retryError" hidden></p>' +
          '<button class="btn-primary btn-block" type="button" data-action="retry-pay" data-ref="' + esc(booking.ref) + '">Retry payment · ' + inr(booking.total) + '</button>' +
          '<button class="btn-ghost btn-block" type="button" data-action="pay-at-centre" data-ref="' + esc(booking.ref) + '">Switch to pay at centre</button>' +
        '</div></div>';
    } else if (booking.status !== 'cancelled') {
      actions = '<button class="btn-ghost btn-block mt-4" type="button" data-action="cancel-start" data-ref="' + esc(booking.ref) + '">Cancel booking</button>';
    }

    wrap.innerHTML = topbar('Booking details') +
      '<div class="banner ' + bannerCls + '">' + bannerHTML + '</div>' +
      '<div class="id-card"><p class="id-label">Booking ID</p><p class="id-value">' + esc(booking.ref) + '</p><div class="barcode" aria-hidden="true"></div>' +
        '<p class="mt-3"><span class="status-chip ' + meta.cls + '">' + esc(meta.label) + '</span></p></div>' +
      '<div class="m-card pad-card mt-4"><h3 style="font-size:var(--text-base)">Tests booked</h3>' +
        booking.tests.map(function (t) {
          return '<div class="compare-row"><span style="flex:1;min-width:0"><strong>' + esc(t.name) + '</strong><br><small class="mono muted-sm">' + esc(t.code) + ' · ' + esc(t.familyName) + '</small></span><span class="mono" style="font-weight:700">' + inr(t.price) + '</span></div>';
        }).join('') + '</div>' +
      '<div class="m-card pad-card mt-4"><h3 style="font-size:var(--text-base)">Family members</h3>' +
        booking.members.map(function (m) {
          return '<div class="compare-row"><span><strong>' + esc(m.name) + '</strong><br><small class="muted-sm">' + esc(m.relation) + ' · Age ' + esc(m.age) + ' · ' + esc(m.gender) + '</small></span></div>';
        }).join('') + '</div>' +
      '<div class="m-card pad-card mt-4"><h3 style="font-size:var(--text-base)">Centre</h3>' +
        '<p class="mt-1" style="font-weight:600">' + esc(booking.centre.name) + '</p>' +
        '<p class="ink2-sm">' + esc(booking.centre.address) + ', ' + esc(booking.centre.area) + ', ' + esc(booking.centre.city) + '</p>' +
        '<p class="ink2-sm">' + icon('i-phone') + ' <a href="tel:+919876543210" class="mono">' + esc(booking.centre.phoneDisplay) + '</a> (placeholder)<br>' +
        icon('i-calendar') + ' ' + esc(fmtDate(booking.date)) + ' · ' + esc(booking.slot) + '</p></div>' +
      '<div class="m-card pad-card mt-4"><h3 style="font-size:var(--text-base)">Payment summary</h3>' +
        '<div class="summary-rows" style="margin-top:var(--space-3)">' +
          '<div class="summary-row"><span>Total</span><strong class="mono">' + inr(booking.total) + '</strong></div>' +
          '<div class="summary-row summary-save"><span>You save ' + inr(booking.savings) + '</span><span></span></div>' +
          '<div class="summary-row"><span>Booked by</span><span style="text-align:right">' + esc(booking.payer.name) + '<br><small class="mono muted-sm">+91 ' + esc(booking.payer.phone) + '</small></span></div>' +
          '<div class="summary-row summary-total"><span>Status</span><span style="text-align:right">' +
            (booking.status === 'confirmed' ? inr(booking.paidAmount) + ' paid online' : booking.status === 'booked_pay_at_centre' ? inr(booking.total) + ' due at centre' : 'Nothing charged yet') + '</span></div>' +
        '</div></div>' +
      actions;
  }
  function retryPayment(ref) {
    var err = $('#retryError');
    var cardEl = $('#retry-card');
    if (!cardEl) return;
    var digits = cardEl.value.replace(/\D/g, '');
    if (digits.length !== 16) { fail(err, cardEl, 'Enter the 16-digit card number.'); return; }
    if (!/^\d{2}\/\d{2}$/.test($('#retry-expiry').value.trim())) { fail(err, $('#retry-expiry'), 'Enter the card expiry as MM/YY.'); return; }
    if (!/^\d{3,4}$/.test($('#retry-cvv').value.trim())) { fail(err, $('#retry-cvv'), 'Enter the 3-digit CVV.'); return; }
    showError(err, '');
    if (digits.slice(-4) === '0002') {
      updateBookingByRef(ref, function (b) {
        b.paymentError = 'Your card was declined by the bank (demo decline). No amount was charged — try a different card, or pay at the centre.';
      });
      toast('Payment declined — no amount was charged.');
      renderBookingDetail(ref);
      return;
    }
    updateBookingByRef(ref, function (b) {
      b.status = 'confirmed'; b.paymentMethod = 'online'; b.paidAmount = b.total; b.paymentError = null;
    });
    toast('Payment successful — booking confirmed.');
    updateBell();
    renderBookingDetail(ref);
  }

  /* ---------- PROFILE / AUTH ---------- */
  function pwStrength(pw) {
    var score = 0;
    if (!pw) return { level: 0, label: '' };
    if (pw.length >= 8) score++;
    if (pw.length >= 12) score++;
    if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
    if (/\d/.test(pw)) score++;
    if (/[^A-Za-z0-9]/.test(pw)) score++;
    var level = Math.min(4, Math.max(1, score));
    var labels = { 1: 'Weak', 2: 'Fair', 3: 'Good', 4: 'Strong' };
    return { level: level, label: labels[level] };
  }
  function renderProfile() {
    var wrap = $('#profileWrap');
    if (!wrap) return;
    var session = getSession();
    if (session && session.name) {
      var bookings = getBookings();
      var testsBooked = bookings.reduce(function (s, b) { return s + (b.tests ? b.tests.length : 0); }, 0);
      var savedTotal = bookings.reduce(function (s, b) { return s + (b.savings || 0); }, 0);
      var memberNames = {};
      bookings.forEach(function (b) { (b.members || []).forEach(function (m) { memberNames[m.name] = m; }); });
      var memberList = Object.keys(memberNames).map(function (n) { return memberNames[n]; });
      var notifOn = true;
      try { notifOn = localStorage.getItem(NOTIF_KEY) !== '0'; } catch (e) {}
      wrap.innerHTML =
        '<span class="screen-eyebrow" style="margin-top:var(--space-5)">Account</span>' +
        '<h1 class="screen-h1">Profile</h1>' +
        '<div class="profile-hero"><span class="profile-avatar" aria-hidden="true">' + esc(memberInitials(session.name)) + '</span>' +
          '<span><strong style="display:block;font-size:var(--text-lg)">' + esc(session.name) + '</strong>' +
          '<span class="muted-sm">' + esc(session.email || '') + (session.phone ? ' · +91 ' + esc(session.phone) : '') + '</span></span></div>' +
        '<div class="stat-row">' +
          '<div class="stat-card"><strong>' + bookings.length + '</strong><small>Bookings</small></div>' +
          '<div class="stat-card"><strong>' + testsBooked + '</strong><small>Tests booked</small></div>' +
          '<div class="stat-card"><strong>' + inr(savedTotal) + '</strong><small>You saved</small></div>' +
        '</div>' +
        '<div class="menu-list">' +
          '<button class="menu-row" type="button" data-nav="bookings">' + icon('i-calendar') + '<span>My bookings</span><span class="row-chevron">' + icon('i-chevron') + '</span></button>' +
          '<button class="menu-row" type="button" data-action="open-basket">' + icon('i-basket') + '<span>Basket</span><span class="row-chevron">' + icon('i-chevron') + '</span></button>' +
          '<button class="menu-row" type="button" data-nav="packages">' + icon('i-heart-pulse') + '<span>Health packages</span><span class="row-chevron">' + icon('i-chevron') + '</span></button>' +
          '<button class="menu-row" type="button" data-action="goto-gold">' + icon('i-crown') + '<span>PulseCare Gold</span><span class="row-chevron">' + icon('i-chevron') + '</span></button>' +
          '<label class="menu-row" style="cursor:pointer">' + icon('i-bell') + '<span>Notifications</span><input class="switch" type="checkbox" id="notifSwitch" aria-label="Notifications"' + (notifOn ? ' checked' : '') + '></label>' +
          '<button class="menu-row" type="button" data-action="open-callback">' + icon('i-headset') + '<span>Request a callback</span><span class="row-chevron">' + icon('i-chevron') + '</span></button>' +
          '<button class="menu-row" type="button" data-action="call-centre">' + icon('i-phone') + '<span>Call us · +91 98765 43210 <small class="mono muted-sm">(placeholder)</small></span><span class="row-chevron">' + icon('i-chevron') + '</span></button>' +
          '<button class="menu-row" type="button" data-action="logout">' + icon('i-user') + '<span>Log out</span><span class="row-chevron">' + icon('i-chevron') + '</span></button>' +
        '</div>' +
        '<div class="sec-head"><h3>Family members</h3></div>' +
        (memberList.length
          ? '<div class="list-stack">' + memberList.map(function (m) {
              return '<div class="member-card"><span class="avatar" aria-hidden="true">' + esc(memberInitials(m.name)) + '</span><span><strong>' + esc(m.name) + '</strong><br><small class="muted-sm">' + esc(m.relation) + ' · Age ' + esc(m.age) + ' · ' + esc(m.gender) + '</small></span></div>';
            }).join('') + '</div>'
          : '<p class="muted-sm">Family members from your bookings will appear here.</p>') +
        '<p class="muted-sm mt-5" style="font-size:var(--text-xs)">Demo only — accounts live in this browser, never sent anywhere.</p>';
      return;
    }
    var mode = S.authMode;
    var head = '<span class="screen-eyebrow" style="margin-top:var(--space-5)">Account</span>' +
      '<h1 class="screen-h1">Welcome to PulseCare</h1>' +
      '<p class="screen-desc">Login to book tests, track samples and manage family bookings — or create an account in under a minute.</p>';
    if (mode === 'forgot') {
      wrap.innerHTML = head +
        '<form id="forgotForm" novalidate class="stack mt-4">' +
          '<div class="m-field"><label class="m-label" for="forgot-email">Email address</label><input class="m-input" id="forgot-email" type="email" autocomplete="email" placeholder="you@example.com"></div>' +
          '<p class="field-error" id="forgotError" hidden></p>' +
          '<button class="btn-primary btn-block" type="submit">Send reset link</button>' +
          '<button class="btn-ghost btn-block" type="button" data-action="auth-mode" data-mode="login">Back to login</button>' +
        '</form>' +
        '<p class="muted-sm mt-3" style="text-align:center;font-size:var(--text-xs)">Demo only — no email is sent.</p>';
      return;
    }
    var loginPanel = '<form id="loginForm" novalidate class="stack mt-4">' +
      '<div class="m-field"><label class="m-label" for="login-email">Email address</label><input class="m-input" id="login-email" type="email" autocomplete="email" placeholder="you@example.com"></div>' +
      '<div class="m-field"><label class="m-label" for="login-password">Password</label><input class="m-input" id="login-password" type="password" autocomplete="current-password" placeholder="Enter your password"></div>' +
      '<p class="field-error" id="loginError" hidden></p>' +
      '<button class="btn-primary btn-block" type="submit">Sign in</button>' +
      '<button class="sec-link" type="button" data-action="auth-forgot" style="align-self:center">Forgot password?</button></form>';
    var signupPanel = '<form id="signupForm" novalidate class="stack mt-4">' +
      '<div class="m-field"><label class="m-label" for="signup-name">Full name</label><input class="m-input" id="signup-name" type="text" autocomplete="name" placeholder="e.g. Priya Sharma"></div>' +
      '<div class="m-field"><label class="m-label" for="signup-phone">Mobile number</label><input class="m-input" id="signup-phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="98XXX XXXXX"></div>' +
      '<div class="m-field"><label class="m-label" for="signup-email">Email address</label><input class="m-input" id="signup-email" type="email" autocomplete="email" placeholder="you@example.com"></div>' +
      '<div class="m-field"><label class="m-label" for="signup-password">Password</label><input class="m-input" id="signup-password" type="password" autocomplete="new-password" placeholder="8+ characters, a letter and a number">' +
        '<span class="pw-meter"><span class="pw-bar"><span class="pw-fill" id="pwFill" data-level="0" style="display:block"></span></span><span class="pw-label" id="pwLabel"></span></span></div>' +
      '<label class="check-row"><input type="checkbox" id="signup-terms"><span>I agree to the PulseCare Terms and Privacy Policy.</span></label>' +
      '<p class="field-error" id="signupError" hidden></p>' +
      '<button class="btn-primary btn-block" type="submit">Create account</button></form>';
    wrap.innerHTML = head +
      '<div class="seg seg-2 mt-5" role="group" aria-label="Login or sign up">' +
        '<button type="button" data-action="auth-mode" data-mode="login" aria-pressed="' + (mode === 'login') + '" class="' + (mode === 'login' ? 'is-active' : '') + '">Login</button>' +
        '<button type="button" data-action="auth-mode" data-mode="signup" aria-pressed="' + (mode === 'signup') + '" class="' + (mode === 'signup' ? 'is-active' : '') + '">Sign up</button>' +
      '</div>' +
      (mode === 'login' ? loginPanel : signupPanel) +
      '<p class="muted-sm mt-3" style="text-align:center;font-size:var(--text-xs)">Demo only — accounts live in this browser, never sent anywhere.</p>';
  }
  function startSession(account, isLogin) {
    writeJSON(SESSION_KEY, { name: account.name, email: account.email, phone: account.phone || '', at: new Date().toISOString() });
    toast((isLogin ? 'Welcome back, ' : 'Welcome, ') + String(account.name).trim().split(' ')[0] + ' — signed in');
    if (S.view === 'profile') renderProfile();
  }

  /* ---------- member add (centre + checkout) ---------- */
  function handleAddMember(isCheckout) {
    var pfx = isCheckout ? 'cm-' : 'member-';
    var errEl = $(isCheckout ? '#coMemberError' : '#memberError');
    var nameEl = $('#' + pfx + 'name'), ageEl = $('#' + pfx + 'age'), genderEl = $('#' + pfx + 'gender'), relEl = $('#' + pfx + 'relation');
    var phoneEl = document.getElementById(pfx + 'phone');
    if (!nameEl) return;
    var name = nameEl.value.trim();
    var age = parseInt(ageEl.value, 10);
    if (name.length < 3) { fail(errEl, nameEl, 'Enter the family member\u2019s full name.'); return; }
    if (!age || age < 1 || age > 120) { fail(errEl, ageEl, 'Enter a valid age (1–120).'); return; }
    if (!genderEl.value) { fail(errEl, genderEl, 'Select a gender so the lab report is formatted correctly.'); return; }
    if (phoneEl && phoneEl.value.trim() && !validPhone(phoneEl.value)) { fail(errEl, phoneEl, 'Enter a valid 10-digit mobile number, or leave it blank.'); return; }
    showError(errEl, '');
    [nameEl, ageEl, genderEl].forEach(function (f) { f.removeAttribute('aria-invalid'); });
    var membersNow = (getDraft().members || []).slice();
    membersNow.push({ id: memberId(), name: name, age: age, gender: genderEl.value, relation: relEl.value, phone: phoneEl ? phoneEl.value.trim() : '' });
    saveDraft({ members: membersNow, selectedMemberIds: membersNow.map(function (m) { return m.id; }) });
    if (isCheckout) renderCheckoutMembersInto();
    else renderCentreMembersInto(membersNow);
    nameEl.value = ''; ageEl.value = ''; genderEl.value = ''; relEl.value = 'Self';
    if (phoneEl) phoneEl.value = '';
    toast('Added ' + name.split(' ')[0] + ' as a family member');
    nameEl.focus();
  }

  /* ---------- events ---------- */
  document.addEventListener('click', function (ev) {
    var target = ev.target;
    if (target.classList && target.classList.contains('modal-backdrop')) { closeModal(target); return; }

    var closeBtn = target.closest ? target.closest('[data-close]') : null;
    if (closeBtn) {
      var bd = closeBtn.closest('.modal-backdrop');
      if (bd) closeModal(bd);
      return;
    }
    var navBtn = target.closest ? target.closest('[data-nav]') : null;
    if (navBtn) { goTab(navBtn.getAttribute('data-nav')); return; }

    var tileEl = target.closest ? target.closest('[data-tile]') : null;
    if (tileEl) {
      var tile = tileEl.getAttribute('data-tile');
      if (tile.indexOf('tests:') === 0) { S.seg = tile.split(':')[1]; S.testQuery = ''; goTab('tests'); }
      else if (tile === 'packages') goTab('packages');
      else if (tile === 'gold') { scrollElIntoMain($('#goldPanel')); }
      return;
    }
    var popBtn = target.closest ? target.closest('[data-pop-filter]') : null;
    if (popBtn) {
      S.popFilter = popBtn.getAttribute('data-pop-filter');
      $all('[data-pop-filter]').forEach(function (b) { b.classList.toggle('active', b === popBtn); });
      renderPopular();
      return;
    }
    var faqCatBtn = target.closest ? target.closest('[data-faq-cat]') : null;
    if (faqCatBtn) { S.faqCat = faqCatBtn.getAttribute('data-faq-cat'); renderFaq(); return; }
    var dotBtn = target.closest ? target.closest('[data-action="bento-dot"],[data-action="upnext-dot"]') : null;
    if (dotBtn) {
      var idx = Number(dotBtn.getAttribute('data-idx') || 0);
      var track = dotBtn.getAttribute('data-action') === 'bento-dot' ? $('#bentoTrack') : $('#upNextTrack');
      if (track) track.scrollTo({ left: idx * track.clientWidth * 0.88, behavior: 'smooth' });
      return;
    }

    var el = target.closest ? target.closest('[data-action]') : null;
    if (!el) return;
    var action = el.getAttribute('data-action');

    switch (action) {
      case 'back': goBack(); return;
      case 'open-basket': openBasket(); return;
      case 'close-basket': closeModal($('#basketModal')); return;
      case 'add': toggleBasket(el.getAttribute('data-add')); return;
      case 'basket-checkout': {
        var ids = getBasketIds();
        if (!ids.length) return;
        closeModal($('#basketModal'));
        startFlow(ids, {});
        return;
      }
      case 'open-search': openSearch(); return;
      case 'open-callback': {
        var fw = $('#callbackFormWrap'), sc = $('#callbackSuccess');
        if (fw) fw.hidden = false;
        if (sc) sc.hidden = true;
        openModal('callbackModal');
        setTimeout(function () { var n = $('#cbName'); if (n) n.focus(); }, 80);
        return;
      }
      case 'gold-join': {
        var goldId = 'pulsecare-gold';
        if (getBasketIds().indexOf(goldId) === -1) {
          setBasketIds(getBasketIds().concat([goldId]));
          syncBasketUI();
        }
        toast('PulseCare Gold membership added to your basket');
        openBasket();
        return;
      }
      case 'search-cat': setSearchCat(el.getAttribute('data-search-cat')); return;
      case 'hero-cat': setSearchCat(el.getAttribute('data-cat')); return;
      case 'goto-tests': goTab('tests'); return;
      case 'goto-packages': goTab('packages'); return;
      case 'goto-bookings': goTab('bookings'); return;
      case 'goto-gold': {
        goTab('home');
        setTimeout(function () { scrollElIntoMain($('#goldPanel')); }, 60);
        return;
      }
      case 'goto-centres': {
        ev.preventDefault();
        S.stack = [];
        showView('centres', { tests: flowTestIds().join(',') });
        return;
      }
      case 'tests-seg': {
        S.seg = el.getAttribute('data-seg');
        S.testQuery = '';
        renderTests();
        return;
      }
      case 'open-family': {
        ev.preventDefault();
        push('family', { kind: el.getAttribute('data-kind'), id: el.getAttribute('data-id') });
        return;
      }
      case 'open-test': {
        ev.preventDefault();
        if (el.getAttribute('data-id') === S.params.id && S.view === 'test') return;
        push('test', { id: el.getAttribute('data-id') });
        return;
      }
      case 'book-test': {
        var draftNow = getDraft();
        var extra = {};
        if (draftNow.date) extra.date = draftNow.date;
        if (draftNow.slot) extra.slot = draftNow.slot;
        if (draftNow.phone) extra.phone = draftNow.phone;
        if (draftNow.location) extra.location = draftNow.location;
        startFlow([el.getAttribute('data-id')], extra);
        return;
      }
      case 'remove-flow-test': {
        var rid = el.getAttribute('data-id');
        var next = flowTestIds().filter(function (x) { return x !== rid; });
        if (!next.length) { toast('Add a test first — this was your last selected test.'); return; }
        saveDraft({ testIds: next });
        S.params.tests = next.join(',');
        renderCentres();
        return;
      }
      case 'open-centre': {
        push('centre', { centre: el.getAttribute('data-id'), tests: flowTestIds().join(',') });
        return;
      }
      case 'add-flow-test': {
        var addSel = $('#addTestSelect');
        var addId = addSel ? addSel.value : '';
        if (!addId) { toast('Choose another test available here first.'); return; }
        var centreNow = CENTRE_BY_ID[(getDraft().centreId || S.params.centre || '')];
        var wrapList = $('#selectedTestsList');
        if (!centreNow || !wrapList) return;
        var t = CATALOG[addId];
        var label = document.createElement('label');
        label.className = 'check-row';
        label.innerHTML = '<input type="checkbox" data-test-check="' + esc(addId) + '" checked>' +
          '<span><strong>' + esc(t.name) + '</strong><br><small class="mono muted-sm">' + esc(t.code) + ' · ' + esc(t.time) + '</small></span>' +
          '<span class="row-price mono">' + inr(centrePrice(t, centreNow)) + '</span>';
        var emptyNote = wrapList.querySelector('p');
        if (emptyNote) emptyNote.remove();
        wrapList.appendChild(label);
        var opt = addSel.querySelector('option[value="' + addId + '"]');
        if (opt) opt.remove();
        toast('Added ' + t.name + ' — available at this centre.');
        return;
      }
      case 'add-member': handleAddMember(false); return;
      case 'co-add-member': handleAddMember(true); return;
      case 'remove-member': {
        var kept = (getDraft().members || []).filter(function (m) { return m.id !== el.getAttribute('data-id'); });
        saveDraft({ members: kept });
        renderCentreMembersInto(kept);
        return;
      }
      case 'co-remove-member': {
        var mid = el.getAttribute('data-id');
        var draftC = getDraft();
        var keptC = (draftC.members || []).filter(function (m) { return m.id !== mid; });
        var selKept = (draftC.selectedMemberIds || (draftC.members || []).map(function (m) { return m.id; })).filter(function (id) { return id !== mid; });
        saveDraft({ members: keptC, selectedMemberIds: selKept });
        renderCheckoutMembersInto();
        return;
      }
      case 'co-remove-test': {
        syncCheckoutDraftFromDom();
        var nextT = (getDraft().testIds || []).filter(function (x) { return x !== el.getAttribute('data-id'); });
        saveDraft({ testIds: nextT });
        renderCheckout();
        return;
      }
      case 'centre-continue': {
        var formError = $('#centreFormError');
        var dateEl = $('#bk-date');
        var slotRadio = $('input[name="bk-slot"]:checked');
        var today = todayISO();
        if (!dateEl.value || dateEl.value < today) { fail(formError, dateEl, 'Pick today or a future date for your visit.'); return; }
        var selected = [];
        $all('[data-test-check]').forEach(function (cb) { if (cb.checked) selected.push(cb.getAttribute('data-test-check')); });
        if (!selected.length) {
          showError(formError, 'Select at least one test available at this centre to continue.');
          var list = $('#selectedTestsList');
          if (list) scrollElIntoMain(list);
          return;
        }
        var draftM = getDraft();
        if (!(draftM.members || []).length) {
          showError(formError, 'Add at least one family member (including yourself) this booking is for.');
          var mn = $('#member-name');
          if (mn) mn.focus();
          return;
        }
        showError(formError, '');
        saveDraft({
          testIds: selected,
          date: dateEl.value,
          slot: slotRadio ? slotRadio.value : SLOTS[0],
          selectedMemberIds: (draftM.members || []).map(function (m) { return m.id; })
        });
        push('checkout', {});
        return;
      }
      case 'confirm-booking': confirmBooking(); return;
      case 'auth-mode': S.authMode = el.getAttribute('data-mode'); renderProfile(); return;
      case 'auth-forgot': S.authMode = 'forgot'; renderProfile(); return;
      case 'logout': {
        removeKey(SESSION_KEY);
        S.authMode = 'login';
        toast('Logged out. See you soon.');
        renderProfile();
        return;
      }
      case 'call-centre': window.location.href = 'tel:+919876543210'; return;
      case 'open-booking': push('booking-detail', { ref: el.getAttribute('data-ref') }); return;
      case 'retry-pay': retryPayment(el.getAttribute('data-ref')); return;
      case 'pay-at-centre': {
        var ref2 = el.getAttribute('data-ref');
        updateBookingByRef(ref2, function (b) {
          b.status = 'booked_pay_at_centre'; b.paymentMethod = 'centre'; b.paymentError = null; b.paidAmount = 0;
        });
        toast('Switched to pay at centre — booking confirmed.');
        updateBell();
        renderBookingDetail(ref2);
        return;
      }
      case 'cancel-start': {
        var ref3 = el.getAttribute('data-ref');
        var bk = findBooking(ref3);
        S.pendingCancel = ref3;
        var sumEl = $('#cancelSummary');
        if (sumEl && bk) {
          sumEl.innerHTML = '<div class="m-card pad-card" style="padding:var(--space-4)">' +
            '<strong>' + esc(bk.tests.map(function (t) { return t.name; }).join(', ')) + '</strong><br>' +
            '<span class="muted-sm">' + esc(bk.centre.name) + ' · ' + esc(fmtDate(bk.date)) + ' · ' + esc(bk.slot) + '</span><br>' +
            '<span class="mono" style="font-weight:700;color:var(--accent-dark)">' + esc(bk.ref) + '</span></div>';
        }
        openModal('cancelModal');
        return;
      }
      case 'open-blog': {
        var idx = Number(el.getAttribute('data-idx') || 0);
        var blog = (DATA.blogs || [])[idx];
        if (!blog) return;
        S.blogFamily = BLOG_FAMILY[idx] || 'lipid-profile';
        var famItem = FAMILIES[S.blogFamily];
        $('#blogImg').src = blog.img;
        $('#blogImg').alt = '';
        $('#blogMeta').innerHTML = '<span class="code-chip">' + esc(blog.cat) + '</span><span class="muted-sm mono">' + esc(blog.date) + ' · ' + esc(blog.mins) + ' min read</span>';
        $('#blogTitle').textContent = blog.title;
        $('#blogBody').innerHTML =
          '<p>' + esc(blog.excerpt) + '</p>' +
          '<p><strong>What to do next.</strong> If this is about a result you already have, the related tests below are the usual follow-up panels. Your treating doctor can confirm which ones apply to you — this note is a reading guide, not medical advice.</p>' +
          '<p><strong>Related at PulseCare:</strong> ' + esc(famItem ? famItem.name : '') + ' tests, with price and report time shown before you book.</p>';
        openModal('blogModal');
        return;
      }
      case 'city-pick': {
        var city = el.getAttribute('data-city');
        S.city = city;
        try { localStorage.setItem(CITY_KEY, city); } catch (e) {}
        var sel = $('#homeCity');
        if (sel) sel.value = city;
        var lab = $('#heroCityLabel');
        if (lab) lab.textContent = city;
        toast('Showing PulseCare near ' + city + '.');
        openSearch();
        return;
      }
      case 'faq-toggle': {
        var itemEl2 = el.closest('.faq-item');
        if (!itemEl2) return;
        var wasOpen = itemEl2.classList.contains('open');
        $all('.faq-item').forEach(function (it) {
          it.classList.remove('open');
          var q = it.querySelector('.faq-q');
          if (q) q.setAttribute('aria-expanded', 'false');
        });
        if (!wasOpen) {
          itemEl2.classList.add('open');
          el.setAttribute('aria-expanded', 'true');
        }
        return;
      }
    }
  });

  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') closeTopModal();
    /* Cards with role=button activate on Enter/Space */
    if ((ev.key === 'Enter' || ev.key === ' ') && ev.target && ev.target.getAttribute && ev.target.getAttribute('role') === 'button') {
      ev.preventDefault();
      ev.target.click();
    }
  });

  document.addEventListener('input', function (ev) {
    var t = ev.target;
    if (t.id === 'testsSearch') {
      S.testQuery = t.value;
      var res = $('#testsResults');
      if (res) res.innerHTML = testsResultsHTML();
      syncBasketUI();
      return;
    }
    if (t.id === 'centreSearch') renderCentresResults();
    if (t.id === 'signup-password') {
      var s = pwStrength(t.value);
      var fill = $('#pwFill'), lab = $('#pwLabel');
      if (fill) fill.setAttribute('data-level', String(s.level));
      if (lab) lab.textContent = t.value ? ('Password strength: ' + s.label) : '';
      return;
    }
    if (t.id === 'card-number' || t.id === 'retry-card') {
      var digits = t.value.replace(/\D/g, '').slice(0, 16);
      t.value = digits.replace(/(.{4})/g, '$1 ').trim();
      t.removeAttribute('aria-invalid');
    }
    if (t.id === 'card-expiry' || t.id === 'retry-expiry') {
      var d2 = t.value.replace(/\D/g, '').slice(0, 4);
      t.value = d2.length > 2 ? d2.slice(0, 2) + '/' + d2.slice(2) : d2;
    }
  });

  document.addEventListener('change', function (ev) {
    var t = ev.target;
    if (t.id === 'centreCity' || t.id === 'centreSort') { renderCentresResults(); return; }
    if (t.id === 'searchTestSel') { updateSearchSummary(); return; }
    if (t.id === 'notifSwitch') {
      try { localStorage.setItem(NOTIF_KEY, t.checked ? '1' : '0'); } catch (e) {}
      toast(t.checked ? 'Notifications on — booking updates will reach you here.' : 'Notifications off.');
      return;
    }
    if (t.name === 'paymethod') {
      var panel = $('#onlinePanel');
      if (panel) panel.hidden = t.value !== 'online';
    }
  });

  document.addEventListener('submit', function (ev) {
    var form = ev.target;
    if (form.id === 'searchForm') {
      ev.preventDefault();
      var err = $('#searchError');
      var sel = $('#searchTestSel');
      var item = CATALOG[sel.value];
      var locEl = $('#searchLoc'), phoneEl = $('#searchPhone'), dateEl = $('#searchDate'), slotEl = $('#searchSlot');
      [sel, locEl, phoneEl, dateEl].forEach(function (f) { if (f) f.removeAttribute('aria-invalid'); });
      if (!item) { fail(err, sel, 'Select a pathology test, radiology test or package to continue.'); return; }
      if (locEl.value.trim().length < 2) { fail(err, locEl, 'Enter your city or PIN code so we can find a centre near you.'); return; }
      var phone = validPhone(phoneEl.value);
      if (!phone) { fail(err, phoneEl, 'Enter a valid 10-digit mobile number — your report link arrives by SMS.'); return; }
      if (!dateEl.value || dateEl.value < todayISO()) { fail(err, dateEl, 'Pick today or a future date for your visit.'); return; }
      showError(err, '');
      saveDraft({ date: dateEl.value, slot: slotEl.value, phone: phone, location: locEl.value.trim() });
      closeModal($('#searchModal'));
      startFlow([item.id], { date: dateEl.value, slot: slotEl.value, phone: phone, location: locEl.value.trim() });
      return;
    }
    if (form.id === 'loginForm') {
      ev.preventDefault();
      var lErr = $('#loginError');
      var lEmail = $('#login-email'), lPass = $('#login-password');
      var email = lEmail.value.trim().toLowerCase();
      if (!validEmail(email)) { fail(lErr, lEmail, 'Enter a valid email address, like name@example.com.'); return; }
      if (!lPass.value) { fail(lErr, lPass, 'Enter your password. Forgot it? Use \u201CForgot password?\u201D below.'); return; }
      var saved = getAccount();
      if (saved && saved.email === email) {
        if (hashPassword(lPass.value) !== saved.passwordHash) { fail(lErr, lPass, 'That password does not match this account. Try again or reset it.'); return; }
        startSession(saved, true);
        return;
      }
      if (saved) { fail(lErr, lEmail, 'No account with this email on this device yet. Create one on the Sign up tab.'); return; }
      /* Demo convenience (same as the website): no stored account yet — sign in with any valid email. */
      startSession({ name: email.split('@')[0], email: email, phone: '' }, true);
      return;
    }
    if (form.id === 'signupForm') {
      ev.preventDefault();
      var sErr = $('#signupError');
      var sName = $('#signup-name'), sPhone = $('#signup-phone'), sEmail = $('#signup-email'), sPass = $('#signup-password'), sTerms = $('#signup-terms');
      var name = sName.value.trim();
      var phone2 = validPhone(sPhone.value);
      var email2 = sEmail.value.trim().toLowerCase();
      if (name.length < 3) { fail(sErr, sName, 'Enter your full name as it should appear on your reports.'); return; }
      if (!phone2) { fail(sErr, sPhone, 'Enter a valid 10-digit mobile number — reports arrive by SMS.'); return; }
      if (!validEmail(email2)) { fail(sErr, sEmail, 'Enter a valid email address, like name@example.com.'); return; }
      if (sPass.value.length < 8 || !/[A-Za-z]/.test(sPass.value) || !/\d/.test(sPass.value)) { fail(sErr, sPass, 'Use at least 8 characters with a letter and a number.'); return; }
      if (!sTerms.checked) { showError(sErr, 'Please agree to the Terms and Privacy Policy to create your account.'); sTerms.focus(); return; }
      var account = { name: name, phone: phone2, email: email2, passwordHash: hashPassword(sPass.value) };
      writeJSON(ACCOUNT_KEY, account);
      startSession(account, false);
      return;
    }
    if (form.id === 'forgotForm') {
      ev.preventDefault();
      var fErr = $('#forgotError'), fEmail = $('#forgot-email');
      var fVal = fEmail.value.trim();
      if (!validEmail(fVal)) { fail(fErr, fEmail, 'Enter a valid email address, like name@example.com.'); return; }
      showError(fErr, '');
      toast('Demo only — a reset link would be emailed to ' + fVal + '. No email was sent.');
      return;
    }
    if (form.id === 'callbackForm') {
      ev.preventDefault();
      var cbErr = $('#cbError');
      var cbName = $('#cbName'), cbPhone = $('#cbPhone'), cbInterest = $('#cbInterest');
      var cName = cbName.value.trim();
      var cPhone = validPhone(cbPhone.value);
      if (cName.length < 3) { fail(cbErr, cbName, 'Enter your full name.'); return; }
      if (!cPhone) { fail(cbErr, cbPhone, 'Enter a valid 10-digit mobile number.'); return; }
      showError(cbErr, '');
      $('#callbackFormWrap').hidden = true;
      $('#callbackSuccess').hidden = false;
      $('#callbackSuccessText').textContent = 'Thanks, ' + cName.split(' ')[0] + ' — we will call you on +91 ' + cPhone + ' shortly about: ' + cbInterest.value + '.';
      return;
    }
  });

  /* ---------- header + init ---------- */
  function tickClock() {
    var el = $('#statusTime');
    if (!el) return;
    var d = new Date();
    el.textContent = (d.getHours() % 12 || 12) + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function initHeader() {
    var sel = $('#homeCity');
    if (sel) {
      sel.innerHTML = (DATA.cities || []).map(function (c) {
        return '<option' + (c.name === S.city ? ' selected' : '') + '>' + esc(c.name) + '</option>';
      }).join('');
      sel.addEventListener('change', function () {
        S.city = sel.value;
        try { localStorage.setItem(CITY_KEY, sel.value); } catch (e) {}
        var lab = $('#heroCityLabel');
        if (lab) lab.textContent = sel.value;
        toast('Showing PulseCare near ' + sel.value + '.');
        if (S.view === 'centres') renderCentresResults();
      });
    }
    var dl = $('#cityList');
    if (dl) {
      var opts = [];
      (DATA.cities || []).forEach(function (c) { opts.push(c.name); (c.areas || []).forEach(function (a) { opts.push(a); }); });
      dl.innerHTML = opts.map(function (o) { return '<option value="' + esc(o) + '">'; }).join('');
    }
    var searchBtn = $('#headerSearchBtn');
    if (searchBtn) searchBtn.addEventListener('click', function () { openSearch(); });
    var heroBtn = $('#heroSearchBtn');
    if (heroBtn) heroBtn.addEventListener('click', function () { openSearch(); });
    var basketBtn = $('#headerBasketBtn');
    if (basketBtn) basketBtn.addEventListener('click', function () { openBasket(); });
    var bellBtn = $('#bellBtn');
    if (bellBtn) bellBtn.addEventListener('click', function () {
      var ups = upcomingBookings();
      if (!ups.length) toast('No new notifications.');
      else toast('You have ' + ups.length + ' upcoming booking' + (ups.length === 1 ? '' : 's') + ' — next on ' + fmtDate(ups[0].date) + ' (' + ups[0].ref + ').');
    });
    var headerEl = $('.app-header');
    function syncHeaderShadow() {
      if (!headerEl || !mainEl) return;
      var y = getComputedStyle(mainEl).overflowY !== 'visible' ? mainEl.scrollTop : window.scrollY;
      headerEl.classList.toggle('is-scrolled', y > 8);
    }
    if (mainEl) mainEl.addEventListener('scroll', syncHeaderShadow, { passive: true });
    window.addEventListener('scroll', syncHeaderShadow, { passive: true });
    syncHeaderShadow();
  }

  function initSearchSheet() {
    var slotSel = $('#searchSlot');
    if (slotSel) slotSel.innerHTML = SLOTS.map(function (s) { return '<option>' + esc(s) + '</option>'; }).join('');
    setSearchCat('pathology');
  }

  function initBentoDots() {
    var track = $('#bentoTrack'), wrap = $('#bentoDots');
    if (!track || !wrap) return;
    var n = track.children.length;
    wrap.innerHTML = '';
    for (var i = 0; i < n; i++) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'bento-dot' + (i === 0 ? ' active' : '');
      b.setAttribute('data-action', 'bento-dot');
      b.setAttribute('data-idx', String(i));
      b.setAttribute('aria-label', 'Category slide ' + (i + 1));
      wrap.appendChild(b);
    }
    bindTrackDots(track, wrap);
  }

  function initCancelModal() {
    var keep = $('#cancelKeepBtn'), yes = $('#cancelConfirmBtn');
    if (keep) keep.addEventListener('click', function () { closeModal($('#cancelModal')); S.pendingCancel = null; });
    if (yes) yes.addEventListener('click', function () {
      var ref = S.pendingCancel;
      if (ref) {
        updateBookingByRef(ref, function (b) {
          b.status = 'cancelled'; b.cancelledAt = new Date().toISOString(); b.paidAmount = 0;
        });
        toast('Booking cancelled. It will not be processed at the centre.');
        updateBell();
        closeModal($('#cancelModal'));
        S.pendingCancel = null;
        if (S.view === 'booking-detail') renderBookingDetail(ref);
      }
    });
    var blogBtn = $('#blogRelatedBtn');
    if (blogBtn) blogBtn.addEventListener('click', function () {
      closeModal($('#blogModal'));
      var fam = FAMILIES[S.blogFamily];
      if (fam) push('family', { kind: fam.kindKey, id: fam.id });
      else goTab('tests');
    });
  }

  tickClock();
  setInterval(tickClock, 30000);
  initHeader();
  initSearchSheet();
  initBentoDots();
  initCancelModal();
  renderHomeDynamic();
  renderTests();
  renderPackages();
  syncBasketUI();
  showView('home', {});

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(function () { /* offline cache is optional */ });
  }
})();
