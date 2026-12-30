/* Oberflaeche: Eingabefelder, Diagramme, Speichern und Laden. Braucht core.js */
"use strict";
/** Schluessel im localStorage. */
const STORE_KEY = "autokosten-v1";

/** Antriebe, fuer die ein Feld sichtbar ist: alle bzw. alle mit Verbrennungsmotor. */
const ALL = ["petrol","diesel","hybrid","phev","ev"];
const ICE = ["petrol","diesel","hybrid","phev"];

/**
 * Eingabefelder je Auto als [Schluessel, Beschriftung, sichtbar bei Antrieb, Gruppe].
 * Eine Beschriftung als Paar gilt fuer [Auto A, Auto B]. Gruppen: "main" immer offen,
 * "tax" und "more" in aufklappbaren Bereichen.
 */
const CAR_FIELDS = [
  ["cons",  "Verbrauch real, l/100 km", ICE, "main"],
  ["kwh",   "Stromverbrauch, kWh/100 km", ["ev","phev"], "main"],
  ["eShare","Anteil elektrisch gefahren, %", ["phev"], "main"],
  ["price", ["Heutiger Verkaufswert, €","Kaufpreis, €"], ALL, "main"],
  ["insurance","Versicherung, €/Jahr", ALL, "main"],
  ["regYear","Jahr der Erstzulassung", ALL, "tax"],
  ["ccm",   "Hubraum, cm³ (Schein: P.1)", ICE, "tax"],
  ["co2",   "CO₂, g/km (Schein: V.7)", ICE, "tax"],
  ["weight","Zul. Gesamtmasse, kg (Schein: F.2)", ["ev"], "tax"],
  ["taxOverride","Steuer laut Bescheid, €/Jahr (optional)", ALL, "tax"],
  ["maint", "Wartung und Reparaturen, €/Jahr", ALL, "more"],
  ["tyres", "Reifen, €/Jahr", ALL, "more"],
  ["other", "HU und Sonstiges, €/Jahr", ALL, "more"],
  ["depr",  "Wertverlust, % pro Jahr", ALL, "more"],
  ["markup","Sofortiger Abschlag nach Kauf, €", ALL, "more"],
  ["oneoff","Einmalige Kosten (Zulassung usw.), €", ALL, "more"]
];

/* ---------- Oberflaeche ---------- */
/** Erstes Element zum CSS-Selektor. */
const $ = s => document.querySelector(s);
/** Betrag gerundet in deutscher Schreibweise, z. B. 4.642 mit Eurozeichen. */
const eur = x => Math.round(x).toLocaleString("de-DE") + " €";
/** Aktueller Zustand aller Eingaben: {general, cars}. */
let state = load();

/** Laedt die Eingaben aus dem localStorage, sonst die Beispielwerte. @returns {{general: General, cars: Car[]}} */
function load() {
  try { return merge(JSON.parse(localStorage.getItem(STORE_KEY))); }
  catch (e) { return merge(null); /* Speicher gesperrt oder defekt: Beispielwerte */ }
}
/** Speichert die Eingaben im localStorage. Fehler (z. B. privater Modus) werden still ignoriert. */
function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {} }

/**
 * Macht aus einem Autonamen einen Teil eines Dateinamens: Buchstaben (auch Umlaute) und Ziffern
 * bleiben, alles andere wird zu einem Bindestrich.
 * @param {string} name
 * @returns {string}
 */
const fileNamePart = name => name.normalize("NFC").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");

/** Laedt die Eingaben als JSON-Datei `autokosten-<Auto 1>-vs-<Auto 2>-JJJJ-MM-TT.json` herunter. */
function exportFile() {
  const data = { app:"autokosten-vergleich", version:1, general:state.general, cars:state.cars };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type:"application/json" });
  const url = URL.createObjectURL(blob);
  // Download ueber einen unsichtbaren Link ausloesen, die Adresse danach wieder freigeben
  const names = state.cars.map((c, i) => fileNamePart(carName(i))).filter(Boolean).join("-vs-");
  const fileName = ["autokosten", names, new Date().toISOString().slice(0,10)].filter(Boolean).join("-") + ".json";
  const a = el("a", { href:url, download:fileName });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
