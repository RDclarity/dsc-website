#!/usr/bin/env node
// Statischer Seitengenerator für DSC – Die Scheidungscommunity.
// Liest src/content/<hub>/<slug>.md und schreibt die fertige Website nach docs/
// (GitHub Pages: Branch main, Ordner /docs). Keine externen Abhängigkeiten.
//
//   node build.mjs                      -> baut nach docs/
//   SITE_URL=https://dsccommunity.at node build.mjs   (nach Domainumzug)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderMarkdown, parseFrontmatter, esc, slugify } from './src/lib/markdown.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(ROOT, 'src');
const OUT = path.join(ROOT, 'docs');
const BACKEND_CONTENT = process.env.DSC_BACKEND_CONTENT
  || path.join(ROOT, '..', 'DSC-Members-Backend', 'content');

const SITE = {
  name: 'DSC – Die Scheidungscommunity',
  short: 'DSC',
  url: (process.env.SITE_URL || 'https://rdclarity.github.io/dsc-website').replace(/\/$/, ''),
  email: 'info@dsccommunity.at',
  price: 249,
  minMonths: 3,
  operator: 'HRD Ventures GmbH (in Gründung)',
  updated: process.env.BUILD_DATE || new Date().toISOString().slice(0, 10),
};
const MIN_TOTAL = SITE.price * SITE.minMonths;
const euro = (n) => `${n.toLocaleString('de-AT')} €`;

// ---------------------------------------------------------------------------
// Themenbereiche
// ---------------------------------------------------------------------------
const HUBS = [
  { slug: 'vorbereitung', title: 'Vorbereitung & Fehler vermeiden', nav: 'Vorbereitung',
    icon: 'compass', module: 'modul-vorbereitung',
    lede: 'Was du klären solltest, bevor es ernst wird – und welche Fehler dir später im Verfahren schaden können.',
    intro: 'Die Wochen vor einer Trennung entscheiden oft mehr als das Verfahren selbst. Hier findest du Antworten darauf, wie du dich vorbereitest, wie du mit deinem Ex-Partner kommunizierst und wie du auch unter Druck ruhig bleibst.' },
  { slug: 'scheidung', title: 'Scheidung in Österreich', nav: 'Scheidung',
    icon: 'scale', module: 'modul-scheidung',
    lede: 'Arten der Scheidung, Ablauf, Dauer, Kosten und was im Scheidungsvergleich stehen muss.',
    intro: 'Einvernehmlich oder strittig, mit oder ohne Anwalt: Hier erfährst du, wie eine Scheidung in Österreich abläuft, welche Voraussetzungen gelten und worauf es beim Scheidungsvergleich ankommt.' },
  { slug: 'kinder', title: 'Kinder durch die Trennung begleiten', nav: 'Kinder',
    icon: 'heart', module: 'modul-kinder',
    lede: 'Wie du deinen Kindern die Trennung erklärst, was sie in jedem Alter brauchen und wie zwei Zuhause gelingen.',
    intro: 'Kinder spüren jede Spannung zwischen ihren Eltern. Hier findest du Antworten darauf, wie du sie gut durch die Trennung begleitest – vom ersten Gespräch bis zum Alltag in zwei Zuhause.' },
  { slug: 'obsorge', title: 'Obsorge', nav: 'Obsorge',
    icon: 'shield', module: 'modul-obsorge',
    lede: 'Gemeinsame oder alleinige Obsorge, hauptsächlicher Aufenthalt, Doppelresidenz und das Obsorgeverfahren.',
    intro: 'Die Obsorge (in Deutschland: Sorgerecht) regelt, wer für das Kind entscheidet, es pflegt und vertritt. Hier erfährst du, wie das österreichische Recht die Obsorge nach einer Trennung regelt und wie ein Obsorgeverfahren abläuft.' },
  { slug: 'kontaktrecht', title: 'Kontaktrecht', nav: 'Kontaktrecht',
    icon: 'calendar', module: 'modul-kontaktrecht',
    lede: 'Wie oft der andere Elternteil das Kind sieht, wie Ferien geregelt werden und was bei Verweigerung hilft.',
    intro: 'Das Kontaktrecht (früher: Besuchsrecht) ist ein Recht des Kindes auf beide Eltern. Hier findest du Antworten zu Regelungen nach Alter, Ferien und Feiertagen, Besuchsbegleitung und was tun, wenn Kontakte nicht klappen.' },
  { slug: 'unterhalt', title: 'Unterhalt', nav: 'Unterhalt',
    icon: 'coins', module: 'modul-unterhalt',
    lede: 'Kindesunterhalt berechnen, Sonderbedarf, Unterhaltsvorschuss und Ehegattenunterhalt.',
    intro: 'Unterhalt ist eines der häufigsten Streitthemen nach einer Trennung. Hier erfährst du, wie Kindesunterhalt in Österreich berechnet wird, was zum Einkommen zählt und wann Ehegattenunterhalt zusteht.' },
  { slug: 'vermoegen', title: 'Vermögen, Wohnung & Finanzen', nav: 'Vermögen',
    icon: 'home', module: 'modul-vermoegen',
    lede: 'Vermögensaufteilung, Ehewohnung, Haus und Kredit, Schulden, Pension und Ehevertrag.',
    intro: 'Bei einer Scheidung werden das eheliche Gebrauchsvermögen und die ehelichen Ersparnisse aufgeteilt. Hier findest du Antworten dazu, was aufgeteilt wird, was nicht – und was mit Wohnung, Haus und Kredit passiert.' },
  { slug: 'verfahren', title: 'Gericht, Verfahren & Beteiligte', nav: 'Verfahren',
    icon: 'building', module: 'modul-verfahren',
    lede: 'Familiengerichtshilfe, Gutachten, Kinderbeistand, Jugendamt, Mediation und der erste Gerichtstermin.',
    intro: 'Im Familienverfahren triffst du auf viele Beteiligte. Hier erfährst du, wer welche Rolle hat, was bei Terminen mit Familiengerichtshilfe und Gutachter:innen passiert und wie ein Verfahren abläuft.' },
];
const HUB = Object.fromEntries(HUBS.map((h) => [h.slug, h]));

const ICONS = {
  compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  scale: '<path d="M12 4v16M6 20h12M5 8h14M7 8l-3 6a3 3 0 006 0zM17 8l-3 6a3 3 0 006 0z"/>',
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z"/>',
  shield: '<path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6z"/><path d="M9 12l2 2 4-4"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  coins: '<ellipse cx="9" cy="7" rx="5" ry="2.5"/><path d="M4 7v4c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5V7"/><path d="M10 15.5c.9 1.2 2.8 2 5 2 2.8 0 5-1.1 5-2.5v-4c0-1.4-2.2-2.5-5-2.5"/>',
  home: '<path d="M4 11l8-7 8 7v9a1 1 0 01-1 1h-5v-6h-4v6H5a1 1 0 01-1-1z"/>',
  building: '<path d="M4 20h16M6 20V9M18 20V9M10 20V9M14 20V9M3 9l9-5 9 5z"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
  play: '<circle cx="12" cy="12" r="9"/><path d="M10 8.5l5.5 3.5-5.5 3.5z"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
};
const icon = (name, cls = 'i') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;

