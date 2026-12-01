// Mitgliederbereich – läuft komplett im Browser gegen das DSC-Supabase-Projekt.
// Inhalte (Lektionstexte, Video-URLs) liegen NICHT in diesem Repo, sondern in der
// Datenbank und sind per Row Level Security nur für aktive Mitglieder lesbar.
(function () {
  var app = document.getElementById('membersApp');
  if (!app) return;
  var root = document.documentElement.getAttribute('data-root') || '../';
  var PRICE = Number(app.dataset.price || 249);
  var MIN_MONTHS = Number(app.dataset.minMonths || 3);
  var cfg = window.DSC_MEMBERS || {};
  var demo = !cfg.supabaseUrl || cfg.supabaseUrl.indexOf('YOUR_') === 0;
  var params = new URLSearchParams(location.search);
  var sb = null;
  var state = { session: null, member: false, modules: [], lessons: [], progress: {}, outline: [] };

  var I = {
    lock: '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/></svg>',
    play: '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M10 8.5l5.5 3.5-5.5 3.5z"/></svg>',
    check: '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.8"/></svg>',
  };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function euro(n) { return n.toLocaleString('de-AT') + ' €'; }
  function fmtDate(iso) { return iso ? new Date(iso).toLocaleDateString('de-AT', { day: 'numeric', month: 'long', year: 'numeric' }) : '–'; }
  function view(html) { app.innerHTML = '<div class="wrap">' + html + '</div>'; window.scrollTo(0, 0); }
  function note(el, text, isError) { el.textContent = text; el.className = 'note show' + (isError ? ' error' : ''); }

  function fnUrl(name) { return cfg.supabaseUrl.replace(/\/$/, '') + '/functions/v1/' + name; }
  function callFn(name, body) {
    return fetch(fnUrl(name), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + state.session.access_token, apikey: cfg.supabaseAnonKey },
      body: JSON.stringify(body || {}),
    }).then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.error || 'Fehler'); return d; }); });
  }

  // ---------------------------------------------------------------- Views
  function loginView(message) {
    view((demo ? demoBanner() : '') + '<div class="auth-card">' +
      '<span class="eyebrow">Mitgliederbereich</span><h1>Anmelden</h1>' +
      '<p>Gib deine E-Mail-Adresse ein. Wir schicken dir einen sicheren Login-Link – ganz ohne Passwort. Neu hier? Mit dem Link legst du gleichzeitig dein Konto an.</p>' +
      '<form id="loginForm" class="consent"><label class="sr-only" for="loginEmail">E-Mail</label>' +
      '<input type="email" id="loginEmail" autocomplete="email" placeholder="deine@email.at" required>' +
      '<button class="btn btn-primary btn-block" type="submit">Login-Link senden</button>' +
      '<div id="loginNote" class="note" role="status"></div></form>' +
      '<p style="font-size:.85rem;color:var(--muted)">Noch kein Mitglied? <a class="text-link" style="margin:0" href="' + root + 'mitgliedschaft/">Mitgliedschaft ansehen</a></p></div>');
    var form = document.getElementById('loginForm');
    var n = document.getElementById('loginNote');
    if (message) note(n, message, false);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = document.getElementById('loginEmail').value.trim();
      if (!email) return;
      if (demo) { note(n, 'Demo-Modus: Der Login ist erst nach Verbindung mit Supabase aktiv.', true); return; }
      var btn = form.querySelector('button'); btn.disabled = true;
      var redirect = location.origin + location.pathname + (params.get('start') === 'checkout' ? '?start=checkout' : '');
      sb.auth.signInWithOtp({ email: email, options: { emailRedirectTo: redirect } }).then(function (res) {
        if (res.error) throw res.error;
        note(n, 'Fast geschafft: Wir haben dir einen Login-Link an ' + email + ' geschickt. Öffne ihn auf diesem Gerät.', false);
      }).catch(function (err) { console.error(err); note(n, 'Der Link konnte nicht gesendet werden. Bitte versuche es erneut.', true); })
        .finally(function () { btn.disabled = false; });
    });
  }

  function demoBanner() {
    return '<div class="demo-banner"><strong>Vorschau:</strong> Der Mitgliederbereich ist noch nicht mit dem Backend verbunden. Login und Bezahlung werden aktiv, sobald Supabase und Stripe eingerichtet sind.</div>';
  }

  function outlineList(locked) {
    var mods = state.member ? state.modules : state.outline;
    return '<div class="dash-modules">' + mods.map(function (m, mi) {
      var lessons = state.member ? state.lessons.filter(function (l) { return l.module_id === m.id; }) : m.lessons;
      return '<div class="dash-module"><span class="module-no" style="align-self:flex-start">Modul ' + (mi + 1) + '</span>' +
        '<h2>' + esc(m.title) + '</h2><p>' + esc(m.description || '') + '</p><ul class="lesson-links">' +
        lessons.map(function (l) {
          var done = state.progress[l.id];
          return '<li><button ' + (locked ? 'disabled' : 'data-lesson="' + l.id + '"') + ' class="' + (done ? 'done' : '') + '">' +
            (locked ? I.lock : done ? I.check : I.play) + '<span>' + esc(l.title) + '</span>' + (l.duration ? '<em>' + l.duration + ' Min.</em>' : '') + '</button></li>';
        }).join('') + '</ul></div>';
    }).join('') + '</div>';
  }

  function paywallView() {
    var total = PRICE * MIN_MONTHS;
    view((demo ? demoBanner() : '') +
      '<div class="dash-head"><div><span class="eyebrow">Dein Zugang</span><h1>Schalte den Mitgliederbereich frei</h1></div>' +
      (state.session ? '<div class="dash-actions"><button class="btn btn-ghost btn-sm" id="logoutBtn">Abmelden</button></div>' : '') + '</div>' +
      '<div class="paywall"><div>' + outlineList(true) + '</div>' +
      '<div class="price-card"><span class="lock-badge">' + I.lock + ' Mitgliedschaft</span>' +
      '<div class="price"><strong>' + euro(PRICE) + '</strong><span>/ Monat</span></div>' +
      '<p class="price-sub">Mindestlaufzeit ' + MIN_MONTHS + ' Monate (' + euro(total) + ' gesamt), danach monatlich kündbar. Preis inkl. USt.</p>' +
      '<form id="checkoutForm" class="consent">' +
      '<label class="checkbox"><input type="checkbox" id="cTerms" required><span>Ich akzeptiere die <a href="' + root + 'agb/" target="_blank">AGB</a> inkl. Mindestlaufzeit von ' + MIN_MONTHS + ' Monaten und habe die <a href="' + root + 'datenschutz/" target="_blank">Datenschutzerklärung</a> gelesen.</span></label>' +
      '<label class="checkbox"><input type="checkbox" id="cWaiver" required><span>Ich verlange ausdrücklich, dass ihr sofort mit der Bereitstellung der Inhalte beginnt, und weiß, dass ich dadurch mein Rücktrittsrecht verliere.</span></label>' +
      '<button class="btn btn-primary btn-block btn-lg" type="submit">Weiter zur sicheren Zahlung</button>' +
      '<div id="checkoutNote" class="note" role="status"></div></form>' +
      '<p class="price-fine">Zahlung über Stripe. Vertraulich – niemand erfährt von deiner Mitgliedschaft.</p></div></div>');
    var lo = document.getElementById('logoutBtn'); if (lo) lo.addEventListener('click', logout);
    var form = document.getElementById('checkoutForm');
    var n = document.getElementById('checkoutNote');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!document.getElementById('cTerms').checked || !document.getElementById('cWaiver').checked) {
        note(n, 'Bitte bestätige beide Punkte, um fortzufahren.', true); return;
      }
      if (demo) { note(n, 'Demo-Modus: Die Bezahlung wird aktiv, sobald Stripe verbunden ist.', true); return; }
      var btn = form.querySelector('button'); btn.disabled = true;
      callFn('create-checkout-session', { accepted_terms: true, waived_withdrawal: true, return_url: location.origin + location.pathname })
        .then(function (d) { location.href = d.url; })
        .catch(function (err) { console.error(err); note(n, 'Die Zahlung konnte nicht gestartet werden. Bitte versuche es erneut.', true); btn.disabled = false; });
    });
  }

  function dashboardView() {
    var total = state.lessons.length;
    var done = state.lessons.filter(function (l) { return state.progress[l.id]; }).length;
    var pct = total ? Math.round(done / total * 100) : 0;
    view('<div class="dash-head"><div><span class="eyebrow">Mitgliederbereich</span><h1>Willkommen zurück</h1></div>' +
      '<div class="dash-actions"><a class="btn btn-ghost btn-sm" href="#/konto">Mein Konto</a><button class="btn btn-ghost btn-sm" id="logoutBtn">Abmelden</button></div></div>' +
      '<div class="progress-card"><strong>' + done + ' von ' + total + ' Lektionen</strong><div class="progress-bar"><span style="width:' + pct + '%"></span></div><span>' + pct + ' %</span></div>' +
      outlineList(false));
    document.getElementById('logoutBtn').addEventListener('click', logout);
    app.querySelectorAll('[data-lesson]').forEach(function (b) { b.addEventListener('click', function () { location.hash = '#/lektion/' + b.dataset.lesson; }); });
  }

  function videoEmbed(url) {
    if (!url) return '<div class="video"><p>' + I.play + '<br>Das Video zu dieser Lektion folgt in Kürze.</p></div>';
    if (/\.(mp4|webm)(\?|$)/i.test(url)) return '<div class="video"><video controls preload="metadata" controlsList="nodownload" src="' + esc(url) + '"></video></div>';
    return '<div class="video"><iframe src="' + esc(url) + '" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="Video zur Lektion"></iframe></div>';
  }

  function lessonView(id) {
    var meta = state.lessons.filter(function (l) { return String(l.id) === String(id); })[0];
    if (!meta) { location.hash = '#/'; return; }
    view('<div class="lesson-view"><div class="members-loading"><div class="spinner"></div></div></div>');
    sb.from('lessons').select('id, title, summary, content_html, video_url').eq('id', id).single().then(function (res) {
      if (res.error) throw res.error;
      var l = res.data;
      var idx = state.lessons.indexOf(meta);
      var prev = state.lessons[idx - 1], next = state.lessons[idx + 1];
      var mod = state.modules.filter(function (m) { return m.id === meta.module_id; })[0];
      view('<div class="lesson-view">' +
        '<nav class="breadcrumb"><a href="#/">Übersicht</a><span>/</span><span>' + esc(mod ? mod.title : '') + '</span></nav>' +
        '<h1>' + esc(l.title) + '</h1>' + (l.summary ? '<p class="lede" style="margin-top:12px">' + esc(l.summary) + '</p>' : '') +
        videoEmbed(l.video_url) +
        '<div class="prose">' + (l.content_html || '') + '</div>' +
        '<div class="lesson-nav">' + (prev ? '<a class="btn btn-ghost" href="#/lektion/' + prev.id + '">← Zurück</a>' : '<span></span>') +
        '<button class="btn ' + (state.progress[l.id] ? 'btn-ghost' : 'btn-primary') + '" id="doneBtn">' + (state.progress[l.id] ? 'Als erledigt markiert ✓' : 'Lektion abschließen') + '</button>' +
        (next ? '<a class="btn btn-ghost" href="#/lektion/' + next.id + '">Weiter →</a>' : '<a class="btn btn-ghost" href="#/">Zur Übersicht</a>') + '</div></div>');
      document.getElementById('doneBtn').addEventListener('click', function () {
        if (state.progress[l.id]) return;
        sb.from('lesson_progress').upsert({ user_id: state.session.user.id, lesson_id: l.id }).then(function (r) {
          if (r.error) { console.error(r.error); return; }
          state.progress[l.id] = true;
          location.hash = next ? '#/lektion/' + next.id : '#/';
        });
      });
    }).catch(function (err) { console.error(err); view('<p class="note show error">Die Lektion konnte nicht geladen werden.</p>'); });
  }

  function accountView() {
    view('<div class="lesson-view"><div class="members-loading"><div class="spinner"></div></div></div>');
    sb.from('memberships').select('status, current_period_end, commitment_end, cancel_at').maybeSingle().then(function (res) {
      var m = res.data || {};
      var cancelled = !!m.cancel_at;
      view('<div class="lesson-view"><nav class="breadcrumb"><a href="#/">Übersicht</a></nav><h1>Mein Konto</h1>' +
        '<div class="form-card" style="margin-top:24px">' +
        '<p><strong>E-Mail:</strong> ' + esc(state.session.user.email) + '</p>' +
        '<p><strong>Mitgliedschaft:</strong> ' + (m.status === 'active' || m.status === 'trialing' ? 'aktiv' : esc(m.status || 'keine')) + '</p>' +
        '<p><strong>Mindestlaufzeit bis:</strong> ' + fmtDate(m.commitment_end) + '</p>' +
        '<p><strong>Nächste Abrechnung:</strong> ' + (cancelled ? '–' : fmtDate(m.current_period_end)) + '</p>' +
        (cancelled ? '<p class="note show">Gekündigt. Dein Zugang endet am ' + fmtDate(m.cancel_at) + '.</p>' : '') +
        '<div class="dash-actions"><button class="btn btn-ghost" id="portalBtn">Zahlungsdaten &amp; Rechnungen</button>' +
        (cancelled ? '' : '<button class="btn btn-ghost" id="cancelBtn">Mitgliedschaft kündigen</button>') + '</div>' +
        '<div id="accNote" class="note" role="status"></div></div></div>');
      var n = document.getElementById('accNote');
      document.getElementById('portalBtn').addEventListener('click', function () {
        callFn('billing-portal', { return_url: location.origin + location.pathname + '#/konto' })
          .then(function (d) { location.href = d.url; })
          .catch(function () { note(n, 'Das Kundenportal konnte nicht geöffnet werden.', true); });
      });
      var cb = document.getElementById('cancelBtn');
      if (cb) cb.addEventListener('click', function () {
        if (!confirm('Mitgliedschaft wirklich kündigen? Die Kündigung wird frühestens zum Ende der Mindestlaufzeit wirksam, bis dahin bleibt dein Zugang bestehen.')) return;
        cb.disabled = true;
        callFn('cancel-membership', {}).then(function (d) {
          note(n, 'Deine Kündigung ist eingegangen. Dein Zugang endet am ' + fmtDate(d.cancel_at) + '.', false);
          cb.remove();
        }).catch(function () { note(n, 'Die Kündigung konnte nicht verarbeitet werden. Schreib uns bitte an info@dsccommunity.at.', true); cb.disabled = false; });
      });
    });
  }

  // ---------------------------------------------------------------- Daten
  function logout() { sb.auth.signOut().then(function () { location.hash = ''; loginView(); }); }

  function loadMemberData() {
    return Promise.all([
      sb.from('modules').select('id, slug, title, description, position').order('position'),
      sb.from('lessons').select('id, module_id, slug, title, summary, duration, position').order('position'),
      sb.from('lesson_progress').select('lesson_id'),
    ]).then(function (r) {
      state.modules = r[0].data || [];
      var order = {}; state.modules.forEach(function (m, i) { order[m.id] = i; });
      state.lessons = (r[1].data || []).sort(function (a, b) { return (order[a.module_id] - order[b.module_id]) || (a.position - b.position); });
      state.progress = {}; (r[2].data || []).forEach(function (p) { state.progress[p.lesson_id] = true; });
    });
  }

  function checkMember(retries) {
    return sb.rpc('is_active_member').then(function (res) {
      if (res.data === true) return true;
      if (retries > 0) return new Promise(function (ok) { setTimeout(ok, 2000); }).then(function () { return checkMember(retries - 1); });
      return false;
    });
  }

  function route() {
    if (!state.session) return loginView();
    if (!state.member) return paywallView();
    var h = location.hash;
    var m = h.match(/^#\/lektion\/(.+)$/);
    if (m) return lessonView(decodeURIComponent(m[1]));
    if (h === '#/konto') return accountView();
    return dashboardView();
  }

  function start() {
    fetch(root + 'assets/course-outline.json').then(function (r) { return r.json(); }).catch(function () { return []; }).then(function (outline) {
      state.outline = outline || [];
      if (demo) {
        if (params.get('start') === 'checkout' || params.get('preview') === 'paywall') return paywallView();
        return loginView();
      }
      sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: true, detectSessionInUrl: true } });
      sb.auth.getSession().then(function (res) {
        state.session = res.data.session;
        if (!state.session) return loginView();
        var afterCheckout = params.get('checkout') === 'success';
        if (afterCheckout) view('<div class="members-loading"><div class="spinner"></div><p>Zahlung erfolgreich – dein Zugang wird freigeschaltet …</p></div>');
        return checkMember(afterCheckout ? 8 : 0).then(function (isMember) {
          state.member = isMember;
          return isMember ? loadMemberData() : null;
        }).then(route);
      });
      sb.auth.onAuthStateChange(function (event, session) {
        if (event === 'SIGNED_OUT') { state.session = null; state.member = false; }
        if (event === 'SIGNED_IN' && !state.session) { state.session = session; location.reload(); }
      });
      window.addEventListener('hashchange', route);
    });
  }

  if (demo || window.supabase) start();
  else window.addEventListener('load', start);
})();