/**
 * Liest eine mit {@link exportFile} erstellte Datei ein. Nach einer Rueckfrage ersetzt sie alle
 * Eingaben. Ungueltige Dateien werden mit einer Meldung abgelehnt.
 * @param {File} [file]
 */
function importFile(file) {
  if (!file) return;
  if (file.size > 100000) { alert("Die Datei ist zu groß für eine Eingaben-Datei."); return; }
  const reader = new FileReader();
  reader.onload = () => {
    let data;
    try { data = JSON.parse(reader.result); } catch (e) { data = null; }
    // Nur grobe Pruefung, die einzelnen Felder prueft merge()
    if (!data || typeof data !== "object" || !data.general || !Array.isArray(data.cars)) {
      alert("Die Datei konnte nicht gelesen werden. Bitte eine Datei wählen, die mit „Eingaben speichern“ erstellt wurde.");
      return;
    }
    if (!confirm("Alle aktuellen Eingaben durch die Werte aus der Datei ersetzen?")) return;
    state = merge(data); $("#fuelSlider").value = 0; fillGeneral(); buildCars(); update();
  };
  reader.onerror = () => alert("Die Datei konnte nicht gelesen werden.");
  reader.readAsText(file);
}

/**
 * Erzeugt ein HTML-Element. Inhalte werden als Text eingefuegt, nie als HTML.
 * @param {string} tag
 * @param {Object<string, string>} [attrs]
 * @param {...(Node|string)} kids
 * @returns {HTMLElement}
 */
function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k,v] of Object.entries(attrs)) n.setAttribute(k, v);
  n.append(...kids);
  return n;
}
/**
 * Erzeugt ein SVG-Element fuer die Diagramme.
 * @param {string} tag
 * @param {Object<string, string|number>} [attrs]
 * @param {string} [text]  Textinhalt, z. B. fuer <text>
 * @returns {SVGElement}
 */
function svg(tag, attrs = {}, text) {
  const n = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k,v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (text !== undefined) n.textContent = text;
  return n;
}
/** Anzeigename von Auto i (0 = A, 1 = B), mit Ersatznamen, wenn leer. */
const carName = i => state.cars[i].name.trim() || (i ? "Vergleichsauto" : "Mein Auto");
/** Farbe von Auto i als CSS-Variable. */
const carColor = i => i ? "var(--carB)" : "var(--carA)";
/** Kleines farbiges Quadrat fuer Legenden. */
const dot = color => el("span", { class:"dot", style:`background:${color}` });

/** Baut die beiden Auto-Karten mit allen Eingabefeldern neu auf. */
function buildCars() {
  const host = $("#cars");
  host.textContent = "";
  state.cars.forEach((car, i) => {
    // Baut ein Eingabefeld. Jede Eingabe landet sofort in state und loest eine neue Rechnung aus
    const field = ([key,label,types]) => {
      const input = el("input", { "data-c":key, inputmode:"decimal" });
      input.value = car[key];
      input.addEventListener("input", () => { car[key] = input.value; update(); });
      const node = el("label", {}, Array.isArray(label) ? label[i] : label, input);
      // Merkt sich die passenden Antriebe, showFields() blendet danach ein und aus
      node.dataset.types = types.join(" ");
      return node;
    };
    const name = el("input", { maxlength:"30" });
    name.value = car.name;
    name.addEventListener("input", () => { car.name = name.value; update(); });
    const type = el("select");
    for (const [k,v] of Object.entries(TYPES)) type.append(el("option", { value:k }, v));
    type.value = car.type;
    type.addEventListener("change", () => { car.type = type.value; showFields(); update(); });

    const group = g => el("div", { class:"fields" }, ...CAR_FIELDS.filter(f => f[3] === g).map(field));
    const main = group("main");
    main.prepend(el("label", {}, "Name", name), el("label", {}, "Antrieb", type));
    host.append(el("section", { class:"card" },
      el("h2", {}, dot(carColor(i)), i ? "Auto B: zum Vergleich" : "Auto A: das jetzige"),
      main,
      el("details", {}, el("summary", {}, "Kfz-Steuer"), group("tax")),
      el("details", {}, el("summary", {}, "Werkstatt, Wertverlust, Einmalkosten"), group("more"))
    ));
  });
  showFields();
}
/** Blendet die Felder aus, die zum gewaehlten Antrieb nicht passen. */
function showFields() {
  document.querySelectorAll("#cars > section").forEach((sec,i) => {
    sec.querySelectorAll("[data-types]").forEach(l => {
      l.hidden = !l.dataset.types.split(" ").includes(state.cars[i].type);
    });
  });
}