const LOGO = `<svg class="logo-mark" viewBox="0 0 40 40" aria-hidden="true"><circle cx="15" cy="17" r="10" fill="#2E6A64" opacity=".92"/><circle cx="25" cy="17" r="10" fill="#D9825B" opacity=".85"/><circle cx="20" cy="30" r="5.5" fill="#1D2B36"/></svg>`;

// ---------------------------------------------------------------------------
// Inhalte laden
// ---------------------------------------------------------------------------
const warnings = [];
const warn = (m) => warnings.push(m);

function loadArticles() {
  const out = [];
  for (const hub of HUBS) {
    const dir = path.join(SRC, 'content', hub.slug);
    if (!fs.existsSync(dir)) { warn(`Hub ohne Inhalte: ${hub.slug}`); continue; }
    for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort()) {
      const raw = fs.readFileSync(path.join(dir, file), 'utf8');
      const { data, body } = parseFrontmatter(raw);
      const slug = data.slug || file.replace(/\.md$/, '');
      for (const k of ['title', 'description', 'short_answer']) if (!data[k]) warn(`${hub.slug}/${file}: fehlt "${k}"`);
      if (data.slug && data.slug !== file.replace(/\.md$/, '')) warn(`${hub.slug}/${file}: slug weicht vom Dateinamen ab`);
      out.push({
        ...data, slug, hub: hub.slug, body,
        url: `wissen/${hub.slug}/${slug}/`,
        teaser: (data.member_teaser || '').split('|').map((s) => s.trim()).filter(Boolean),
        related: (data.related || '').split(',').map((s) => s.trim()).filter(Boolean),
        keywords: (data.keywords || '').split(',').map((s) => s.trim()).filter(Boolean),
      });
    }
  }
  return out;
}

// Kursübersicht aus dem (privaten) Backend: nur Titel/Zusammenfassungen, keine Inhalte.
function loadOutline() {
  const modules = [];
  if (!fs.existsSync(BACKEND_CONTENT)) return modules;
  for (const dir of fs.readdirSync(BACKEND_CONTENT).sort()) {
    const full = path.join(BACKEND_CONTENT, dir);
    if (!fs.statSync(full).isDirectory()) continue;
    const lessons = [];
    let meta = null;
    for (const f of fs.readdirSync(full).filter((x) => x.endsWith('.md')).sort()) {
      const { data } = parseFrontmatter(fs.readFileSync(path.join(full, f), 'utf8'));
      meta = meta || data;
      lessons.push({ title: data.title, summary: data.summary, duration: Number(data.duration) || null, position: Number(data.position) || lessons.length + 1 });
    }
    if (!meta) continue;
    lessons.sort((a, b) => a.position - b.position);
    modules.push({
      slug: dir, title: meta.module_title, description: meta.module_description,
      position: Number(meta.module_position) || 99, lessons,
    });
  }
  return modules.sort((a, b) => a.position - b.position);
}

// Reihenfolge innerhalb eines Themas wie in INVENTORY.md (wichtigste Fragen zuerst)
const ORDER = Object.fromEntries([...fs.readFileSync(path.join(SRC, 'content', 'INVENTORY.md'), 'utf8')
  .matchAll(/^- `([a-z0-9-]+)`/gm)].map((m, i) => [m[1], i]));
const articles = loadArticles().sort((a, b) => (ORDER[a.slug] ?? 999) - (ORDER[b.slug] ?? 999));
const bySlug = Object.fromEntries(articles.map((a) => [a.slug, a]));
const outline = loadOutline();
const moduleBySlug = Object.fromEntries(outline.map((m) => [m.slug, m]));

// ---------------------------------------------------------------------------
// Hilfen
// ---------------------------------------------------------------------------
const depthOf = (p) => p.split('/').filter(Boolean).length;
const relRoot = (p) => '../'.repeat(depthOf(p)) || './';
const abs = (p) => `${SITE.url}/${p}`;
const formatDate = (iso) => new Date(iso + 'T12:00:00Z').toLocaleDateString('de-AT', { day: 'numeric', month: 'long', year: 'numeric' });
const readingTime = (text) => Math.max(3, Math.round(text.split(/\s+/).length / 200));

