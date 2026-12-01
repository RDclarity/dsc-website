// Minimaler Markdown-Renderer für das DSC-Content-Subset (siehe src/content/README.md).
// Wird auch vom Mitglieder-Backend (Seed-Build) verwendet – dort ohne Link-Auflösung.

export function esc(s = '') {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function slugify(s) {
  return s.toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function parseFrontmatter(raw) {
  const text = raw.replace(/^﻿/, '').replace(/\r\n/g, '\n');
  const m = text.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!m) return { data: {}, body: text };
  const data = {};
  for (const line of m[1].split('\n')) {
    const i = line.indexOf(':');
    if (i < 1) continue;
    let v = line.slice(i + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    data[line.slice(0, i).trim()] = v;
  }
  return { data, body: text.slice(m[0].length) };
}

function inline(s, ctx) {
  let out = esc(s);
  out = out.replace(/\[([^\]]+)\]\(@([a-z0-9-]+)\)/g, (_, text, slug) => {
    const href = ctx.resolve ? ctx.resolve(slug) : null;
    if (!href) { ctx.warn?.(`Link auf unbekannten slug "@${slug}"`); return text; }
    return `<a href="${href}">${text}</a>`;
  });
  // externe Markdown-Links sind nicht erlaubt -> nur Text behalten
  out = out.replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, (_, text) => text);
  out = out.replace(/\*\*([^*]+?)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/(^|[\s(„"])\*([^*\s][^*]*?)\*(?=[\s.,;:!?)“"]|$)/g, '$1<em>$2</em>');
  return out;
}

export function renderMarkdown(src, ctx = {}) {
  const lines = src.replace(/\r\n/g, '\n').split('\n');
  const html = [];
  const headings = [];
  const faq = [];
  const usedIds = new Set();
  let para = [];
  let list = null; // { type: 'ul'|'ol'|'check', items: [] }
  let quote = [];
  let table = [];
  let inFaq = false;
  let faqCurrent = null;

  const plain = (s) => s.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*\*?/g, '');
  const pushFaqText = (t) => { if (inFaq && faqCurrent) faqCurrent.a = (faqCurrent.a ? faqCurrent.a + ' ' : '') + plain(t); };

  const flushPara = () => {
    if (!para.length) return;
    const t = para.join(' ');
    html.push(`<p>${inline(t, ctx)}</p>`);
    pushFaqText(t);
    para = [];
  };
  const flushList = () => {
    if (!list) return;
    const tag = list.type === 'ol' ? 'ol' : 'ul';
    const cls = list.type === 'check' ? ' class="checklist"' : '';
    html.push(`<${tag}${cls}>${list.items.map((i) => list.type === 'check'
      ? `<li><span class="cb" aria-hidden="true"></span>${inline(i, ctx)}</li>`
      : `<li>${inline(i, ctx)}</li>`).join('')}</${tag}>`);
    pushFaqText(list.items.join('; '));
    list = null;
  };
  const flushQuote = () => {
    if (!quote.length) return;
    html.push(`<blockquote>${quote.map((q) => `<p>${inline(q, ctx)}</p>`).join('')}</blockquote>`);
    quote = [];
  };
  const flushTable = () => {
    if (!table.length) return;
    const rows = table.filter((r) => !/^[\s|:-]+$/.test(r)); // Trennzeile |---|---| entfernen
    const cells = (r) => r.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
    const [head, ...rest] = rows;
    if (head) {
      html.push(`<div class="table-wrap"><table><thead><tr>${cells(head).map((c) => `<th>${inline(c, ctx)}</th>`).join('')}</tr></thead><tbody>${rest.map((r) => `<tr>${cells(r).map((c) => `<td>${inline(c, ctx)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
    }
    table = [];
  };
  const flushAll = () => { flushPara(); flushList(); flushQuote(); flushTable(); };

  const heading = (level, text) => {
    flushAll();
    let id = slugify(text) || 'abschnitt';
    while (usedIds.has(id)) id += '-2';
    usedIds.add(id);
    headings.push({ level, text, id });
    if (level === 2) {
      inFaq = /h(ä|ae)ufige fragen/i.test(text);
      faqCurrent = null;
    } else if (inFaq) {
      faqCurrent = { q: text, a: '' };
      faq.push(faqCurrent);
    }
    html.push(`<h${level} id="${id}">${inline(text, ctx)}</h${level}>`);
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    if (!line.trim()) { flushAll(); continue; }
    let m;
    if ((m = line.match(/^#\s+(.*)/))) { heading(2, m[1]); continue; } // H1 im Body -> H2
    if ((m = line.match(/^##\s+(.*)/))) { heading(2, m[1]); continue; }
    if ((m = line.match(/^#{3,6}\s+(.*)/))) { heading(3, m[1]); continue; }
    if (line.trim().startsWith('|')) { flushPara(); flushList(); flushQuote(); table.push(line.trim()); continue; }
    if (table.length) flushTable();
    if ((m = line.match(/^>\s?(.*)/))) { flushPara(); flushList(); if (m[1].trim()) quote.push(m[1]); continue; }
    if (quote.length) flushQuote();
    if ((m = line.match(/^\s*[-*]\s+\[[ xX]?\]\s+(.*)/))) {
      flushPara();
      if (!list || list.type !== 'check') { flushList(); list = { type: 'check', items: [] }; }
      list.items.push(m[1]); continue;
    }
    if ((m = line.match(/^\s*[-*•]\s+(.*)/))) {
      flushPara();
      if (!list || list.type !== 'ul') { flushList(); list = { type: 'ul', items: [] }; }
      list.items.push(m[1]); continue;
    }
    if ((m = line.match(/^\s*\d+[.)]\s+(.*)/))) {
      flushPara();
      if (!list || list.type !== 'ol') { flushList(); list = { type: 'ol', items: [] }; }
      list.items.push(m[1]); continue;
    }
    if (list && /^\s{2,}\S/.test(rawLine)) { list.items[list.items.length - 1] += ' ' + line.trim(); continue; }
    flushList();
    para.push(line.trim());
  }
  flushAll();

  return { html: html.join('\n'), headings, faq: faq.filter((f) => f.a) };
}