const tip = $("#tip");
/** Zeigt den Tooltip neben dem Zeiger, ohne aus dem Bild zu ragen. @param {PointerEvent} e @param {string} text */
function showTip(e, text) {
  tip.textContent = text; tip.style.display = "block";
  const w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = clamp(e.clientX + 12, 8, innerWidth - w - 8) + "px";
  tip.style.top = Math.max(8, e.clientY - h - 12) + "px";
}
/** Versteckt den Tooltip. */
const hideTip = () => { tip.style.display = "none"; };
addEventListener("scroll", hideTip, { passive:true });

/** Zeichnet die gestapelten Balken: Kosten pro Jahr je Posten. @param {SimResult[]} results */
function drawBars(results) {
  const host = $("#bars"); host.textContent = "";
  // Breite passend zum Bildschirm; right = Platz fuer den Betrag rechts, rowH = Hoehe je Auto
  const W = host.clientWidth || 600, right = 76, rowH = 58;
  const max = Math.max(1, ...results.map(r => r.annual));
  const root = svg("svg", { viewBox:`0 0 ${W} ${rowH*2}`, height:rowH*2, role:"img", "aria-label":"Jährliche Kosten nach Posten, Werte in der Tabelle darunter" });
  results.forEach((r,i) => {
    const y = i * rowH;
    root.append(svg("text", { x:0, y:y+13, class:"strong" }, carName(i)));
    let x = 0;
    // Durchschnitt pro Jahr je Posten, Posten unter 50 Cent weglassen
    const parts = CATS.map(([k,label,col]) => ({ label, col, v: r.path[r.years].costs[k] / r.years })).filter(p => p.v > 0.5);
    parts.forEach((p,j) => {
      const w = p.v / max * (W - right);
      // 2px Luecke zwischen den Abschnitten; rr = runde Ecken nur am letzten Abschnitt
      const gap = j < parts.length - 1 ? 2 : 0, x0 = x, x1 = x + Math.max(1, w - gap);
      const rr = j === parts.length - 1 ? Math.min(4, x1 - x0) : 0;
      const path = svg("path", { d:`M${x0},${y+21}H${x1-rr}q${rr},0 ${rr},${rr}V${y+45-rr}q0,${rr} ${-rr},${rr}H${x0}Z`, fill:`var(${p.col})` });
      const text = `${carName(i)}\n${p.label}: ${eur(p.v)} pro Jahr`;
      path.addEventListener("pointermove", e => showTip(e, text));
      path.addEventListener("pointerdown", e => showTip(e, text));
      path.addEventListener("pointerleave", hideTip);
      root.append(path);
      x += w;
    });
    root.append(svg("text", { x:x+7, y:y+38, class:"strong" }, eur(r.annual)));
  });
  host.append(root);
}

