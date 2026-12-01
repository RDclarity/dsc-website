# DSC – Die Scheidungscommunity (öffentliche Website)

Statische Website mit 99 SEO-Wissensseiten zu Scheidung, Obsorge, Kontaktrecht, Unterhalt
und Vermögen (österreichisches Recht) sowie der Oberfläche des Mitgliederbereichs.
Gehostet über GitHub Pages aus dem Ordner `docs/`.

**Wichtig:** Die bezahlten Lektionen liegen NICHT hier, sondern im privaten Ordner
`../DSC-Members-Backend` (Supabase-Datenbank, nur für aktive Mitglieder lesbar).

## Aufbau

- `src/content/<thema>/<slug>.md` – Wissensseiten (Format: `src/content/README.md`,
  Seitenliste: `src/content/INVENTORY.md`)
- `src/pages/` – Impressum, Datenschutz, AGB
- `src/static/assets/` – Design (`site.css`), Skripte, Mitgliederbereich (`members.js`,
  `members-config.js`), Kontaktformular → HRD-CRM (`contact-form.js`)
- `build.mjs` – erzeugt `docs/` inkl. `sitemap.xml`, `robots.txt`, `llms.txt`,
  `llms-full.txt` (für KI-Suchen), Suchindex und strukturierte Daten (Article, FAQPage,
  BreadcrumbList, Product)

## Befehle

```bash
node build.mjs          # baut nach docs/
node serve.mjs          # Vorschau auf http://localhost:8125/
```

Nach Domainumzug: `SITE_URL=https://dsccommunity.at node build.mjs`.

## Mitgliedschaft

249 € / Monat, Mindestlaufzeit 3 Monate. Preis in `build.mjs` (`SITE.price`, `SITE.minMonths`).
Solange `members-config.js` Platzhalter enthält, läuft der Mitgliederbereich im Vorschau-Modus.
Einrichtung von Supabase und Stripe: siehe `../DSC-Members-Backend/README.md`.
