(function () {
  var root = document.documentElement.getAttribute('data-root') || './';

  // Header-Schatten & mobiles Menü
  var header = document.getElementById('siteHeader');
  var onScroll = function () { if (header) header.classList.toggle('scrolled', window.scrollY > 8); };
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  var toggle = document.getElementById('navToggle');
  var links = document.getElementById('navLinks');
  if (toggle && links) {
    toggle.addEventListener('click', function () {
      var open = links.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  // Inhaltsverzeichnis: aktiven Abschnitt markieren
  var tocLinks = Array.prototype.slice.call(document.querySelectorAll('.toc a'));
  if (tocLinks.length && 'IntersectionObserver' in window) {
    var map = {};
    tocLinks.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting && map[e.target.id]) {
          tocLinks.forEach(function (a) { a.classList.remove('active'); });
          map[e.target.id].classList.add('active');
        }
      });
    }, { rootMargin: '-90px 0px -70% 0px' });
    Object.keys(map).forEach(function (id) { var el = document.getElementById(id); if (el) io.observe(el); });
  }

  // Fragensuche (lädt den Index beim ersten Fokus)
  var index = null;
  function norm(s) { return (s || '').toLowerCase().replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss'); }
  function load() {
    if (index) return Promise.resolve(index);
    return fetch(root + 'assets/search-index.json').then(function (r) { return r.json(); }).then(function (d) {
      index = d.map(function (x) { x.n = norm(x.t + ' ' + x.k + ' ' + x.h); x.nd = norm(x.d); return x; });
      return index;
    });
  }
  function escapeHtml(s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  document.querySelectorAll('[data-search]').forEach(function (box) {
    var input = box.querySelector('[data-search-input]');
    var out = box.querySelector('[data-search-results]');
    var active = -1;
    function render(q) {
      var terms = norm(q).split(/\s+/).filter(function (t) { return t.length > 1; });
      if (!terms.length) { out.hidden = true; return; }
      var hits = index.map(function (x) {
        var score = 0;
        terms.forEach(function (t) { if (x.n.indexOf(t) > -1) score += 3; else if (x.nd.indexOf(t) > -1) score += 1; else score -= 4; });
        return { x: x, s: score };
      }).filter(function (h) { return h.s > 0; }).sort(function (a, b) { return b.s - a.s; }).slice(0, 8);
      active = -1;
      out.innerHTML = hits.length
        ? hits.map(function (h) { return '<a href="' + root + h.x.u + '"><strong>' + escapeHtml(h.x.t) + '</strong><span>' + escapeHtml(h.x.h + ' · ' + h.x.d) + '</span></a>'; }).join('')
        : '<div class="empty">Keine passende Antwort gefunden. Versuch es mit einem anderen Begriff – oder frag uns im <a href="' + root + 'erstgespraech/">Erstgespräch</a>.</div>';
      out.hidden = false;
    }
    input.addEventListener('focus', function () { load(); });
    input.addEventListener('input', function () { load().then(function () { render(input.value); }); });
    input.addEventListener('keydown', function (e) {
      var items = out.querySelectorAll('a');
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!items.length) return;
        active = (active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        items.forEach(function (a, i) { a.classList.toggle('active', i === active); });
      } else if (e.key === 'Enter' && items.length) {
        e.preventDefault(); window.location.href = (items[active > -1 ? active : 0]).href;
      } else if (e.key === 'Escape') { out.hidden = true; }
    });
    document.addEventListener('click', function (e) { if (!box.contains(e.target)) out.hidden = true; });
  });
})();
