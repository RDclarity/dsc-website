# DSC – Die Scheidungscommunity

Statische One-Page-Website für die Scheidungscommunity: Begleitung vor und
während der Scheidung sowie im Obsorgeverfahren per 1:1 Video-Calls,
Zoom-Beratung und Videos.

## Struktur

- `index.html` — die gesamte Seite (Markup, Styles und Script in einer Datei).
- `impressum.html`, `datenschutz.html` — rechtliche Seiten (enthalten Platzhalter,
  müssen vor Veröffentlichung ausgefüllt und geprüft werden).
- `contact-form.js` — sendet die Terminanfrage aus dem Kontaktformular direkt an
  die `dsc-lead-intake` Edge Function im HRD-Dashboard-Supabase-Projekt, wo sie
  als CRM-Lead unter der Marke „dsc" landet (Vertraulichkeit siehe
  `datenschutz.html`).

## CRM-Anbindung (HRD-Dashboard)

Diese Website hat kein eigenes Backend. Anfragen gehen direkt an die
`dsc-lead-intake` Edge Function im `HRD-Dashboard`-Repo (siehe dort
`supabase/functions/dsc-lead-intake/` und Migration `0020_dsc_company_and_situation.sql`).
Damit das live funktioniert, muss im HRD-Dashboard-Supabase-Projekt einmalig:

1. `supabase db push` — wendet Migration 0020 an (legt die Marke „dsc" an,
   ergänzt das `situation`-Feld auf `crm_leads`).
2. `supabase functions deploy dsc-lead-intake` — deployt die neue Function.

Beides ist noch nicht ausgeführt worden.

## Noch offen (Platzhalter im Code)

- Impressum: Unternehmensdaten, Kontakt, Gewerbeberechtigung.
- Datenschutz: Verantwortlicher, Hosting-Anbieter, finale rechtliche Prüfung.
- Über uns: Foto, Name, Qualifikation, Bio.
- Preise: konkrete Beträge.
- Kontakt: E-Mail-Adresse und Telefonnummer im Kontaktbereich.

## Deploying

Kann wie die anderen Projekte z. B. über GitHub Pages ausgeliefert werden:
Repo anlegen, `main`-Branch als Pages-Quelle setzen.