function write(rel, html) {
  const file = path.join(OUT, rel.endsWith('/') || rel === '' ? path.join(rel, 'index.html') : rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
}

function jsonLd(obj) {
  return `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;
}

const ORG = {
  '@type': 'Organization', '@id': `${SITE.url}/#org`, name: SITE.name, url: `${SITE.url}/`,
  email: SITE.email, logo: `${SITE.url}/assets/logo.svg`,
};

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------
function layout({ path: p, title, description, body, ld = [], noindex = false, scripts = '', bodyClass = '' }) {
  const r = relRoot(p);
  const fullTitle = title.includes('DSC') ? title : `${title} | DSC`;
  return `<!DOCTYPE html>
<html lang="de-AT" data-root="${r}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${abs(p)}">
${noindex ? '<meta name="robots" content="noindex, nofollow">' : '<meta name="robots" content="index, follow, max-snippet:-1">'}
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(SITE.name)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${abs(p)}">
<meta property="og:locale" content="de_AT">
<meta name="twitter:card" content="summary">
<meta name="theme-color" content="#FFFFFF">
<link rel="icon" type="image/svg+xml" href="${r}assets/logo.svg">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${r}assets/site.css">
${ld.map(jsonLd).join('\n')}
</head>
<body class="${bodyClass}">
<a class="skip" href="#main">Zum Inhalt springen</a>
${header(r)}
<main id="main">
${body}
</main>
${footer(r)}
<script src="${r}assets/site.js" defer></script>
${scripts}
</body>
</html>
`;
}

function header(r) {
  return `<header class="site-header" id="siteHeader">
  <div class="wrap nav">
    <a href="${r}" class="brand" aria-label="DSC – Die Scheidungscommunity, Startseite">${LOGO}<span><strong>DSC</strong><small>Die Scheidungscommunity</small></span></a>
    <nav class="nav-links" id="navLinks" aria-label="Hauptnavigation">
      <a href="${r}wissen/">Wissen</a>
      <a href="${r}wissen/obsorge/">Obsorge</a>
      <a href="${r}wissen/scheidung/">Scheidung</a>
      <a href="${r}mitgliedschaft/">Mitgliedschaft</a>
      <a href="${r}erstgespraech/">Erstgespräch</a>
      <a href="${r}mitglieder/" class="nav-login">Login</a>
    </nav>
    <div class="nav-right">
      <a href="${r}mitglieder/" class="nav-login-desktop">Login</a>
      <a href="${r}mitgliedschaft/" class="btn btn-primary btn-sm">Mitglied werden</a>
      <button class="nav-toggle" id="navToggle" aria-label="Menü öffnen" aria-expanded="false" aria-controls="navLinks">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
      </button>
    </div>
  </div>
</header>`;
}

function footer(r) {
  return `<footer class="site-footer">
  <div class="wrap footer-grid">
    <div class="footer-brand">
      <a href="${r}" class="brand">${LOGO}<span><strong>DSC</strong><small>Die Scheidungscommunity</small></span></a>
      <p>Wissen, Begleitung und Mitgliederbereich für Eltern vor und während Trennung, Scheidung und Obsorgeverfahren in Österreich.</p>
      <p class="footer-mail">${icon('mail')}<a href="mailto:${SITE.email}">${SITE.email}</a></p>
    </div>
    <div>
      <h3>Themen</h3>
      <ul>${HUBS.map((h) => `<li><a href="${r}wissen/${h.slug}/">${esc(h.title)}</a></li>`).join('')}</ul>
    </div>
    <div>
      <h3>DSC</h3>
      <ul>
        <li><a href="${r}mitgliedschaft/">Mitgliedschaft</a></li>
        <li><a href="${r}mitglieder/">Mitglieder-Login</a></li>
        <li><a href="${r}erstgespraech/">Kostenloses Erstgespräch</a></li>
        <li><a href="${r}wissen/">Alle Fragen &amp; Antworten</a></li>
      </ul>
      <h3>Rechtliches</h3>
      <ul>
        <li><a href="${r}impressum/">Impressum</a></li>
        <li><a href="${r}datenschutz/">Datenschutz</a></li>
        <li><a href="${r}agb/">AGB &amp; Widerruf</a></li>
      </ul>
    </div>
  </div>
  <div class="wrap footer-bottom">
    <p>© ${new Date().getFullYear()} ${esc(SITE.name)} · ein Angebot der ${esc(SITE.operator)}</p>
    <p class="footer-legal">Die Inhalte dieser Website dienen der allgemeinen Information und ersetzen keine Rechtsberatung durch eine Rechtsanwältin oder einen Rechtsanwalt und keine Psychotherapie.</p>
  </div>
</footer>`;
}

function ctaBand(r, { title = 'Du musst da nicht allein durch.', text = 'Im Mitgliederbereich bekommst du Videos, Schritt-für-Schritt-Anleitungen, Checklisten und Formulierungshilfen zu allen Themen rund um Scheidung, Obsorge, Kontaktrecht, Unterhalt und Vermögen.' } = {}) {
  return `<section class="cta-band">
  <div class="wrap cta-inner">
    <div>
      <h2>${title}</h2>
      <p>${text}</p>
    </div>
    <div class="cta-actions">
      <a href="${r}mitgliedschaft/" class="btn btn-light">Mitgliedschaft ansehen ${icon('arrow')}</a>
      <a href="${r}erstgespraech/" class="btn btn-ghost-light">Kostenloses Erstgespräch</a>
    </div>
  </div>
</section>`;
}

function searchBox(placeholder = 'Frage eingeben, z. B. „Wer bekommt die Obsorge?“') {
  return `<div class="search" data-search>
  <label class="sr-only" for="q">Wissen durchsuchen</label>
  ${icon('search', 'i search-i')}
  <input id="q" type="search" autocomplete="off" placeholder="${esc(placeholder)}" data-search-input>
  <div class="search-results" data-search-results hidden></div>
</div>`;
}

function hubCard(r, h) {
  const count = articles.filter((a) => a.hub === h.slug).length;
  return `<a class="hub-card" href="${r}wissen/${h.slug}/">
  <span class="hub-icon">${icon(h.icon)}</span>
  <h3>${esc(h.title)}</h3>
  <p>${esc(h.lede)}</p>
  <span class="hub-meta">${count} Fragen ${icon('arrow')}</span>
</a>`;
}

function articleCard(r, a) {
  return `<a class="article-card" href="${r}${a.url}">
  <span class="tag">${esc(HUB[a.hub].nav)}</span>
  <h3>${esc(a.title)}</h3>
  <p>${esc(a.short_answer || a.description || '')}</p>
</a>`;
}

// ---------------------------------------------------------------------------
// Seiten
// ---------------------------------------------------------------------------
function buildArticle(a) {
  const p = a.url;
  const r = relRoot(p);
  const hub = HUB[a.hub];
  const resolve = (slug) => (bySlug[slug] ? `${r}${bySlug[slug].url}` : null);
  const md = renderMarkdown(a.body, { resolve, warn: (m) => warn(`${a.slug}: ${m}`) });
  const mod = moduleBySlug[a.member_module || hub.module];
  const modTitle = mod ? mod.title : 'Mitgliederbereich';

  const teaser = `<aside class="member-box" aria-label="Im Mitgliederbereich">
  <div class="member-box-head">
    <span class="lock-badge">${icon('lock')} Mitgliederbereich</span>
    <h2 class="member-box-title">Im Mitgliederbereich: ${esc(modTitle)}</h2>
    <p>Hier liest du, worauf es ankommt. Wie du konkret vorgehst, zeigen wir dir im Mitgliederbereich – mit Videos und Schritt-für-Schritt-Lektionen.</p>
  </div>
  <ul class="locked-list">${(a.teaser.length ? a.teaser : ['Schritt-für-Schritt-Anleitung', 'Checklisten', 'Formulierungshilfen']).map((t) => `<li>${icon('lock')}<span>${esc(t)}</span></li>`).join('')}</ul>
  <div class="member-box-foot">
    <a class="btn btn-primary" href="${r}mitgliedschaft/">Zugang freischalten ${icon('arrow')}</a>
    <span>${euro(SITE.price)} / Monat · mind. ${SITE.minMonths} Monate</span>
  </div>
</aside>`;

  // Mitglieder-Box vor die FAQ setzen
  let html = md.html;
  const faqIdx = html.indexOf('<h2 id="haeufige-fragen"');
  html = faqIdx > -1 ? html.slice(0, faqIdx) + teaser + `<div class="faq">` + html.slice(faqIdx) + `</div>` : html + teaser;

  const related = a.related.map((s) => bySlug[s]).filter(Boolean);
  for (const s of a.related) if (!bySlug[s]) warn(`${a.slug}: related "${s}" existiert nicht`);
  const fill = articles.filter((x) => x.hub === a.hub && x.slug !== a.slug && !a.related.includes(x.slug));
  const relatedList = [...related, ...fill].slice(0, 4);

  const minutes = readingTime(a.body);
  const toc = md.headings.filter((h) => h.level === 2);

  const ld = [
    { '@context': 'https://schema.org', '@type': 'Article', headline: a.title, description: a.description,
      inLanguage: 'de-AT', datePublished: a.published || SITE.updated, dateModified: a.updated || SITE.updated,
      author: { '@id': `${SITE.url}/#org` }, publisher: ORG, mainEntityOfPage: abs(p),
      about: hub.title, keywords: a.keywords.join(', ') },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Start', item: `${SITE.url}/` },
      { '@type': 'ListItem', position: 2, name: 'Wissen', item: abs('wissen/') },
      { '@type': 'ListItem', position: 3, name: hub.title, item: abs(`wissen/${hub.slug}/`) },
      { '@type': 'ListItem', position: 4, name: a.title, item: abs(p) },
    ] },
  ];
  if (md.faq.length) ld.push({ '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: md.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });

  const body = `<div class="article-hero">
  <div class="wrap">
    <nav class="breadcrumb" aria-label="Brotkrumen"><a href="${r}">Start</a><span>/</span><a href="${r}wissen/">Wissen</a><span>/</span><a href="${r}wissen/${hub.slug}/">${esc(hub.title)}</a></nav>
    <h1>${esc(a.title)}</h1>
    <p class="article-meta"><span class="tag">${esc(hub.nav)}</span> Aktualisiert am ${formatDate(a.updated || SITE.updated)} · ${minutes} Min. Lesezeit</p>
  </div>
</div>
<div class="wrap article-layout">
  <article class="article">
    <div class="short-answer">
      <span class="short-label">Kurz gesagt</span>
      <p>${esc(a.short_answer || '')}</p>
    </div>
    <div class="prose">
${html}
    </div>
    <p class="disclaimer">Allgemeine Information nach österreichischem Recht, Stand ${formatDate(a.updated || SITE.updated)}. Ersetzt keine Rechtsberatung im Einzelfall. Bei konkreten rechtlichen Fragen wende dich an eine Rechtsanwältin oder einen Rechtsanwalt für Familienrecht.</p>
  </article>
  <aside class="article-side">
    <div class="side-card">
      <h2>Inhalt</h2>
      <ol class="toc">${toc.map((h) => `<li><a href="#${h.id}">${esc(h.text)}</a></li>`).join('')}</ol>
    </div>
    <div class="side-card side-member">
      <span class="lock-badge">${icon('lock')} Für Mitglieder</span>
      <h2>${esc(modTitle)}</h2>
      <p>${mod ? `${mod.lessons.length} Lektionen mit Video, Checklisten und Formulierungshilfen.` : 'Videos, Checklisten und Formulierungshilfen.'}</p>
      <a class="btn btn-primary btn-block" href="${r}mitgliedschaft/">Mitglied werden</a>
    </div>
  </aside>
</div>
<section class="related">
  <div class="wrap">
    <h2>Das könnte dich auch beschäftigen</h2>
    <div class="card-grid">${relatedList.map((x) => articleCard(r, x)).join('')}</div>
  </div>
</section>
${ctaBand(r)}`;

  write(p, layout({ path: p, title: a.seo_title || a.title, description: a.description, body, ld }));
}

function buildHub(h) {
  const p = `wissen/${h.slug}/`;
  const r = relRoot(p);
  const list = articles.filter((a) => a.hub === h.slug);
  const mod = moduleBySlug[h.module];
  const others = HUBS.filter((x) => x.slug !== h.slug);
  const ld = [
    { '@context': 'https://schema.org', '@type': 'CollectionPage', name: h.title, description: h.lede, url: abs(p),
      hasPart: list.map((a) => ({ '@type': 'Article', headline: a.title, url: abs(a.url) })) },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Start', item: `${SITE.url}/` },
      { '@type': 'ListItem', position: 2, name: 'Wissen', item: abs('wissen/') },
      { '@type': 'ListItem', position: 3, name: h.title, item: abs(p) },
    ] },
  ];
  const body = `<section class="page-hero">
  <div class="wrap">
    <nav class="breadcrumb" aria-label="Brotkrumen"><a href="${r}">Start</a><span>/</span><a href="${r}wissen/">Wissen</a></nav>
    <div class="page-hero-row">
      <span class="hub-icon hub-icon-lg">${icon(h.icon)}</span>
      <div>
        <h1>${esc(h.title)}</h1>
        <p class="lede">${esc(h.intro)}</p>
      </div>
    </div>
  </div>
</section>
<section class="section-tight">
  <div class="wrap hub-layout">
    <div>
      <h2 class="section-label">${list.length} Fragen &amp; Antworten</h2>
      <ul class="question-list">${list.map((a) => `<li><a href="${r}${a.url}"><span class="q-title">${esc(a.title)}</span><span class="q-text">${esc(a.description || '')}</span>${icon('arrow')}</a></li>`).join('')}</ul>
    </div>
    <aside>
      <div class="side-card side-member sticky">
        <span class="lock-badge">${icon('lock')} Mitgliedermodul</span>
        <h2>${esc(mod ? mod.title : h.title)}</h2>
        <p>${esc(mod ? mod.description : 'Videos und Schritt-für-Schritt-Lektionen zu diesem Thema.')}</p>
        ${mod ? `<ol class="module-lessons">${mod.lessons.map((l) => `<li>${icon('lock')}<span>${esc(l.title)}</span></li>`).join('')}</ol>` : ''}
        <a class="btn btn-primary btn-block" href="${r}mitgliedschaft/">Zugang freischalten</a>
      </div>
    </aside>
  </div>
</section>
<section class="section-tight section-alt">
  <div class="wrap">
    <h2 class="section-label">Weitere Themen</h2>
    <div class="hub-grid hub-grid-compact">${others.map((x) => hubCard(r, x)).join('')}</div>
  </div>
</section>
${ctaBand(r)}`;
  write(p, layout({ path: p, title: `${h.title}: Fragen und Antworten`, description: `${h.lede} ${list.length} Antworten für Eltern in Österreich.`.slice(0, 158), body, ld }));
}

