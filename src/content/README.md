# Content-Spezifikation – DSC – Die Scheidungscommunity

Zielmarkt: **Österreich** (österreichisches Familienrecht: ABGB, EheG, AußStrG).
Ansprache: **du**, ruhig, empathisch, sachlich, geschlechtsneutral (Mütter UND Väter).
Österreichische Begriffe verwenden: Obsorge, Kontaktrecht, Bezirksgericht, Familiengerichtshilfe,
Kinder- und Jugendhilfe. Deutsche Suchbegriffe als Synonym erwähnen, wo sinnvoll
(z. B. „Obsorge (in Deutschland: Sorgerecht)“, „Kontaktrecht (früher: Besuchsrecht)“).

## Geschäftsmodell – was öffentlich ist und was nicht

- **Öffentliche Wissensseiten** beantworten die Frage ehrlich und hilfreich: Was ist das,
  was sagt das Gesetz grundsätzlich, wie läuft es ab, worauf kommt es an. Gut genug, um bei
  Google und in KI-Suchen (ChatGPT, Perplexity, Google AI Overviews) zitiert zu werden.
- **Der Mitgliederbereich** (249 € / Monat, Mindestlaufzeit 3 Monate; Preise im Text NICHT nennen) liefert das „Wie komme
  ich durch“: konkrete Schritt-für-Schritt-Strategien, Checklisten, Formulierungsbeispiele
  (was sage/schreibe ich wörtlich), Verhaltensregeln für Gespräche mit Familiengerichtshilfe,
  Gutachter:innen und Gericht, Verhandlungstaktik, typische Fallen mit Gegenstrategie,
  Vorlagen (Elternplan, Kommunikationsregeln, Dokumentation).
- Öffentliche Seiten geben diese Werkzeuge **nicht** heraus. Sie nennen, DASS es darauf
  ankommt – das WIE steht im Mitgliederbereich.
- Teaser auf öffentlichen Seiten dürfen nur versprechen, was die Lektionen des jeweiligen
  Moduls wirklich enthalten. **Keine Videos versprechen** (es gibt keine).

## Fachliche Sorgfalt (sehr wichtig – YMYL-Thema)

- Nur schreiben, was du sicher weißt. Im Zweifel allgemeiner formulieren oder weglassen.
- Paragraphen nur nennen, wenn du dir sicher bist (z. B. § 55a EheG, § 138 ABGB, § 177 ABGB,
  § 180 ABGB, § 187 ABGB, § 95 Abs 1a AußStrG).
- **Keine konkreten Euro-Beträge**, die sich jährlich ändern (Gerichtsgebühren,
  Regelbedarfssätze, Unterhaltsvorschuss-Höchstbeträge, Familienbeihilfe-Beträge).
  Stattdessen erklären, wovon es abhängt und wo man aktuelle Werte findet
  (z. B. „oesterreich.gv.at“, „das zuständige Bezirksgericht“). Keine Deep-Links erfinden.
- Etablierte Rechtsprechungswerte sind erlaubt (z. B. Prozentsatzmethode beim
  Kindesunterhalt: 16 % / 18 % / 20 % / 22 % nach Altersstufe, mit Abzügen für weitere
  Sorgepflichten).
- Keine erfundenen Statistiken, Studien, Zitate, Fallbeispiele mit Namen oder Testimonials.
- Keine Erfolgsversprechen. Kein Anwalts-Bashing.
- Kein Hinweis-Disclaimer im Text nötig – das Template fügt „keine Rechtsberatung“ automatisch ein.

## Markdown-Subset (der Build-Renderer kann NUR das)

- `## Überschrift`, `### Unterüberschrift` (keine `#`-H1 im Body – die kommt aus `title`)
- Absätze (Leerzeile dazwischen)
- Listen `- Punkt` und `1. Punkt`, Checklisten `- [ ] Punkt`
- `**fett**`, `*kursiv*`
- Interne Links: `[Linktext](@slug)` – slug aus INVENTORY.md (beliebiger Hub)
- Zitat-/Formulierungsbox: Zeilen beginnend mit `> `
- Einfache Tabellen: Kopfzeile, Trennzeile `|---|---|`, Zeilen
- NICHT erlaubt: HTML, Bilder, Code-Blöcke, externe Markdown-Links, Fußnoten, Emojis

## Öffentliche Wissensseite – Datei `src/content/<hub>/<slug>.md`

Frontmatter: jede Zeile `key: value`, einzeilig, ohne Anführungszeichen.

```
---
title: Frage oder klare Aussage als H1 (max. ca. 70 Zeichen)
seo_title: Title-Tag, max. 55 Zeichen (" | DSC" wird automatisch angehängt)
description: Meta-Description, 140–155 Zeichen, enthält Hauptsuchbegriff
slug: exakt wie in INVENTORY.md
hub: hub-slug
short_answer: Direkte Antwort in 2–3 Sätzen (280–450 Zeichen), allein verständlich und zitierfähig
keywords: 5–8 Suchbegriffe, kommagetrennt
member_teaser: Konkreter Inhalt 1 | Konkreter Inhalt 2 | Konkreter Inhalt 3
member_module: modul-slug des Hubs
related: 3–5 slugs, kommagetrennt
---
```

Body:
- 650–1000 Wörter, 4–7 `##`-Abschnitte, Überschriften als Fragen/Suchphrasen formulieren.
- Erster Absatz greift die Frage direkt auf (kein Geschwafel).
- 2–4 interne Links `(@slug)` im Fließtext.
- Ein Abschnitt darf natürlich auf den Mitgliederbereich überleiten
  (z. B. „Worauf es in der Praxis ankommt“ – nennt die Punkte, verrät nicht das Vorgehen).
- Letzter Abschnitt exakt: `## Häufige Fragen` mit 3–5 × `### Frage?` + 1–3 Sätze Antwort.

## Mitglieder-Lektion – Datei `<backend>/content/<modul-slug>/<NN>-<lesson-slug>.md`

Diese Dateien sind privat (nicht im öffentlichen Repo).

```
---
module: modul-slug
module_title: Titel des Moduls
module_description: Ein Satz, was das Modul bringt
module_position: Zahl laut INVENTORY.md
lesson_slug: lesson-slug
title: Titel der Lektion
position: 1–5
summary: 1–2 Sätze
duration: Lesezeit in Minuten (nur Zahl)
---
```

Body: 1000–1600 Wörter, maximal praxisnah: Schritt-für-Schritt, Checklisten (`- [ ]`),
Formulierungsbeispiele als `> `-Zitat (wörtlich verwendbar), „Tu das / Lass das“-Listen,
„Wenn … dann …“-Szenarien, typische Fehler mit Gegenstrategie. Abschluss `## Deine nächsten Schritte`.
Gleiche fachliche Sorgfaltsregeln wie oben.