/** Runder Abstand der Gitterlinien (1, 2, 2,5 oder 5 * 10^n) fuer etwa vier Linien bis max. @param {number} max @returns {number} */
function niceStep(max) {
  const raw = max / 4, p = Math.pow(10, Math.floor(Math.log10(raw)));
  return [1,2,2.5,5,10].map(m => m * p).find(s => s >= raw);
}

/** Zeichnet das Liniendiagramm der aufsummierten Kosten, mit Tooltip je Jahr. @param {SimResult[]} results */
function drawLine(results) {
  const host = $("#line"); host.textContent = "";
  // Groesse und Raender (links, rechts, oben, unten) fuer die Achsenbeschriftung
  const W = host.clientWidth || 600, H = 260, L = 56, R = 12, T = 10, B = 40;
  const N = results[0].years;
  const max = Math.max(1, ...results.flatMap(r => r.path.map(p => p.total)));
  const step = niceStep(max), top = Math.ceil(max / step) * step;
  // Umrechnung in Bildpunkte: X fuer Jahre, Y fuer Euro (in SVG zeigt y nach unten, daher 1 - ...)
  const X = t => L + t / N * (W - L - R), Y = v => T + (1 - v / top) * (H - T - B);
  const root = svg("svg", { viewBox:`0 0 ${W} ${H}`, height:H, role:"img", "aria-label":"Aufsummierte Kosten je Auto über die Jahre" });
  for (let v = 0; v <= top + 1e-6; v += step) {
    root.append(svg("line", { x1:L, x2:W-R, y1:Y(v), y2:Y(v), stroke: v ? "var(--grid)" : "var(--axis)" }));
    root.append(svg("text", { x:L-7, y:Y(v)+4, "text-anchor":"end" }, v.toLocaleString("de-DE")));
  }
  // Hoechstens etwa acht Jahreszahlen, damit sie sich nicht ueberlappen
  const every = Math.ceil(N / 8);
  for (let t = 0; t <= N; t += every) root.append(svg("text", { x:X(t), y:H-22, "text-anchor":"middle" }, String(t)));
  root.append(svg("text", { x:(L+W-R)/2, y:H-4, "text-anchor":"middle" }, "Jahre ab heute (Kosten in €)"));
  results.forEach((r,i) => {
    root.append(svg("polyline", { points:r.path.map(p => `${X(p.t)},${Y(p.total)}`).join(" "), fill:"none",
      stroke:carColor(i), "stroke-width":2, "stroke-linejoin":"round" }));
    r.path.forEach(p => root.append(svg("circle", { cx:X(p.t), cy:Y(p.total), r:4, fill:carColor(i), stroke:"var(--surface)", "stroke-width":2 })));
  });
  // cross = senkrechte Hilfslinie, hit = unsichtbare Flaeche, die Maus und Finger abfaengt
  const cross = svg("line", { y1:T, y2:H-B, stroke:"var(--axis)", visibility:"hidden" });
  const hit = svg("rect", { x:L-10, y:T, width:W-L-R+20, height:H-T-B, fill:"transparent" });
  const move = e => {
    const box = root.getBoundingClientRect();
    // Zeigerposition in Diagramm-Koordinaten umrechnen und zum naechsten Jahr runden
    const px = (e.clientX - box.left) * W / box.width;
    const t = clamp(Math.round((px - L) / (W - L - R) * N), 0, N);
    cross.setAttribute("x1", X(t)); cross.setAttribute("x2", X(t)); cross.setAttribute("visibility","visible");
    showTip(e, `Nach ${t} ${t === 1 ? "Jahr" : "Jahren"}\n` + results.map((r,i) => `${carName(i)}: ${eur(r.path[t].total)}`).join("\n"));
  };
  hit.addEventListener("pointermove", move);
  hit.addEventListener("pointerdown", move);
  hit.addEventListener("pointerleave", () => { cross.setAttribute("visibility","hidden"); hideTip(); });
  root.append(cross, hit);
  host.append(root);
}