function buildWissen() {
  const p = 'wissen/';
  const r = relRoot(p);
  const body = `<section class="page-hero">
  <div class="wrap narrow-center">
    <span class="eyebrow">Wissen</span>
    <h1>Alle Fragen rund um Scheidung und Kinder</h1>
    <p class="lede">${articles.length} Antworten zu Scheidung, Obsorge, Kontaktrecht, Unterhalt und Vermögen – nach österreichischem Recht, verständlich erklärt.</p>
    ${searchBox()}
  </div>
</section>
<section class="section-tight">
  <div class="wrap">
    <div class="hub-grid">${HUBS.map((h) => hubCard(r, h)).join('')}</div>
  </div>
</section>
<section class="section-tight section-alt">
  <div class="wrap">
    ${HUBS.map((h) => `<div class="index-block">
      <h2><a href="${r}wissen/${h.slug}/">${esc(h.title)}</a></h2>
      <ul class="index-list">${articles.filter((a) => a.hub === h.slug).map((a) => `<li><a href="${r}${a.url}">${esc(a.title)}</a></li>`).join('')}</ul>
    </div>`).join('')}
  </div>
</section>
${ctaBand(r)}`;
  write(p, layout({ path: p, title: 'Wissen: Scheidung, Obsorge und Kinder in Österreich',
    description: `${articles.length} Antworten auf die wichtigsten Fragen zu Scheidung, Obsorge, Kontaktrecht, Unterhalt und Vermögensaufteilung in Österreich.`, body }));
}

