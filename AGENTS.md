# Hinweise für KI-Agenten

Newbobb Lab ist eine statische GitHub-Pages-Seite mit interaktiven Lernseiten auf Deutsch (du-Form).
Jedes Thema liegt in einem eigenen Ordner (`thema/index.html` plus Skripte), verlinkt vom Hub `index.html`.

## Gestaltung: jedes neue Thema bekommt einen eigenen Stil

Neue Themenbereiche sollen nicht einfach das Aussehen der letzten Seite kopieren. Geh jedes Mal neu und mutig an
die Sache heran: Welche Form passt zu genau diesem Thema?

- **Eigene Bildsprache pro Themenbereich:** Farben, Typografie, Layout und Art der Visualisierung frei wählen.
  Beispiele: ein Labor-Notizbuch, eine Karte zum Erkunden, ein Spiel mit Leveln, eine Zeitreise, ein Terminal,
  eine Bastelwerkbank, eine Comic-Erzählung, ein 3D-Raum.
- **Neue Interaktionsformen ausprobieren:** nicht immer Text links und Regler rechts. Ziehen, malen, bauen,
  vorhersagen-und-prüfen, Szenarien durchspielen, Herausforderungen mit Punkten.
- **Innerhalb einer Reihe einheitlich bleiben:** Neue Teile einer bestehenden Reihe (z. B. „Verstehen“ mit
  `assets/verstehen.css`) passen sich ihr an. Der neue Stil gilt für neue Themenbereiche.

## Lehrplan der Fächer

`LEHRPLAN.md` beschreibt für alle zehn Fächer (die Leiter und Navals Grundlagen) Stil, Lernform und Stufen von
leicht nach schwer, mit Status, dazu eine Liste von allem, was schon besteht, und eine Anleitung zum
Weiterbauen. Der Plan ist ein Vorschlag: Künstlerisch darf jedes Mal etwas Neues entstehen, mit neuem
Designstil und neuer Lernform. Nach jedem Ausbau Status, Bestand und Bauprotokoll in `LEHRPLAN.md` nachtragen.

## Was überall gleich bleibt

- Inhalt zuerst: Jede Visualisierung soll den echten Mechanismus zeigen und wirklich etwas erklären.
- Läuft auf dem Handy (ab 360 px Breite, kein waagerechtes Scrollen) und mit Touch.
- Keine Build-Schritte nötig: reines HTML, CSS und JavaScript. Bibliotheken liegen mit fester Versionsnummer im
  Repo (`assets/vendor/<name>-<version>/`), nicht auf einem CDN.
- Schriften selbst hosten (`assets/fonts/<schrift>.css`), keine Google-Fonts-Links. Experimente ohne Bezug zum
  Lehrplan kommen nach `archiv/<name-der-kachel>/`.
- Barrierearm: lesbare Kontraste, Tastaturbedienung, `prefers-reduced-motion` respektieren (ohne eigene Regel:
  `assets/ruhig.css` einbinden; Canvas-Schleifen, die von allein laufen, im Leerlauf anhalten).
- Ein Rückweg zum Hub (`../`) und ein Eintrag im Hub `index.html`.
- Der Anmerkungs-Knopf auf jeder Seite: `<script src="../assets/anmerkung.js" defer></script>` vor `</body>`. Er
  öffnet ein vorausgefülltes GitHub-Issue (Vorlage `.github/ISSUE_TEMPLATE/anmerkung.yml`, Label `feedback`).
  Seiten mit eigenen Dialogen oder Zuständen können `window.ANMERKUNG_KONTEXT = () => "Stelle"` setzen und
  `window.ANMERKUNG.oeffne("Stelle")` aus einem eigenen Knopf aufrufen (Beispiel: `ai/netz.js`).
- Vor dem Abschluss im Browser testen (Playwright ist vorinstalliert): keine Konsolenfehler, Screenshots prüfen.