/** Fuellt die Tabelle "Alle Werte". @param {SimResult[]} results */
function drawTable(results) {
  const t = $("#table"); t.textContent = "";
  const N = results[0].years;
  const row = (cells, cls, tag="td") => el("tr", cls ? { class:cls } : {}, ...cells.map(c => el(tag, {}, c)));
  t.append(row(["Pro Jahr", carName(0), carName(1)], "", "th"));
  CATS.forEach(([k,label]) => t.append(row([label, ...results.map(r => eur(r.path[N].costs[k] / N))])));
  t.append(row(["Summe pro Jahr", ...results.map(r => eur(r.annual))], "sum"));
  t.append(row([`Summe über ${N} J.`, ...results.map(r => eur(r.total))], "sum"));
  t.append(row(["Kosten pro km", ...results.map(r => {
    const km = num(state.general.km);
    return km > 0 ? (r.annual / km).toLocaleString("de-DE",{ minimumFractionDigits:2, maximumFractionDigits:2 }) + " €" : "–";
  })]));
  t.append(row([`Restwert nach ${N} J.`, ...results.map(r => eur(r.residual))]));
}

/** Sammelt Hinweise auf fehlende oder unplausible Eingaben. @returns {string} Leer, wenn alles passt */
function warnings() {
  const out = [];
  if (num(state.general.km) <= 0) out.push("Kilometer pro Jahr fehlen.");
  state.cars.forEach((c,i) => {
    const miss = [];
    if (c.type !== "ev" && num(c.cons) <= 0) miss.push("Verbrauch");
    if ((c.type === "ev" || c.type === "phev") && num(c.kwh) <= 0) miss.push("Stromverbrauch");
    if (num(c.price) <= 0) miss.push(i ? "Kaufpreis" : "Verkaufswert");
    if (num(c.insurance) <= 0) miss.push("Versicherung");
    if (String(c.taxOverride).trim() === "") {
      if (num(c.regYear) < 2010) miss.push("Steuer laut Bescheid (Erstzulassung vor 2010)");
      else if (c.type !== "ev" && (num(c.ccm) <= 0 || num(c.co2) <= 0)) miss.push("Hubraum oder CO₂");
    }
    if (miss.length) out.push(`${carName(i)}: ${miss.join(", ")} prüfen.`);
  });
  return out.join(" ");
}

/**
 * Rechnet alles neu und aktualisiert die Anzeige: Ergebnis, Bandbreite, Kacheln, Diagramme,
 * Tabelle und Regler. Speichert danach die Eingaben. Laeuft bei jeder Eingabe.
 */