function outlineHtml(r, { compact = false } = {}) {
  if (!outline.length) return '';
  return `<div class="module-grid${compact ? ' module-grid-compact' : ''}">${outline.map((m, i) => `<details class="module-card"${i === 0 && !compact ? ' open' : ''}>
  <summary><span class="module-no">Modul ${i + 1}</span><span class="module-title">${esc(m.title)}</span><span class="module-count">${m.lessons.length} Lektionen</span></summary>
  <p>${esc(m.description || '')}</p>
  <ol>${m.lessons.map((l) => `<li>${icon('play')}<span>${esc(l.title)}</span>${l.duration ? `<em>${l.duration} Min.</em>` : ''}</li>`).join('')}</ol>
</details>`).join('')}</div>`;
}

function priceCard(r) {
  return `<div class="price-card">
  <span class="lock-badge">${icon('lock')} Mitgliederbereich</span>
  <div class="price"><strong>${euro(SITE.price)}</strong><span>/ Monat</span></div>
  <p class="price-sub">Mindestlaufzeit ${SITE.minMonths} Monate (${euro(MIN_TOTAL)} gesamt), danach monatlich kündbar. Preis inkl. USt.</p>
  <ul class="check-list">
    <li>${icon('check')}Videos zu allen Themen: Scheidung, Obsorge, Kontaktrecht, Unterhalt, Vermögen</li>
    <li>${icon('check')}${outline.length || 8} Module mit Schritt-für-Schritt-Lektionen</li>
    <li>${icon('check')}Checklisten, Vorlagen und wörtliche Formulierungshilfen</li>
    <li>${icon('check')}Vorbereitung auf Familiengerichtshilfe, Gutachten und Gericht</li>
    <li>${icon('check')}Laufend neue Inhalte</li>
  </ul>
  <a class="btn btn-primary btn-block btn-lg" href="${r}mitglieder/?start=checkout">Jetzt Mitglied werden</a>
  <p class="price-fine">Sichere Zahlung über Stripe. Vertraulich – niemand erfährt von deiner Mitgliedschaft.</p>
</div>`;
}

