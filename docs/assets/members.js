// Mitgliederbereich – läuft komplett im Browser gegen das DSC-Supabase-Projekt.
// Inhalte (Lektionstexte, Video-URLs) liegen NICHT in diesem Repo, sondern in der Datenbank.
// Freischaltung (wöchentlich + der Reihe nach) und das Fragenlimit erzwingt die Datenbank
// (RLS/Funktionen, siehe DSC-Members-Backend/supabase/migrations) – diese Oberfläche zeigt sie nur an.
(function () {
  var app = document.getElementById('membersApp');
  if (!app) return;
  var root = document.documentElement.getAttribute('data-root') || '../';
  var PRICE = Number(app.dataset.price || 249);
  var MIN_MONTHS = Number(app.dataset.minMonths || 3);
  var QUESTION_LIMIT = 6;
  var cfg = window.DSC_MEMBERS || {};
  var demo = !cfg.supabaseUrl || cfg.supabaseUrl.indexOf('YOUR_') === 0;
  var params = new URLSearchParams(location.search);
  var sb = null;
  var state = { session: null, member: false, specialist: false, course: [], outline: [], remaining: QUESTION_LIMIT, resetAt: null };

  var I = {
    lock: '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/></svg>',
    play: '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M10 8.5l5.5 3.5-5.5 3.5z"/></svg>',
    check: '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.8"/></svg>',
    chat: '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/></svg>',
  };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function nl2br(s) { return esc(s).replace(/\n/g, '<br>'); }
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

  // --------------------------------------------------------------- Kursdaten
  function modulesFromCourse() {
    var mods = [], byId = {};
    state.course.forEach(function (row) {
      var m = byId[row.module_id];
      if (!m) {
        m = byId[row.module_id] = { id: row.module_id, title: row.module_title, description: row.module_description, unlockAt: row.module_unlock_at, lessons: [] };
        mods.push(m);
      }
      m.lessons.push({ id: row.lesson_id, title: row.lesson_title, summary: row.lesson_summary, duration: row.duration, hasVideo: row.has_video, completed: row.completed, unlocked: row.unlocked });
    });
    return mods;
  }
  function lessonRow(id) { return state.course.filter(function (r) { return String(r.lesson_id) === String(id); })[0]; }

  // --------------------------------------------------------------- Views
  function loginView(message) {
    view((demo ? demoBanner() : '') + '<div class="auth-card">' +
      '<span class="eyebrow">Mitgliederbereich</span><h1>Anmelden</h1>' +
      '<p>Gib deine E-Mail-Adresse ein. Du bekommst einen Login-Link. Ein Passwort brauchst du nicht.</p>' +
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
      if (demo) { note(n, 'Vorschau: Der Login ist erst nach Verbindung mit Supabase aktiv.', true); return; }
      var btn = form.querySelector('button'); btn.disabled = true;
      var redirect = location.origin + location.pathname + (params.get('start') === 'checkout' ? '?start=checkout' : '');
      sb.auth.signInWithOtp({ email: email, options: { emailRedirectTo: redirect } }).then(function (res) {
        if (res.error) throw res.error;
        note(n, 'Wir haben dir einen Login-Link an ' + email + ' geschickt. Öffne ihn auf diesem Gerät.', false);
      }).catch(function (err) { console.error(err); note(n, 'Das hat nicht geklappt. Bitte versuch es noch einmal.', true); })
        .finally(function () { btn.disabled = false; });
    });
  }

  function demoBanner() {
    return '<div class="demo-banner"><strong>Vorschau:</strong> Der Mitgliederbereich ist noch nicht mit dem Backend verbunden. Login und Bezahlung werden aktiv, sobald Supabase und Stripe eingerichtet sind.</div>';
  }

  function outlinePreview() {
    return '<div class="dash-modules">' + state.outline.map(function (m, mi) {
      return '<div class="dash-module"><div class="module-meta"><span class="module-no">Modul ' + (mi + 1) + '</span><span class="week-badge">Woche ' + (mi + 1) + '</span></div>' +
        '<h2>' + esc(m.title) + '</h2><p>' + esc(m.description || '') + '</p><ul class="lesson-links">' +
        m.lessons.map(function (l) { return '<li><button disabled>' + I.lock + '<span>' + esc(l.title) + '</span>' + (l.duration ? '<em>' + l.duration + ' Min.</em>' : '') + '</button></li>'; }).join('') +
        '</ul></div>';
    }).join('') + '</div>';
  }

  function paywallView() {
    var total = PRICE * MIN_MONTHS;
    view((demo ? demoBanner() : '') +
      '<div class="dash-head"><div><span class="eyebrow">Dein Zugang</span><h1>Schalte den Mitgliederbereich frei</h1></div>' +
      (state.session ? '<div class="dash-actions">' + (state.specialist ? '<a class="btn btn-ghost btn-sm" href="#/postfach">Postfach</a>' : '') + '<button class="btn btn-ghost btn-sm" id="logoutBtn">Abmelden</button></div>' : '') + '</div>' +
      '<div class="paywall"><div>' + outlinePreview() + '</div>' +
      '<div class="price-card"><span class="lock-badge">' + I.lock + ' Mitgliedschaft</span>' +
      '<div class="price"><strong>' + euro(PRICE) + '</strong><span>/ Monat</span></div>' +
      '<p class="price-sub">Mindestens ' + MIN_MONTHS + ' Monate (' + euro(total) + ' gesamt). Danach monatlich kündbar. Inkl. USt.</p>' +
      '<ul class="check-list"><li>' + I.check + 'Jede Woche ein neues Modul</li><li>' + I.check + 'Videos und Anleitungen, Schritt für Schritt</li><li>' + I.check + QUESTION_LIMIT + ' Fragen pro Monat an unsere Spezialist:innen</li></ul>' +
      '<form id="checkoutForm" class="consent">' +
      '<label class="checkbox"><input type="checkbox" id="cTerms" required><span>Ich akzeptiere die <a href="' + root + 'agb/" target="_blank">AGB</a> inkl. Mindestlaufzeit von ' + MIN_MONTHS + ' Monaten und habe die <a href="' + root + 'datenschutz/" target="_blank">Datenschutzerklärung</a> gelesen.</span></label>' +
      '<label class="checkbox"><input type="checkbox" id="cWaiver" required><span>Ich möchte sofort starten und weiß, dass ich dadurch mein Rücktrittsrecht verliere.</span></label>' +
      '<button class="btn btn-primary btn-block btn-lg" type="submit">Weiter zur sicheren Zahlung</button>' +
      '<div id="checkoutNote" class="note" role="status"></div></form>' +
      '<p class="price-fine">Zahlung über Stripe. Vertraulich – niemand erfährt davon.</p></div></div>');
    bindLogout();
    var form = document.getElementById('checkoutForm');
    var n = document.getElementById('checkoutNote');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!document.getElementById('cTerms').checked || !document.getElementById('cWaiver').checked) {
        note(n, 'Bitte bestätige beide Punkte.', true); return;
      }
      if (demo) { note(n, 'Vorschau: Die Bezahlung wird aktiv, sobald Stripe verbunden ist.', true); return; }
      var btn = form.querySelector('button'); btn.disabled = true;
      callFn('create-checkout-session', { accepted_terms: true, waived_withdrawal: true })
        .then(function (d) { location.href = d.url; })
        .catch(function (err) { console.error(err); note(n, 'Die Zahlung konnte nicht starten. Bitte versuch es noch einmal.', true); btn.disabled = false; });
    });
  }

  function navButtons() {
    return '<div class="dash-actions">' +
      '<a class="btn btn-ghost btn-sm" href="#/fragen">' + I.chat + ' Fragen (' + state.remaining + ' frei)</a>' +
      (state.specialist ? '<a class="btn btn-ghost btn-sm" href="#/postfach">Postfach</a>' : '') +
      '<a class="btn btn-ghost btn-sm" href="#/konto">Mein Konto</a>' +
      '<button class="btn btn-ghost btn-sm" id="logoutBtn">Abmelden</button></div>';
  }
  function bindLogout() { var lo = document.getElementById('logoutBtn'); if (lo) lo.addEventListener('click', logout); }

  function dashboardView() {
    var mods = modulesFromCourse();
    var total = state.course.length;
    var done = state.course.filter(function (r) { return r.completed; }).length;
    var pct = total ? Math.round(done / total * 100) : 0;
    var next = state.course.filter(function (r) { return r.unlocked && !r.completed; })[0];
    var now = Date.now();
    view('<div class="dash-head"><div><span class="eyebrow">Mitgliederbereich</span><h1>Willkommen zurück</h1></div>' + navButtons() + '</div>' +
      '<div class="progress-card"><strong>' + done + ' von ' + total + ' Lektionen</strong><div class="progress-bar"><span style="width:' + pct + '%"></span></div><span>' + pct + ' %</span></div>' +
      (next ? '<a class="next-card" href="#/lektion/' + next.lesson_id + '">' + I.play + '<span><small>Weiter mit</small><strong>' + esc(next.lesson_title) + '</strong></span></a>' : '') +
      '<p class="unlock-hint">Jede Woche wird ein neues Modul freigeschaltet. Lektionen öffnen sich der Reihe nach: Die nächste geht auf, wenn du die vorherige angesehen hast.</p>' +
      '<div class="dash-modules">' + mods.map(function (m, mi) {
        var open = new Date(m.unlockAt).getTime() <= now;
        return '<div class="dash-module' + (open ? '' : ' is-locked') + '"><div class="module-meta"><span class="module-no">Modul ' + (mi + 1) + '</span>' +
          (open ? '' : '<span class="week-badge">' + I.lock + ' ab ' + fmtDate(m.unlockAt) + '</span>') + '</div>' +
          '<h2>' + esc(m.title) + '</h2><p>' + esc(m.description || '') + '</p><ul class="lesson-links">' +
          m.lessons.map(function (l) {
            var icon = l.completed ? I.check : l.unlocked ? I.play : I.lock;
            var hint = !open ? '' : !l.unlocked ? ' title="Schau zuerst die Lektionen davor an"' : '';
            return '<li><button ' + (l.unlocked ? 'data-lesson="' + l.id + '"' : 'disabled') + hint + ' class="' + (l.completed ? 'done' : '') + '">' +
              icon + '<span>' + esc(l.title) + '</span>' + (l.duration ? '<em>' + l.duration + ' Min.</em>' : '') + '</button></li>';
          }).join('') + '</ul></div>';
      }).join('') + '</div>');
    bindLogout();
    app.querySelectorAll('[data-lesson]').forEach(function (b) { b.addEventListener('click', function () { location.hash = '#/lektion/' + b.dataset.lesson; }); });
  }

  // Video: Abschluss erst, wenn das Video (fast) zu Ende gesehen wurde.
  // Unterstützt direkt eingebundene MP4/WebM-Dateien und Vimeo. Andere Quellen: Abschluss sofort möglich.
  function videoHtml(url) {
    if (!url) return '';
    if (/\.(mp4|webm)(\?|$)/i.test(url)) return '<div class="video"><video id="lessonVideo" controls preload="metadata" controlsList="nodownload" src="' + esc(url) + '"></video></div>';
    return '<div class="video"><iframe id="lessonFrame" src="' + esc(url) + '" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="Video zur Lektion"></iframe></div>';
  }
  function watchVideo(url, onWatched) {
    if (!url) { onWatched(); return; }
    var video = document.getElementById('lessonVideo');
    if (video) {
      var fired = false;
      var check = function () { if (!fired && video.duration && video.currentTime / video.duration >= 0.9) { fired = true; onWatched(); } };
      video.addEventListener('timeupdate', check);
      video.addEventListener('ended', function () { if (!fired) { fired = true; onWatched(); } });
      return;
    }
    if (/vimeo\.com/i.test(url)) {
      var start = function () {
        var player = new window.Vimeo.Player(document.getElementById('lessonFrame'));
        var fired = false;
        var done = function () { if (!fired) { fired = true; onWatched(); } };
        player.on('timeupdate', function (d) { if (d.percent >= 0.9) done(); });
        player.on('ended', done);
      };
      if (window.Vimeo) start();
      else { var s = document.createElement('script'); s.src = 'https://player.vimeo.com/api/player.js'; s.onload = start; s.onerror = onWatched; document.head.appendChild(s); }
      return;
    }
    onWatched();
  }

  function lessonView(id) {
    var meta = lessonRow(id);
    if (!meta || !meta.unlocked) { location.hash = '#/'; return; }
    view('<div class="lesson-view"><div class="members-loading"><div class="spinner"></div></div></div>');
    sb.from('lessons').select('id, title, summary, content_html, video_url').eq('id', id).single().then(function (res) {
      if (res.error) throw res.error;
      var l = res.data;
      var idx = state.course.indexOf(meta);
      var prev = state.course[idx - 1], next = state.course[idx + 1];
      var completed = meta.completed;
      view('<div class="lesson-view">' +
        '<nav class="breadcrumb"><a href="#/">Übersicht</a><span>/</span><span>' + esc(meta.module_title) + '</span></nav>' +
        '<h1>' + esc(l.title) + '</h1>' + (l.summary ? '<p class="lede" style="margin-top:12px">' + esc(l.summary) + '</p>' : '') +
        (l.video_url ? videoHtml(l.video_url) : '<div class="video"><p>' + I.play + '<br>Das Video zu dieser Lektion folgt in Kürze.</p></div>') +
        '<div class="prose">' + (l.content_html || '') + '</div>' +
        '<div class="ask-box">' + I.chat + '<div><strong>Unklar, wie du in deinem Fall weitermachst?</strong><p>Frag unsere Spezialist:innen. Diesen Monat noch ' + state.remaining + ' von ' + QUESTION_LIMIT + ' Fragen frei.</p></div>' +
        (state.remaining > 0 ? '<a class="btn btn-ghost btn-sm" href="#/fragen?lektion=' + l.id + '">Frage stellen</a>' : '') + '</div>' +
        '<div class="lesson-nav">' + (prev ? '<a class="btn btn-ghost" href="#/lektion/' + prev.lesson_id + '">← Zurück</a>' : '<span></span>') +
        '<button class="btn ' + (completed ? 'btn-ghost' : 'btn-primary') + '" id="doneBtn"' + (completed ? '' : ' disabled') + '>' +
        (completed ? 'Angesehen ✓' : l.video_url ? 'Erst Video ansehen …' : 'Lektion abschließen') + '</button>' +
        '<a class="btn btn-ghost" href="#/">Zur Übersicht</a></div></div>');
      var btn = document.getElementById('doneBtn');
      if (!completed) {
        watchVideo(l.video_url, function () { btn.disabled = false; btn.textContent = next ? 'Abschließen & weiter' : 'Lektion abschließen'; });
        btn.addEventListener('click', function () {
          btn.disabled = true;
          sb.from('lesson_progress').upsert({ user_id: state.session.user.id, lesson_id: l.id }, { ignoreDuplicates: true }).then(function (r) {
            if (r.error) { console.error(r.error); btn.disabled = false; return; }
            return loadCourse().then(function () {
              var n2 = next && lessonRow(next.lesson_id);
              location.hash = n2 && n2.unlocked ? '#/lektion/' + n2.lesson_id : '#/';
            });
          });
        });
      }
    }).catch(function (err) { console.error(err); view('<p class="note show error">Die Lektion konnte nicht geladen werden.</p>'); });
  }

  function questionsView(preselectLesson) {
    view('<div class="lesson-view"><div class="members-loading"><div class="spinner"></div></div></div>');
    Promise.all([
      sb.from('questions').select('id, question, answer, created_at, answered_at, lesson_id').eq('user_id', state.session.user.id).order('created_at', { ascending: false }),
      sb.rpc('questions_remaining'),
      sb.rpc('questions_reset_at'),
    ]).then(function (r) {
      var list = r[0].data || [];
      state.remaining = typeof r[1].data === 'number' ? r[1].data : state.remaining;
      state.resetAt = r[2].data || state.resetAt;
      var opened = state.course.filter(function (c) { return c.unlocked || c.completed; });
      view('<div class="lesson-view"><nav class="breadcrumb"><a href="#/">Übersicht</a></nav>' +
        '<h1>Fragen an unsere Spezialist:innen</h1>' +
        '<p class="lede" style="margin-top:12px">Du weißt nicht, wie du in deinem Fall weitermachen sollst? Frag uns. Du hast jeden Monat ' + QUESTION_LIMIT + ' Fragen. <strong>Diesen Monat noch frei: ' + state.remaining + '.</strong>' + (state.resetAt ? ' Neue Fragen ab ' + fmtDate(state.resetAt) + '.' : '') + '</p>' +
        (state.remaining > 0 ? '<form id="qForm" class="form-card" style="margin-top:24px">' +
          '<div class="field"><label for="qLesson">Zu welcher Lektion? <span class="opt">(optional)</span></label><select id="qLesson"><option value="">Allgemeine Frage</option>' +
          opened.map(function (c) { return '<option value="' + c.lesson_id + '"' + (String(preselectLesson) === String(c.lesson_id) ? ' selected' : '') + '>' + esc(c.lesson_title) + '</option>'; }).join('') + '</select></div>' +
          '<div class="field"><label for="qText">Deine Frage</label><textarea id="qText" rows="5" minlength="10" maxlength="3000" placeholder="Beschreib kurz deine Situation und was du wissen möchtest." required></textarea></div>' +
          '<p class="price-fine" style="text-align:left">Du bekommst eine Orientierung, wie du weiter vorgehen kannst. Das ist keine Rechtsberatung. Für deinen konkreten Fall vor Gericht brauchst du eine Anwältin oder einen Anwalt.</p>' +
          '<button class="btn btn-primary" type="submit">Frage senden</button><div id="qNote" class="note" role="status"></div></form>'
          : '<p class="note show" style="margin-top:24px">Du hast diesen Monat alle ' + QUESTION_LIMIT + ' Fragen gestellt.' + (state.resetAt ? ' Ab ' + fmtDate(state.resetAt) + ' hast du wieder ' + QUESTION_LIMIT + ' Fragen.' : '') + '</p>') +
        '<h2 style="margin:40px 0 16px;font-size:1.5rem">Deine Fragen</h2>' +
        (list.length ? '<div class="q-list">' + list.map(function (q) {
          return '<div class="q-item"><p class="q-meta">' + fmtDate(q.created_at) + (q.answered_at ? ' · beantwortet' : ' · wartet auf Antwort') + '</p>' +
            '<p class="q-question">' + nl2br(q.question) + '</p>' +
            (q.answer ? '<div class="q-answer"><strong>Orientierung von unseren Spezialist:innen</strong><p>' + nl2br(q.answer) + '</p></div>' : '') + '</div>';
        }).join('') + '</div>' : '<p style="color:var(--muted)">Noch keine Fragen gestellt.</p>') + '</div>');
      var form = document.getElementById('qForm');
      if (!form) return;
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var text = document.getElementById('qText').value.trim();
        var n = document.getElementById('qNote');
        if (text.length < 10) { note(n, 'Bitte schreib etwas ausführlicher.', true); return; }
        var b = form.querySelector('button'); b.disabled = true;
        sb.from('questions').insert({ question: text, lesson_id: document.getElementById('qLesson').value || null }).then(function (res) {
          if (res.error) { note(n, /Fragen/.test(res.error.message) ? res.error.message : 'Die Frage konnte nicht gesendet werden.', true); b.disabled = false; return; }
          questionsView();
        });
      });
    });
  }

  function inboxView() {
    view('<div class="lesson-view"><div class="members-loading"><div class="spinner"></div></div></div>');
    sb.rpc('specialist_inbox').then(function (res) {
      var list = res.data || [];
      var open = list.filter(function (q) { return !q.answered_at; }).length;
      view('<div class="lesson-view"><nav class="breadcrumb"><a href="#/">Übersicht</a></nav><h1>Postfach</h1>' +
        '<p class="lede" style="margin-top:12px">' + (open === 1 ? '1 offene Frage.' : open + ' offene Fragen.') + '</p><p class="unlock-hint" style="margin-top:8px">Bitte als Orientierung formulieren: wie das Mitglied weiter vorgehen kann. Keine Rechtsberatung im Einzelfall – bei Bedarf auf Anwält:innen verweisen.</p><div class="q-list" style="margin-top:16px">' +
        list.map(function (q) {
          return '<div class="q-item' + (q.answered_at ? '' : ' q-open') + '"><p class="q-meta">' + fmtDate(q.created_at) + ' · ' + esc(q.member_email) + ' · ' + q.questions_used + ' von ' + QUESTION_LIMIT + ' Fragen diesen Monat' + (q.lesson_title ? ' · ' + esc(q.lesson_title) : '') + '</p>' +
            '<p class="q-question">' + nl2br(q.question) + '</p>' +
            (q.answered_at ? '<div class="q-answer"><strong>Orientierung vom ' + fmtDate(q.answered_at) + '</strong><p>' + nl2br(q.answer) + '</p></div>'
              : '<form class="consent" data-answer="' + q.id + '"><textarea rows="5" required placeholder="Orientierung schreiben: Wie kann das Mitglied weiter vorgehen?"></textarea><button class="btn btn-primary btn-sm" type="submit">Antwort senden</button></form>') + '</div>';
        }).join('') + (list.length ? '' : '<p style="color:var(--muted)">Keine Fragen.</p>') + '</div></div>');
      app.querySelectorAll('[data-answer]').forEach(function (f) {
        f.addEventListener('submit', function (e) {
          e.preventDefault();
          var text = f.querySelector('textarea').value.trim();
          if (!text) return;
          f.querySelector('button').disabled = true;
          sb.rpc('answer_question', { p_question_id: f.dataset.answer, p_answer: text }).then(function (r) {
            if (r.error) { alert('Antwort konnte nicht gespeichert werden.'); f.querySelector('button').disabled = false; return; }
            inboxView();
          });
        });
      });
    });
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
        callFn('billing-portal', {}).then(function (d) { location.href = d.url; })
          .catch(function () { note(n, 'Das Kundenportal konnte nicht geöffnet werden.', true); });
      });
      var cb = document.getElementById('cancelBtn');
      if (cb) cb.addEventListener('click', function () {
        if (!confirm('Mitgliedschaft wirklich kündigen? Die Kündigung gilt frühestens nach ' + MIN_MONTHS + ' Monaten. Bis dahin bleibt dein Zugang bestehen.')) return;
        cb.disabled = true;
        callFn('cancel-membership', {}).then(function (d) {
          note(n, 'Deine Kündigung ist eingegangen. Dein Zugang endet am ' + fmtDate(d.cancel_at) + '.', false);
          cb.remove();
        }).catch(function () { note(n, 'Die Kündigung hat nicht geklappt. Schreib uns bitte an info@dsccommunity.at.', true); cb.disabled = false; });
      });
    });
  }

  // --------------------------------------------------------------- Daten & Routing
  function logout() { sb.auth.signOut().then(function () { location.hash = ''; loginView(); }); }

  function loadCourse() {
    return Promise.all([sb.rpc('my_course'), sb.rpc('questions_remaining'), sb.rpc('questions_reset_at')]).then(function (r) {
      if (r[0].error) throw r[0].error;
      state.course = r[0].data || [];
      if (typeof r[1].data === 'number') state.remaining = r[1].data;
      state.resetAt = r[2].data || null;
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
    var h = location.hash;
    if (h === '#/postfach' && state.specialist) return inboxView();
    if (!state.member) return state.specialist ? inboxView() : paywallView();
    var m = h.match(/^#\/lektion\/(.+)$/);
    if (m) return lessonView(decodeURIComponent(m[1]));
    var q = h.match(/^#\/fragen(?:\?lektion=(.+))?$/);
    if (q) return questionsView(q[1] ? decodeURIComponent(q[1]) : null);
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
        return Promise.all([checkMember(afterCheckout ? 8 : 0), sb.rpc('is_specialist')]).then(function (r) {
          state.member = r[0];
          state.specialist = r[1].data === true;
          return state.member ? loadCourse() : null;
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
