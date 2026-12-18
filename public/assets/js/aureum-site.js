/* Aureum — comportamento do site: cabeçalho, menus, painel de WhatsApp, prévia de serviços e destinos. */
(function () {
  'use strict';

  var doc = document;
  var body = doc.body;
  var header = doc.querySelector('[data-site-header]');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var WHATSAPP_NUMBER = '5511921723666';

  /* ---------- header state ---------- */
  function updateHeader() {
    if (!header) return;
    var threshold = header.classList.contains('site-header--home') ? Math.max(120, window.innerHeight * 0.6) : 24;
    header.classList.toggle('is-solid', window.scrollY > threshold || body.classList.contains('has-overlay'));
  }
  updateHeader();
  window.addEventListener('scroll', updateHeader, { passive: true });
  window.addEventListener('resize', updateHeader);

  /* ---------- disclosure panels (Destinos, Serviços, idioma) ---------- */
  var toggles = Array.prototype.slice.call(doc.querySelectorAll('.site-nav__link[aria-controls], .lang__toggle'));
  function panelFor(toggle) { return doc.getElementById(toggle.getAttribute('aria-controls')); }
  function closePanels(except) {
    toggles.forEach(function (toggle) {
      if (toggle === except) return;
      var panel = panelFor(toggle);
      toggle.setAttribute('aria-expanded', 'false');
      if (panel) panel.hidden = true;
    });
  }
  toggles.forEach(function (toggle) {
    toggle.addEventListener('click', function (event) {
      event.stopPropagation();
      var panel = panelFor(toggle);
      if (!panel) return;
      var open = toggle.getAttribute('aria-expanded') !== 'true';
      closePanels(toggle);
      toggle.setAttribute('aria-expanded', String(open));
      panel.hidden = !open;
      if (open) {
        header && header.classList.add('is-solid');
        var first = panel.querySelector('a');
        if (first && event.detail === 0) first.focus();
      } else updateHeader();
    });
  });
  doc.querySelectorAll('[data-close-panel]').forEach(function (button) {
    button.addEventListener('click', function () {
      var panel = button.closest('.nav-panel');
      var toggle = panel && doc.querySelector('[aria-controls="' + panel.id + '"]');
      closePanels();
      updateHeader();
      if (toggle) toggle.focus();
    });
  });
  doc.addEventListener('click', function (event) {
    if (!event.target.closest('.nav-panel, .lang__panel')) { closePanels(); updateHeader(); }
  });

  /* ---------- mobile menu ---------- */
  var menu = doc.querySelector('[data-mobile-menu]');
  var menuToggle = doc.querySelector('.menu-toggle');
  function setMenu(open) {
    if (!menu || !menuToggle) return;
    menu.hidden = !open;
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? menuToggle.dataset.labelClose : menuToggle.dataset.labelOpen);
    body.classList.toggle('has-overlay', open);
    updateHeader();
    if (open) {
      var focusable = menu.querySelector('.mobile-menu__card a, .mobile-menu__card button');
      if (focusable) focusable.focus();
    } else menuToggle.focus();
  }
  if (menuToggle) menuToggle.addEventListener('click', function () { setMenu(menu.hidden); });
  if (menu) {
    menu.querySelectorAll('[data-close-menu]').forEach(function (el) { el.addEventListener('click', function () { setMenu(false); }); });
    menu.querySelectorAll('a[href*="#"]').forEach(function (link) { link.addEventListener('click', function () { setMenu(false); }); });
    menu.addEventListener('keydown', function (event) {
      if (event.key !== 'Tab') return;
      var items = Array.prototype.slice.call(menu.querySelectorAll('.mobile-menu__card a, .mobile-menu__card button, .mobile-menu__card summary')).filter(function (el) { return el.offsetParent !== null; });
      if (!items.length) return;
      var first = items[0], last = items[items.length - 1];
      if (event.shiftKey && doc.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && doc.activeElement === last) { event.preventDefault(); first.focus(); }
    });
  }

  /* ---------- WhatsApp panel ---------- */
  var panel = doc.querySelector('[data-whatsapp-panel]');
  var waLink = panel && panel.querySelector('[data-whatsapp-link]');
  var lastTrigger = null;
  function setWhatsApp(open, message) {
    if (!panel) return;
    if (open) {
      var text = message || panel.dataset.defaultMessage || '';
      if (waLink) waLink.href = 'https://wa.me/' + WHATSAPP_NUMBER + '?text=' + encodeURIComponent(text);
      panel.hidden = false;
      var focusTarget = waLink || panel.querySelector('button');
      if (focusTarget) focusTarget.focus({ preventScroll: true });
    } else {
      panel.hidden = true;
      if (lastTrigger && doc.contains(lastTrigger)) lastTrigger.focus({ preventScroll: true });
    }
  }
  doc.querySelectorAll('[data-whatsapp]').forEach(function (trigger) {
    trigger.addEventListener('click', function (event) {
      event.preventDefault();
      event.stopPropagation();
      if (menu && !menu.hidden) setMenu(false);
      lastTrigger = trigger;
      var isOpen = panel && !panel.hidden;
      if (isOpen && trigger.classList.contains('whatsapp-fab')) setWhatsApp(false);
      else setWhatsApp(true, trigger.dataset.message);
    });
  });
  if (panel) {
    panel.querySelectorAll('[data-close-whatsapp]').forEach(function (button) { button.addEventListener('click', function () { setWhatsApp(false); }); });
    doc.addEventListener('click', function (event) {
      if (!panel.hidden && !event.target.closest('[data-whatsapp-panel], [data-whatsapp]')) setWhatsApp(false);
    });
  }

  doc.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return;
    if (menu && !menu.hidden) { setMenu(false); return; }
    if (panel && !panel.hidden) { setWhatsApp(false); return; }
    var open = toggles.filter(function (toggle) { return toggle.getAttribute('aria-expanded') === 'true'; })[0];
    closePanels();
    updateHeader();
    if (open) open.focus();
  });

  /* ---------- services preview ---------- */
  var serviceItems = Array.prototype.slice.call(doc.querySelectorAll('[data-service-preview]'));
  function preview(item) {
    var slug = item.dataset.servicePreview;
    serviceItems.forEach(function (el) { el.classList.toggle('is-active', el === item); });
    doc.querySelectorAll('[data-service-photo]').forEach(function (photo) { photo.classList.toggle('is-active', photo.dataset.servicePhoto === slug); });
  }
  serviceItems.forEach(function (item) {
    item.addEventListener('mouseenter', function () { preview(item); });
    item.addEventListener('focus', function () { preview(item); });
  });

  /* ---------- destinations (mobile: show three, then all) ---------- */
  doc.querySelectorAll('[data-dest-toggle]').forEach(function (button) {
    var grid = button.previousElementSibling;
    button.addEventListener('click', function () {
      var expanded = grid.classList.toggle('is-expanded');
      button.setAttribute('aria-expanded', String(expanded));
      button.querySelector('span').textContent = expanded ? button.dataset.labelLess : button.dataset.labelMore;
      if (!expanded) grid.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
    });
  });

  /* ---------- mobile disclosures (roles, first-contact details, method steps) ---------- */
  doc.querySelectorAll('[data-disclosure-toggle]').forEach(function (button) {
    var item = button.closest('[data-disclosure]');
    button.addEventListener('click', function () {
      var open = item.classList.toggle('is-open');
      button.setAttribute('aria-expanded', String(open));
    });
  });
  doc.querySelectorAll('[data-steps-toggle]').forEach(function (button) {
    var list = doc.getElementById(button.getAttribute('aria-controls'));
    if (!list) return;
    button.addEventListener('click', function () {
      var expanded = list.classList.toggle('is-expanded');
      button.setAttribute('aria-expanded', String(expanded));
      button.querySelector('span').textContent = expanded ? button.dataset.labelLess : button.dataset.labelMore;
    });
  });

  /* ---------- objective hand-off to the lead forms ---------- */
  function setObjective(form, objective) {
    if (!form || !objective) return;
    var field = form.querySelector('input[type="hidden"][name="objetivo"]');
    if (field) field.value = objective;
  }
  doc.querySelectorAll('[data-objective]').forEach(function (link) {
    link.addEventListener('click', function () {
      var href = link.getAttribute('href') || '';
      if (href.charAt(0) === '#') {
        var section = doc.querySelector(href);
        setObjective(section && section.querySelector('form.lead'), link.dataset.objective);
      } else {
        try { sessionStorage.setItem('aureum-objective', link.dataset.objective); } catch (error) { /* storage unavailable */ }
      }
    });
  });
  try {
    var stored = sessionStorage.getItem('aureum-objective');
    if (stored && doc.getElementById('lead-main')) {
      setObjective(doc.getElementById('lead-main'), stored);
      sessionStorage.removeItem('aureum-objective');
    }
  } catch (error) { /* storage unavailable */ }

  /* ---------- hero video ---------- */
  var video = doc.querySelector('[data-hero-video]');
  if (video) {
    var syncVideo = function () {
      if (reduceMotion.matches || doc.hidden) video.pause();
      else { var play = video.play(); if (play && play.catch) play.catch(function () {}); }
    };
    syncVideo();
    doc.addEventListener('visibilitychange', syncVideo);
    if (reduceMotion.addEventListener) reduceMotion.addEventListener('change', syncVideo);
  }
})();