function buildMembership() {
  const p = 'mitgliedschaft/';
  const r = relRoot(p);
  const faq = [
    ['Was bekomme ich im Mitgliederbereich?', `Videos und Lektionen zu allen Themen rund um Scheidung und Kinder: Vorbereitung, Scheidungsablauf, Kinder begleiten, Obsorge, Kontaktrecht, Unterhalt, Vermögensaufteilung sowie Gericht und Verfahren. Dazu Checklisten, Vorlagen und Formulierungshilfen, die du direkt verwenden kannst.`],
    ['Was kostet die Mitgliedschaft?', `${euro(SITE.price)} pro Monat inkl. USt. Die Mindestlaufzeit beträgt ${SITE.minMonths} Monate (${euro(MIN_TOTAL)} gesamt). Danach ist die Mitgliedschaft monatlich kündbar.`],
    ['Warum gibt es eine Mindestlaufzeit?', 'Trennung, Scheidung und Obsorgeverfahren dauern meist mehrere Monate. Die Inhalte sind so aufgebaut, dass sie dich durch diese ganze Phase begleiten – nicht nur durch einen Abend.'],
    ['Wie kündige ich?', `Direkt im Mitgliederbereich unter „Mein Konto“. Die Kündigung wird frühestens zum Ende der Mindestlaufzeit wirksam, danach jeweils zum Ende des laufenden Monats.`],
    ['Ist das eine Rechtsberatung?', 'Nein. Der Mitgliederbereich vermittelt Wissen, Strategien und Werkzeuge für den Umgang mit Trennung, Scheidung und Obsorge. Er ersetzt keine anwaltliche Beratung in deinem konkreten Fall.'],
    ['Erfährt jemand von meiner Mitgliedschaft?', 'Nein. Deine Mitgliedschaft und deine Daten werden vertraulich behandelt und nicht an Dritte weitergegeben – auch nicht an den anderen Elternteil.'],
  ];
  const ld = [
    { '@context': 'https://schema.org', '@type': 'Product', name: 'DSC Mitgliedschaft', description: 'Mitgliederbereich mit Videos, Lektionen, Checklisten und Formulierungshilfen zu Scheidung, Obsorge, Kontaktrecht, Unterhalt und Vermögensaufteilung in Österreich.',
      brand: { '@type': 'Brand', name: 'DSC – Die Scheidungscommunity' },
      offers: { '@type': 'Offer', price: String(SITE.price), priceCurrency: 'EUR', availability: 'https://schema.org/InStock', url: abs(p),
        priceSpecification: { '@type': 'UnitPriceSpecification', price: String(SITE.price), priceCurrency: 'EUR', unitCode: 'MON', referenceQuantity: { '@type': 'QuantitativeValue', value: 1, unitCode: 'MON' } } } },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ];
  const body = `<section class="page-hero membership-hero">
  <div class="wrap membership-hero-grid">
    <div>
      <span class="eyebrow">Mitgliedschaft</span>
      <h1>Alles, was du vor und während der Scheidung wissen musst. An einem Ort.</h1>
      <p class="lede">Unsere Wissensseiten erklären, was rechtlich gilt. Im Mitgliederbereich zeigen wir dir, wie du durchkommst: in Videos, Schritt-für-Schritt-Lektionen, Checklisten und Formulierungen, die du sofort verwenden kannst.</p>
      <ul class="hero-points">
        <li>${icon('play')}Videos zu jedem Thema – von der Trennung bis zum Obsorgeverfahren</li>
        <li>${icon('list')}Checklisten und Vorlagen für jede Phase</li>
        <li>${icon('chat')}Formulierungshilfen für Ex-Partner, Familiengerichtshilfe und Gericht</li>
      </ul>
    </div>
    ${priceCard(r)}
  </div>
</section>
<section class="section">
  <div class="wrap">
    <div class="section-head">
      <span class="eyebrow">Inhalte</span>
      <h2>${outline.length || 8} Module, die dich durch jede Phase führen</h2>
      <p class="lede">Von den ersten Überlegungen bis zum Gerichtstermin. Jede Lektion verbindet Video, Erklärung und konkrete Werkzeuge.</p>
    </div>
    ${outlineHtml(r)}
  </div>
</section>
<section class="section section-alt">
  <div class="wrap compare">
    <div class="compare-col">
      <h3>Öffentliche Wissensseiten</h3>
      <p>Was sagt das Gesetz? Wie läuft das ab? Worauf kommt es an?</p>
      <ul class="check-list muted">
        <li>${icon('check')}Rechtliche Grundlagen verständlich erklärt</li>
        <li>${icon('check')}Ablauf von Verfahren im Überblick</li>
        <li>${icon('check')}Antworten auf ${articles.length} häufige Fragen</li>
      </ul>
    </div>
    <div class="compare-col compare-col-strong">
      <h3>Mitgliederbereich</h3>
      <p>Wie gehe ich konkret vor – und was sage ich wann?</p>
      <ul class="check-list">
        <li>${icon('check')}Videos und Schritt-für-Schritt-Anleitungen</li>
        <li>${icon('check')}Vorbereitung auf Familiengerichtshilfe und Gutachten</li>
        <li>${icon('check')}Formulierungen für schwierige Gespräche und Nachrichten</li>
        <li>${icon('check')}Checklisten, Elternplan- und Dokumentationsvorlagen</li>
        <li>${icon('check')}Typische Fehler – und wie du sie vermeidest</li>
      </ul>
    </div>
  </div>
</section>
<section class="section">
  <div class="wrap narrow">
    <div class="section-head"><span class="eyebrow">Fragen zur Mitgliedschaft</span><h2>Gut zu wissen</h2></div>
    <div class="faq-list">${faq.map(([q, a]) => `<details class="faq-item"><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>
  </div>
</section>
${ctaBand(r, { title: 'Bereit für den nächsten Schritt?', text: `${euro(SITE.price)} / Monat, Mindestlaufzeit ${SITE.minMonths} Monate. Lieber zuerst persönlich sprechen? Das Erstgespräch ist kostenlos.` })}`;
  write(p, layout({ path: p, title: 'Mitgliedschaft: Videos und Lektionen zu Scheidung und Obsorge',
    description: `Mitgliederbereich mit Videos, Lektionen, Checklisten und Formulierungshilfen zu Scheidung, Obsorge und Unterhalt. ${euro(SITE.price)}/Monat.`, body, ld }));
}

function buildHome() {
  const p = '';
  const r = './';
  const featured = ['obsorge-nach-scheidung', 'kindern-trennung-erklaeren', 'kindesunterhalt-berechnen', 'einvernehmliche-scheidung', 'kontaktrecht-oesterreich', 'vermoegensaufteilung-scheidung']
    .map((s) => bySlug[s]).filter(Boolean);
  const mistakes = [
    ['Emotional statt überlegt reagieren', 'Nachrichten, Aussagen und Entscheidungen aus Wut oder Angst lassen sich später kaum zurücknehmen.'],
    ['Kinder in den Konflikt ziehen', 'Kinder als Boten, Zeugen oder Verbündete – das belastet sie und wirkt sich im Obsorgeverfahren aus.'],
    ['Ohne Plan ins Verfahren gehen', 'Wer nicht weiß, was Familiengerichtshilfe oder Gutachter:innen erwarten, wird überrollt.'],
    ['Nichts dokumentieren', 'Absprachen, Kontakte, Ausgaben: Was nicht festgehalten ist, lässt sich später schwer belegen.'],
  ];
  const ld = [
    { '@context': 'https://schema.org', ...ORG, description: 'Wissen, Begleitung und Mitgliederbereich für Eltern vor und während Trennung, Scheidung und Obsorgeverfahren in Österreich.', areaServed: 'AT' },
    { '@context': 'https://schema.org', '@type': 'WebSite', name: SITE.name, url: `${SITE.url}/`, inLanguage: 'de-AT', publisher: { '@id': `${SITE.url}/#org` } },
  ];
  const body = `<section class="hero">
  <div class="wrap hero-grid">
    <div class="hero-copy">
      <span class="eyebrow">Für Mütter und Väter in Österreich</span>
      <h1>Trennung mit Kindern? <em>Du musst da nicht allein durch.</em></h1>
      <p class="lede">Wir begleiten dich vor und während Scheidung und Obsorgeverfahren: mit verständlichem Wissen zu allen Fragen – und einem Mitgliederbereich, der dir Schritt für Schritt zeigt, wie du ruhig, klar und gut vorbereitet durchkommst.</p>
      <div class="hero-actions">
        <a href="${r}mitgliedschaft/" class="btn btn-primary btn-lg">Mitglied werden ${icon('arrow')}</a>
        <a href="${r}wissen/" class="btn btn-ghost btn-lg">Kostenlos ins Wissen</a>
      </div>
      <ul class="trust">
        <li>${icon('check')}Österreichisches Familienrecht</li>
        <li>${icon('check')}${articles.length} Antworten</li>
        <li>${icon('check')}Vertraulich</li>
      </ul>
    </div>
    <div class="hero-visual" aria-hidden="true">
      <div class="blob blob-a"></div><div class="blob blob-b"></div>
      <div class="mock">
        <div class="mock-video">
          <span class="mock-play">${icon('play')}</span>
          <span class="mock-label">Modul ${outline.findIndex((m) => m.slug === 'modul-obsorge') + 1 || 4} · Video</span>
        </div>
        <div class="mock-body">
          <span class="tag">Obsorge</span>
          <strong>Gut vorbereitet ins Gespräch mit der Familiengerichtshilfe</strong>
          <div class="mock-progress"><span style="width:62%"></span></div>
          <ul>
            <li class="done">${icon('check')}Unterlagen zusammenstellen</li>
            <li class="done">${icon('check')}Elternplan vorbereiten</li>
            <li>${icon('lock')}Gesprächsleitfaden</li>
          </ul>
        </div>
      </div>
      <div class="float-card">
        <span class="short-label">Kurz gesagt</span>
        <p>Nach der Scheidung bleibt die Obsorge in der Regel bei beiden Eltern.</p>
      </div>
    </div>
  </div>
</section>

<section class="section-tight">
  <div class="wrap narrow-center">
    <h2 class="h-sm">Welche Frage beschäftigt dich gerade?</h2>
    ${searchBox()}
    <div class="chip-row">${featured.slice(0, 4).map((a) => `<a class="chip" href="${r}${a.url}">${esc(a.title)}</a>`).join('')}</div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="section-head">
      <span class="eyebrow">Wissen</span>
      <h2>Antworten auf alle Fragen rund um Scheidung und Kinder</h2>
      <p class="lede">Verständlich erklärt, nach österreichischem Recht – von der ersten Überlegung bis zum Gerichtstermin.</p>
    </div>
    <div class="hub-grid">${HUBS.map((h) => hubCard(r, h)).join('')}</div>
  </div>
</section>

<section class="section section-alt">
  <div class="wrap split">
    <div>
      <span class="eyebrow">Die häufigsten Fehler</span>
      <h2>Die meisten Fehler passieren in den ersten Wochen.</h2>
      <p class="lede">Nicht aus Böswilligkeit, sondern aus Überforderung. Genau dann, wenn ein klarer Kopf am meisten zählt.</p>
      <a href="${r}wissen/vorbereitung/fehler-vor-scheidung/" class="text-link">Alle typischen Fehler ansehen ${icon('arrow')}</a>
    </div>
    <ol class="mistakes">${mistakes.map(([t, d], i) => `<li><span class="num">0${i + 1}</span><div><h3>${t}</h3><p>${d}</p></div></li>`).join('')}</ol>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="section-head">
      <span class="eyebrow">Mitgliederbereich</span>
      <h2>Wissen ist der Anfang. Hier lernst du, wie du durchkommst.</h2>
      <p class="lede">Videos und Lektionen zu allen Themen: Scheidung, Obsorge, Kontaktrecht, Unterhalt und Vermögensaufteilung – mit Checklisten, Vorlagen und Formulierungshilfen.</p>
    </div>
    <div class="member-split">
      ${outlineHtml(r, { compact: true })}
      ${priceCard(r)}
    </div>
  </div>
</section>

<section class="section section-alt">
  <div class="wrap">
    <div class="section-head"><span class="eyebrow">Häufig gesucht</span><h2>Beliebte Fragen</h2></div>
    <div class="card-grid card-grid-3">${featured.map((a) => articleCard(r, a)).join('')}</div>
  </div>
</section>

<section class="section">
  <div class="wrap steps-wrap">
    <div class="section-head"><span class="eyebrow">So funktioniert's</span><h2>In drei Schritten zu mehr Klarheit</h2></div>
    <ol class="steps">
      <li><span>1</span><h3>Verstehen</h3><p>Lies kostenlos nach, was rechtlich gilt und was dich erwartet.</p></li>
      <li><span>2</span><h3>Vorbereiten</h3><p>Im Mitgliederbereich lernst du Schritt für Schritt, wie du vorgehst – mit Videos, Checklisten und Formulierungen.</p></li>
      <li><span>3</span><h3>Ruhig durchgehen</h3><p>Du gehst klar und vorbereitet in Gespräche, Termine und das Verfahren. Bei Bedarf begleiten wir dich auch persönlich.</p></li>
    </ol>
  </div>
</section>

<section class="section section-alt">
  <div class="wrap split">
    <div>
      <span class="eyebrow">Persönliche Begleitung</span>
      <h2>Lieber zuerst persönlich sprechen?</h2>
      <p class="lede">Im kostenlosen Erstgespräch per Video-Call schauen wir gemeinsam, wo du stehst und welche Unterstützung dir hilft – vertraulich und unverbindlich.</p>
      <a href="${r}erstgespraech/" class="btn btn-primary">Erstgespräch anfragen ${icon('arrow')}</a>
    </div>
    <div class="quote-card">
      <p>„Das Wichtigste in einer Trennung mit Kindern ist nicht, recht zu bekommen – sondern dass die Kinder gut durchkommen. Und du auch.“</p>
      <span>Grundsatz von DSC – Die Scheidungscommunity</span>
    </div>
  </div>
</section>
${ctaBand(r)}`;
  write(p, layout({ path: p, title: 'DSC – Die Scheidungscommunity | Scheidung & Obsorge in Österreich',
    description: 'Antworten auf alle Fragen zu Scheidung, Obsorge, Kontaktrecht und Unterhalt in Österreich – plus Mitgliederbereich mit Videos und Schritt-für-Schritt-Lektionen.', body, ld }));
}

