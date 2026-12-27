# Autokosten-Vergleich

Vergleich der jährlichen Kosten zweier Autos ("behalten oder wechseln?"), gedacht für die Familie, gehostet auf GitHub Pages.

## Regeln
- Oberfläche auf Deutsch, auch für Laien verständlich, Handy zuerst mitdenken.
- Statisch: kein Backend, keine externen Skripte, Schriften, Tracker oder API-Aufrufe.
- Öffentliches Repository: keine persönlichen Daten in Code, Beispielen, Tests oder Commits.
- Eingaben nur in `localStorage` (Schlüssel `autokosten-v1`), Zugriff immer in try/catch.
- Export/Import als JSON-Datei (`{ app, version: 1, general, cars }`); geladene Daten laufen immer durch `merge` (nur bekannte Felder, nur Text).
- Nutzereingaben nur als Text ins DOM (kein `innerHTML`).

## Aufbau
- `index.html`: nur Gerüst und Texte; `css/style.css`: Gestaltung
- `js/core.js` (Rechenkern ohne DOM, auch in Node ladbar): `START_YEAR = 2027`, `DEFAULTS`, `TYPES`, `CATS`,
  `num`, `co2Tax`, `evWeightTax`, `carTax`, `energyPerYear`, `simulate`, `breakEven`, `merge`
- `js/app.js` (Oberfläche): `CAR_FIELDS`, `load`, `save`, `exportFile`, `importFile`, `buildCars`, `update`, `drawBars`, `drawLine`, `drawTable`
- Klassische `<script src>`-Dateien, keine ES-Module: so funktioniert auch das Öffnen per `file://`

## Rechenmodell
- Restwert(t) = (Preis − Abschlag) × (1 − Wertverlust)^t
- Kosten bis t = Einmalkosten + Preis − Restwert(t) + laufende Kosten + Zinsen auf den Restwert des jeweiligen Vorjahres
- Jahreswert = Summe über den Zeitraum / Anzahl Jahre
- Bandbreite: Werkstatt ± %, Wertverlust ± Prozentpunkte, für beide Autos gegenläufig
- Preise bleiben konstant

## Kfz-Steuer (§ 9 KraftStG, Stand Dez. 2026)
- Sockel je angefangene 100 cm³: Benzin 2 €, Diesel 9,50 €
- CO₂ ab EZ 2021: je g über 95 gestaffelt 2,00 / 2,20 / 2,50 / 2,90 / 3,40 / 4,00 € (Stufen alle 20 g bis 195)
- EZ 2014–2020: 2 € je g über 95; 2012–2013: über 110; 2010–2011: über 120
- E-Auto: EZ bis 2030 befreit für 10 Jahre, längstens bis 31.12.2035; danach 50 % des Gewichtstarifs (11,25 / 12,02 / 12,78 € je angefangene 200 kg)
- Vereinfachung: nur Jahr der Erstzulassung; vor 2010 manuelle Eingabe
- Quelle: https://www.gesetze-im-internet.de/kraftstg/__9.html

## Offene Ideen
- Tests für den Rechenkern
- Preissteigerungen pro Jahr
- Drittes Auto
- Plug-in-Hybride und Hybride mit Diesel