function update() {
  // Regler "Spritpreis" wirkt nur auf die Anzeige, nicht auf die gespeicherten Preise
  const delta = num($("#fuelSlider").value) / 100;
  const g = { ...state.general, petrol: num(state.general.petrol) + delta, diesel: num(state.general.diesel) + delta };
  const results = state.cars.map(c => simulate(c, g));
  const [a,b] = results, N = a.years;
  const diff = b.annual - a.annual;

  $("#warn").textContent = warnings();
  $("#warn").style.display = $("#warn").textContent ? "block" : "none";

  // Unter 12 Euro im Jahr (1 Euro im Monat) gilt als gleich teuer
  const verdict = Math.abs(diff) < 12 ? "Beide kosten praktisch gleich viel."
    : `${carName(1)} ist ${eur(Math.abs(diff))} pro Jahr ${diff < 0 ? "günstiger" : "teurer"} als ${carName(0)}.`;
  $("#headline").textContent = verdict;

  const bm = clamp(num(state.general.bandMaint),0,100) / 100, bd = Math.max(0, num(state.general.bandDepr));
  // Bandbreite: lo = guenstigster Fall fuer B und schlechtester fuer A, hi = umgekehrt
  const good = { maint:-bm, depr:-bd }, bad = { maint:bm, depr:bd };
  const lo = simulate(state.cars[1], g, good).annual - simulate(state.cars[0], g, bad).annual;
  const hi = simulate(state.cars[1], g, bad).annual - simulate(state.cars[0], g, good).annual;
  const word = x => `${eur(Math.abs(x))} ${x < 0 ? "günstiger" : "teurer"}`;
  $("#band").textContent = `Bandbreite bei unsicheren Werkstattkosten und Restwerten: ${carName(1)} zwischen ${word(lo)} und ${word(hi)} pro Jahr.`
    + (lo < 0 && hi > 0 ? " Das Ergebnis ist also nicht eindeutig." : "");

  const tiles = $("#tiles"); tiles.textContent = "";
  results.forEach((r,i) => tiles.append(el("div", { class:"tile" },
    el("span", {}, dot(carColor(i)), carName(i)), el("b", {}, eur(r.annual / 12)), el("span", {}, "pro Monat"))));

  const be = breakEven(a,b);
  $("#breakeven").textContent = be
    ? `Ab etwa ${be.year.toLocaleString("de-DE",{ maximumFractionDigits:1 })} Jahren liegt ${carName(be.cheaper)} insgesamt vorn.`
    : Math.abs(b.total - a.total) < 1 ? "Kein Unterschied über den Zeitraum."
    : `${carName(b.total < a.total ? 1 : 0)} ist über die gesamten ${N} Jahre günstiger.`;

  $("#barLegend").replaceChildren(...CATS.map(([,label,col]) => el("span", {}, dot(`var(${col})`), label)));
  $("#lineLegend").replaceChildren(...[0,1].map(i => el("span", {}, dot(carColor(i)), carName(i))));
  drawBars(results); drawLine(results); drawTable(results);

  $("#kmLabel").textContent = `${num(state.general.km).toLocaleString("de-DE")} km pro Jahr`;
  $("#kmSlider").value = num(state.general.km);
  $("#fuelLabel").textContent = delta === 0 ? "Spritpreis: wie eingetragen"
    : `Spritpreis: ${delta > 0 ? "+" : "−"}${Math.round(Math.abs(delta)*100)} ct je Liter`;
  $("#sticky").textContent = Math.abs(diff) < 12 ? "Praktisch gleich teuer"
    : `${carName(1)}: ${eur(Math.abs(diff))}/Jahr ${diff < 0 ? "günstiger" : "teurer"} ›`;
  save();
}

/** Uebertraegt die allgemeinen Eingaben aus dem Zustand in die Felder. */
function fillGeneral() {
  document.querySelectorAll("[data-g]").forEach(i => { i.value = state.general[i.dataset.g]; });
}
document.querySelectorAll("[data-g]").forEach(i =>
  i.addEventListener("input", () => { state.general[i.dataset.g] = i.value; update(); }));
$("#kmSlider").addEventListener("input", e => {
  state.general.km = e.target.value; $('[data-g="km"]').value = e.target.value; update();
});
$("#fuelSlider").addEventListener("input", update);
$("#sticky").addEventListener("click", () => $("#results").scrollIntoView({ behavior:"smooth" }));
$("#reset").addEventListener("click", () => {
  if (!confirm("Alle Eingaben durch die Beispielwerte ersetzen?")) return;
  state = clone(DEFAULTS); $("#fuelSlider").value = 0; fillGeneral(); buildCars(); update();
});
$("#export").addEventListener("click", exportFile);
// Der Knopf oeffnet die versteckte Dateiauswahl
$("#import").addEventListener("click", () => $("#importFile").click());
// Auswahl danach leeren, sonst loest dieselbe Datei beim zweiten Mal kein "change" aus
$("#importFile").addEventListener("change", e => { importFile(e.target.files[0]); e.target.value = ""; });
// Diagramme haengen von der Breite ab: neu zeichnen, sobald die Groesse 150 ms stabil ist
let resizeTimer;
addEventListener("resize", () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(update, 150); });

// Start: Felder fuellen, Auto-Karten bauen, erste Rechnung anzeigen
fillGeneral(); buildCars(); update();