function buildContact() {
  const p = 'erstgespraech/';
  const r = relRoot(p);
  const body = `<section class="page-hero">
  <div class="wrap contact-grid">
    <div>
      <span class="eyebrow">Kostenloses Erstgespräch</span>
      <h1>Erzähl uns, wo du gerade stehst.</h1>
      <p class="lede">Im kostenlosen Erstgespräch per Video-Call schauen wir gemeinsam auf deine Situation und was dir jetzt hilft. Wir melden uns innerhalb von 24 Stunden vertraulich bei dir.</p>
      <ul class="check-list">
        <li>${icon('check')}Unverbindlich und kostenlos</li>
        <li>${icon('check')}Per Video-Call, von zu Hause aus</li>
        <li>${icon('check')}Vertraulich – nichts wird weitergegeben</li>
      </ul>
      <p class="contact-direct">${icon('mail')}Oder direkt per Mail: <a href="mailto:${SITE.email}">${SITE.email}</a></p>
    </div>
    <form id="kontaktForm" class="form-card" novalidate>
      <div class="field"><label for="name">Name</label><input type="text" id="name" name="name" autocomplete="name" required></div>
      <div class="field"><label for="email">E-Mail</label><input type="email" id="email" name="email" autocomplete="email" required></div>
      <div class="field"><label for="phone">Telefon <span class="opt">(optional)</span></label><input type="tel" id="phone" name="phone" autocomplete="tel"></div>
      <div class="field"><label for="situation">Deine Situation</label>
        <select id="situation" name="situation">
          <option value="lange_davor">Ich überlege, mich zu trennen</option>
          <option value="kurz_davor">Die Trennung steht kurz bevor</option>
          <option value="mitten_drin">Wir sind mitten in der Scheidung</option>
          <option value="obsorge">Es läuft ein Obsorge- oder Kontaktrechtsverfahren</option>
        </select>
      </div>
      <div class="field"><label for="message">Nachricht <span class="opt">(optional)</span></label><textarea id="message" name="message" rows="4" placeholder="Was möchtest du uns mitteilen?"></textarea></div>
      <label class="checkbox"><input type="checkbox" id="privacy" name="privacy" required><span>Ich habe die <a href="${r}datenschutz/">Datenschutzerklärung</a> gelesen und bin mit der Verarbeitung meiner Angaben zur Bearbeitung meiner Anfrage einverstanden.</span></label>
      <button type="submit" class="btn btn-primary btn-block btn-lg">Anfrage senden</button>
      <div id="formNote" role="status" aria-live="polite"></div>
    </form>
  </div>
</section>`;
  write(p, layout({ path: p, title: 'Kostenloses Erstgespräch', description: 'Kostenloses, vertrauliches Erstgespräch per Video-Call für Eltern vor und während Trennung, Scheidung und Obsorgeverfahren.', body,
    scripts: `<script src="${r}assets/contact-form.js" defer></script>` }));
}

