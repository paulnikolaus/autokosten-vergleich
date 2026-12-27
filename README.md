# 🚗 Autokosten-Vergleich

**Behalten oder wechseln?** Dieser Rechner stellt zwei Autos gegenüber und zeigt, was jedes im Jahr wirklich kostet.

Eine schlichte Webseite: ohne Installation, ohne Konto, ohne Server.

![Ergebnis und Diagramme des Rechners mit Beispielwerten](.github/screenshot.png)

## ✨ Funktionen

- **Zwei Autos im direkten Vergleich:** Benzin, Diesel, Hybrid, Plug-in-Hybrid oder Elektro
- **Alle wichtigen Kosten:** nicht nur der Sprit
- **Anschauliche Diagramme:** Kosten nach Posten und Verlauf über die Jahre
- **Was wäre, wenn?** Kilometer und Spritpreis per Schieberegler verändern
- **Ehrliche Ergebnisse:** eine Bandbreite zeigt, wie sicher der Unterschied ist
- **Speichern und Laden als Datei:** Eingaben sichern oder auf ein anderes Gerät mitnehmen
- **Für Handy und Computer,** hell und dunkel

## 🧭 So geht's

1. **Nutzung eintragen:** Kilometer pro Jahr und wie viele Jahre du vergleichen willst
2. **Auto A eintragen:** dein jetziges Auto mit dem Wert, den du heute beim Verkauf bekämst
3. **Auto B eintragen:** das Auto, das dich interessiert, mit seinem Kaufpreis
4. **Ergebnis ablesen**
5. **Optional sichern:** Mit *Eingaben speichern (Datei)* lädst du eine kleine JSON-Datei herunter. Mit *Eingaben laden (Datei)* holst du die Werte später oder auf einem anderen Gerät zurück.

> [!TIP]
> Am genauesten wird es mit deinem echten Verbrauch, deinem Versicherungsbeitrag und Preisen aus aktuellen Inseraten. Die vorausgefüllten Werte sind nur Beispiele.

Hubraum, CO₂-Ausstoß und zulässige Gesamtmasse stehen im Fahrzeugschein (Felder **P.1**, **V.7** und **F.2**).

## 💶 Was wird berechnet?

| Posten | Grundlage |
|---|---|
| Wertverlust und Anschaffung | Preis, Restwert, einmalige Kosten |
| Sprit und Strom | Verbrauch, Kilometer, Energiepreise |
| Versicherung | dein Jahresbeitrag |
| Werkstatt, Reifen, HU | deine Schätzung pro Jahr |
| Kfz-Steuer | § 9 KraftStG oder Betrag laut Bescheid |
| Zinsen | Geld, das im Auto gebunden ist |

**Nicht enthalten:** Finanzierungsraten, Parken, Maut, Wallbox, THG-Prämie und Preissteigerungen.

<details>
<summary><strong>Annahmen und Vereinfachungen</strong></summary>

- Die Berechnung beginnt 2027.
- Energiepreise bleiben über den ganzen Zeitraum gleich.
- Die Startpreise sind Schätzungen (Stand Dezember 2026): E10 1,95 €/l, Diesel 2,20 €/l, Strom 0,35 €/kWh zu Hause und 0,60 €/kWh öffentlich.
- Der Restwert sinkt jedes Jahr um denselben Prozentsatz.
- Die Kfz-Steuer berücksichtigt nur das Jahr der Erstzulassung. Vor 2010 bitte den Betrag aus dem Bescheid eintragen.

</details>

## 🔒 Datenschutz

Deine Eingaben bleiben in deinem Browser. Eine gespeicherte Datei liegt nur auf deinem Gerät und wird nirgends hochgeladen. Sie enthält deine Werte, gib sie also nur weiter, wenn du das willst. Die Seite lädt nichts von fremden Diensten nach und setzt weder Cookies noch Tracker ein. Wird sie über GitHub Pages aufgerufen, verarbeitet GitHub als Anbieter technische Zugriffsdaten wie die IP-Adresse.

## 🚀 Starten

**Lokal:** Repository herunterladen (*Code → Download ZIP*), entpacken und `index.html` im Browser öffnen. Die Ordner `css` und `js` müssen daneben liegen.

**Online mit GitHub Pages:** *Settings → Pages → Deploy from a branch*, Branch `main`, Ordner `/ (root)`. Die Seite liegt dann unter `https://<nutzername>.github.io/<repository>/`.


---

<sub>Alle Ergebnisse sind Schätzungen ohne Gewähr und ersetzen keine Beratung.</sub>