function buildMembersApp() {
  const p = 'mitglieder/';
  const r = relRoot(p);
  const body = `<section class="members" id="membersApp" data-price="${SITE.price}" data-min-months="${SITE.minMonths}">
  <div class="wrap">
    <div class="members-loading" data-view="loading"><div class="spinner"></div><p>Mitgliederbereich wird geladen …</p></div>
  </div>
</section>
<noscript><div class="wrap"><p>Der Mitgliederbereich benötigt JavaScript.</p></div></noscript>`;
  write(p, layout({ path: p, title: 'Mitgliederbereich', description: 'Login zum Mitgliederbereich von DSC – Die Scheidungscommunity.', body, noindex: true, bodyClass: 'members-page',
    scripts: `<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js" defer></script>
<script src="${r}assets/members-config.js" defer></script>
<script src="${r}assets/members.js" defer></script>` }));
}

function buildLegal() {
  for (const name of ['impressum', 'datenschutz', 'agb']) {
    const file = path.join(SRC, 'pages', `${name}.html`);
    const raw = fs.readFileSync(file, 'utf8');
    const m = raw.match(/^<!--\s*title:\s*(.+?)\s*\|\s*description:\s*(.+?)\s*-->\n/);
    const title = m ? m[1] : name;
    const description = m ? m[2] : '';
    const inner = (m ? raw.slice(m[0].length) : raw)
      .replace(/\{\{price\}\}/g, euro(SITE.price)).replace(/\{\{min_months\}\}/g, String(SITE.minMonths))
      .replace(/\{\{min_total\}\}/g, euro(MIN_TOTAL)).replace(/\{\{email\}\}/g, SITE.email).replace(/\{\{operator\}\}/g, SITE.operator);
    const p = `${name}/`;
    const body = `<section class="page-hero"><div class="wrap narrow"><h1>${esc(title)}</h1></div></section>
<section class="section-tight"><div class="wrap narrow prose legal">${inner}</div></section>`;
    write(p, layout({ path: p, title, description, body, noindex: name !== 'agb' ? false : false }));
  }
}

function build404() {
  const body = `<section class="page-hero"><div class="wrap narrow-center">
  <span class="eyebrow">Seite nicht gefunden</span>
  <h1>Diese Seite gibt es leider nicht.</h1>
  <p class="lede">Vielleicht hilft dir die Suche weiter:</p>
  ${searchBox()}
  <p style="margin-top:24px"><a class="btn btn-primary" href="/dsc-website/">Zur Startseite</a></p>
</div></section>`;
  // 404 liegt im Root, wird aber von beliebigen Pfaden aus ausgeliefert -> absolute Links
  let html = layout({ path: '', title: 'Seite nicht gefunden', description: 'Diese Seite existiert nicht.', body, noindex: true });
  const basePath = new URL(SITE.url + '/').pathname;
  html = html.replace('data-root="./"', `data-root="${basePath}"`).replace(/(href|src)="\.\/(?!\/)/g, `$1="${basePath}`);
  html = html.replace('href="/dsc-website/"', `href="${basePath}"`);
  fs.writeFileSync(path.join(OUT, '404.html'), html);
}

// ---------------------------------------------------------------------------
// SEO- und KI-Dateien
// ---------------------------------------------------------------------------
function buildMeta() {
  const urls = ['', 'wissen/', 'mitgliedschaft/', 'erstgespraech/', 'impressum/', 'datenschutz/', 'agb/',
    ...HUBS.map((h) => `wissen/${h.slug}/`), ...articles.map((a) => a.url)];
  write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${abs(u)}</loc><lastmod>${SITE.updated}</lastmod></url>`).join('\n')}
</urlset>
`);
  write('robots.txt', `User-agent: *
Allow: /
Disallow: /mitglieder/

Sitemap: ${abs('sitemap.xml')}
`);

  const llms = [`# ${SITE.name}`, '',
    `> Wissen und Begleitung für Eltern in Österreich vor und während Trennung, Scheidung und Obsorgeverfahren. ${articles.length} Antworten zu Scheidung, Obsorge (Sorgerecht), Kontaktrecht (Besuchsrecht), Unterhalt und Vermögensaufteilung nach österreichischem Recht (ABGB, EheG, AußStrG). Allgemeine Information, keine Rechtsberatung.`, '',
    `- Website: ${SITE.url}/`, `- Mitgliederbereich (kostenpflichtig, Videos und Lektionen): ${abs('mitgliedschaft/')}`, `- Kontakt: ${SITE.email}`, ''];
  for (const h of HUBS) {
    llms.push(`## ${h.title}`, '', h.intro, '');
    for (const a of articles.filter((x) => x.hub === h.slug)) llms.push(`- [${a.title}](${abs(a.url)}): ${a.short_answer || a.description}`);
    llms.push('');
  }
  write('llms.txt', llms.join('\n'));

  const full = [`# ${SITE.name} – Kurzantworten`, '', 'Alle Kurzantworten der Wissensseiten. Allgemeine Information nach österreichischem Recht, keine Rechtsberatung.', ''];
  for (const a of articles) full.push(`## ${a.title}`, `Quelle: ${abs(a.url)}`, '', a.short_answer || a.description, '');
  write('llms-full.txt', full.join('\n'));

  write('assets/search-index.json', JSON.stringify(articles.map((a) => ({
    t: a.title, u: a.url, h: HUB[a.hub].nav, d: a.short_answer || a.description || '', k: a.keywords.join(' '),
  }))));
  write('assets/course-outline.json', JSON.stringify(outline));
  write('.nojekyll', '');
}

function copyStatic() {
  const dir = path.join(SRC, 'static');
  const walk = (d, rel = '') => {
    for (const f of fs.readdirSync(d)) {
      const full = path.join(d, f);
      if (fs.statSync(full).isDirectory()) walk(full, path.join(rel, f));
      else { const dest = path.join(OUT, rel, f); fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.copyFileSync(full, dest); }
    }
  };
  walk(dir);
}

// ---------------------------------------------------------------------------
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
copyStatic();
buildHome();
buildWissen();
HUBS.forEach(buildHub);
articles.forEach(buildArticle);
buildMembership();
buildContact();
buildMembersApp();
buildLegal();
build404();
buildMeta();

const total = 1 + 1 + HUBS.length + articles.length + 1 + 1 + 1 + 3 + 1;
console.log(`✓ ${total} Seiten gebaut (${articles.length} Wissensseiten, ${outline.length} Mitgliedermodule) -> docs/`);
if (warnings.length) { console.log(`\n${warnings.length} Hinweise:`); for (const w of warnings) console.log('  - ' + w); }
