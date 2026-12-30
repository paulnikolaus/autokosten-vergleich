/* Rechenkern ohne DOM: Startwerte, Kfz-Steuer, Kosten ueber die Jahre, Pruefen geladener Daten */
"use strict";

/**
 * Eingaben zur Nutzung, gelten fuer beide Autos. Alle Werte sind Text wie im Eingabefeld (z. B. "1,95").
 * @typedef {Object} General
 * @property {string} km         Kilometer pro Jahr
 * @property {string} years      Betrachtungszeitraum in Jahren (1-20)
 * @property {string} petrol     Super E10 in Euro/Liter (auch fuer Hybride)
 * @property {string} diesel     Diesel in Euro/Liter
 * @property {string} elHome     Strom zu Hause in Euro/kWh
 * @property {string} elPublic   Strom oeffentlich in Euro/kWh
 * @property {string} homeShare  Anteil Laden zu Hause in %
 * @property {string} interest   Zins auf das im Auto gebundene Geld in % p. a.
 * @property {string} bandMaint  Unsicherheit Werkstattkosten in +/- %
 * @property {string} bandDepr   Unsicherheit Wertverlust in +/- Prozentpunkten
 */

/**
 * Eingaben zu einem Auto, ebenfalls als Text.
 * @typedef {Object} Car
 * @property {string} name        Anzeigename (hoechstens 30 Zeichen)
 * @property {string} type        Antrieb, ein Schluessel aus {@link TYPES}
 * @property {string} cons        Verbrauch in l/100 km
 * @property {string} kwh         Stromverbrauch in kWh/100 km (Elektro, Plug-in-Hybrid)
 * @property {string} eShare      Anteil elektrisch gefahren in % (Plug-in-Hybrid)
 * @property {string} price       Kaufpreis bzw. heutiger Verkaufswert in Euro
 * @property {string} markup      Sofortiger Wertverlust nach dem Kauf in Euro (Haendlerabschlag)
 * @property {string} oneoff      Einmalige Kosten wie Zulassung in Euro
 * @property {string} depr        Wertverlust in % pro Jahr
 * @property {string} insurance   Versicherung in Euro/Jahr
 * @property {string} maint       Wartung und Reparaturen in Euro/Jahr
 * @property {string} tyres       Reifen in Euro/Jahr
 * @property {string} other       HU und Sonstiges in Euro/Jahr
 * @property {string} regYear     Jahr der Erstzulassung
 * @property {string} ccm         Hubraum in cm3
 * @property {string} co2         CO2-Ausstoss in g/km
 * @property {string} weight      Zulaessige Gesamtmasse in kg (Elektro)
 * @property {string} taxOverride Kfz-Steuer laut Bescheid in Euro/Jahr; leer = berechnen
 */

/**
 * Stand nach t Jahren.
 * @typedef {Object} PathPoint
 * @property {number} t      Jahre ab Start (0 = Kaufzeitpunkt)
 * @property {Object<string, number>} costs  Aufsummierte Kosten je Posten aus {@link CATS} in Euro
 * @property {number} total  Summe aller Posten in Euro
 */

/**
 * Ergebnis von {@link simulate}.
 * @typedef {Object} SimResult
 * @property {number} years       Betrachtete Jahre
 * @property {PathPoint[]} path   Stand fuer t = 0 ... years
 * @property {number} total       Gesamtkosten ueber den Zeitraum in Euro
 * @property {number} annual      Durchschnittliche Kosten pro Jahr in Euro
 * @property {number} residual    Restwert am Ende in Euro
 */

/** Erstes Kalenderjahr der Rechnung. Wichtig fuer die Kfz-Steuer von E-Autos. */
const START_YEAR = 2027;

/** Beispielwerte beim ersten Aufruf und nach "Zuruecksetzen": `general` vom Typ {@link General}, `cars` zwei {@link Car}. */
const DEFAULTS = {
  general: { km:"15000", years:"6", petrol:"1,95", diesel:"2,20", elHome:"0,35", elPublic:"0,60",
             homeShare:"70", interest:"2", bandMaint:"30", bandDepr:"2" },
  cars: [
    { name:"Mein Auto", type:"diesel", cons:"5,8", kwh:"18", eShare:"50", price:"9000", markup:"0", oneoff:"0", depr:"8",
      insurance:"600", maint:"900", tyres:"150", other:"100", regYear:"2016", ccm:"1995", co2:"120", weight:"2000", taxOverride:"" },
    { name:"Vergleichsauto", type:"hybrid", cons:"5,0", kwh:"18", eShare:"50", price:"21000", markup:"1500", oneoff:"200", depr:"8",
      insurance:"700", maint:"550", tyres:"150", other:"100", regYear:"2022", ccm:"1798", co2:"105", weight:"2000", taxOverride:"" }
  ]
};

/** Antriebsarten: Schluessel -> Anzeigename. */
const TYPES = { petrol:"Benzin", diesel:"Diesel", hybrid:"Hybrid (Benzin)", phev:"Plug-in-Hybrid (Benzin)", ev:"Elektro" };

/** Kostenposten als [Schluessel, Anzeigename, CSS-Farbvariable]. Die Reihenfolge gilt auch fuer Diagramm und Tabelle. */
const CATS = [
  ["loss","Wertverlust und Anschaffung","--s1"],
  ["energy","Sprit und Strom","--s2"],
  ["insurance","Versicherung","--s3"],
  ["service","Werkstatt, Reifen, HU","--s4"],
  ["tax","Kfz-Steuer","--s5"],
  ["interest","Zinsen","--s6"]
];

/* ---------- Rechenkern (ohne DOM) ---------- */
/**
 * Liest eine Zahl aus einer Eingabe in deutscher Schreibweise.
 * Versteht "1,95", "1.234,5", "15.000" und "15000". Leeres oder Unlesbares ergibt 0.
 * @param {string|number|null|undefined} v
 * @returns {number}
 */
function num(v) {
  if (typeof v !== "number") {
    let s = String(v ?? "").replace(/\s/g, "");
    // Deutsche Schreibweise: enthaelt ein Komma ("1.234,5") oder Punkte nur vor Dreiergruppen ("15.000").
    // Dann Tausenderpunkte entfernen und das Komma zum Dezimalpunkt machen. "1.95" bleibt, wie es ist.
    if (s.includes(",") || /^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
    v = Number(s);
  }
  // Unlesbares (NaN) oder Unendliches zaehlt als 0
  return Number.isFinite(v) ? v : 0;
}
/**
 * Liest eine Zahl wie {@link num}, negative Eingaben zaehlen als 0.
 * @param {string|number|null|undefined} v
 * @returns {number}
 */
const positive = v => Math.max(0, num(v));
/**
 * Begrenzt x auf den Bereich lo ... hi.
 * @param {number} x @param {number} lo @param {number} hi
 * @returns {number}
 */
const clamp = (x,lo,hi) => Math.min(hi, Math.max(lo,x));

/**
 * CO2-Anteil der Kfz-Steuer nach Paragraf 9 KraftStG (ohne Rundung).
 * Ab Erstzulassung 2021 gestaffelt von 2,00 bis 4,00 Euro je g ueber 95 g/km,
 * davor 2 Euro je g ueber einem Freibetrag von 95, 110 oder 120 g/km.
 * @param {number} co2      CO2-Ausstoss in g/km
 * @param {number} regYear  Jahr der Erstzulassung (ab 2010)
 * @returns {number} Betrag in Euro/Jahr
 */
function co2Tax(co2, regYear) {
  if (regYear >= 2021) {
    // Stufen als [ab g, bis g, Euro je g]; jede Stufe zaehlt nur den Teil von co2, der in ihr liegt
    const steps = [[95,115,2.0],[115,135,2.2],[135,155,2.5],[155,175,2.9],[175,195,3.4],[195,Infinity,4.0]];
    return steps.reduce((sum,[lo,hi,rate]) => sum + Math.max(0, Math.min(co2,hi) - lo) * rate, 0);
  }
  const free = regYear >= 2014 ? 95 : regYear >= 2012 ? 110 : 120;
  return Math.max(0, co2 - free) * 2;
}

/**
 * Kfz-Steuer eines E-Autos nach Gewicht: halber Gewichtstarif,
 * je angefangene 200 kg 11,25 Euro (bis 2 t), 12,02 Euro (bis 3 t), 12,78 Euro (darueber).
 * @param {number} kg  Zulaessige Gesamtmasse
 * @returns {number} Betrag in Euro/Jahr, abgerundet
 */
function evWeightTax(kg) {
  let sum = 0;
  // Ein Durchlauf je angefangene 200 kg, upper ist die Obergrenze des Schritts
  for (let upper = 200; upper < kg + 200; upper += 200) {
    sum += upper <= 2000 ? 11.25 : upper <= 3000 ? 12.02 : 12.78;
  }
  return Math.floor(sum * 0.5);
}

/**
 * Kfz-Steuer eines Autos fuer ein Kalenderjahr.
 * Ein Betrag laut Bescheid hat Vorrang. E-Autos mit Erstzulassung bis 2030 sind zehn Jahre,
 * laengstens bis Ende 2035, befreit. Verbrenner: Hubraum-Sockel (Benzin 2 Euro, Diesel 9,50 Euro je
 * angefangene 100 cm3) plus CO2-Anteil.
 * @param {Car} car
 * @param {number} year  Kalenderjahr, z. B. 2027
 * @returns {number} Betrag in Euro
 */
function carTax(car, year) {
  // Betrag laut Bescheid hat Vorrang, auch eine eingetragene 0
  if (String(car.taxOverride ?? "").trim() !== "") return positive(car.taxOverride);
  const reg = num(car.regYear);

  if (car.type === "ev") {
    const full = evWeightTax(positive(car.weight));
    // Befreit sind nur E-Autos mit Erstzulassung bis 2030
    if (reg > 2030) return full;
    // Erstes Jahr mit Steuer: nach zehn Jahren, spaetestens 2036 (Befreiung endet am 31.12.2035)
    const firstTaxYear = Math.min(reg + 10, 2036);
    return year >= firstTaxYear ? full : 0;
  }

  // Sockel je angefangene 100 cm3 (Math.ceil): Diesel 9,50 Euro, Benzin und Hybride 2 Euro
  const perHundred = car.type === "diesel" ? 9.5 : 2;
  const base = Math.ceil(positive(car.ccm) / 100) * perHundred;
  // Sockel plus CO2-Anteil, auf volle Euro abgerundet
  return Math.floor(base + co2Tax(num(car.co2), reg));
}

/**
 * Kosten fuer Sprit und Strom in einem Jahr.
 * Plug-in-Hybride fahren den Anteil `eShare` elektrisch, den Rest mit Benzin.
 * Der Strompreis mischt Laden zu Hause und oeffentlich nach `homeShare`.
 * @param {Car} car
 * @param {General} g
 * @returns {number} Betrag in Euro/Jahr
 */
function energyPerYear(car, g) {
  const km = positive(g.km);

  // Strompreis: Mittelwert aus zu Hause und oeffentlich, gewichtet nach dem Anteil Laden zu Hause (0 bis 1)
  const home = clamp(num(g.homeShare), 0, 100) / 100;
  const elPrice = home * num(g.elHome) + (1 - home) * num(g.elPublic);
  // Hybride und Plug-in-Hybride tanken Benzin
  const fuelPrice = car.type === "diesel" ? num(g.diesel) : num(g.petrol);

  // Elektrisch gefahrener Anteil: E-Auto 1, Plug-in laut Eingabe, sonst 0
  const share = car.type === "ev" ? 1 : car.type === "phev" ? clamp(num(car.eShare), 0, 100) / 100 : 0;

  // Kosten je 100 km, weil auch der Verbrauch je 100 km angegeben ist
  const electricPer100 = share * num(car.kwh) * elPrice;
  const fuelPer100 = (1 - share) * num(car.cons) * fuelPrice;
  return km / 100 * (electricPer100 + fuelPer100);
}

/**
 * Rechnet die aufsummierten Kosten eines Autos Jahr fuer Jahr durch.
 * Restwert(t) = (Preis - Abschlag) * (1 - Wertverlust)^t. Zinsen fallen auf den Restwert
 * des jeweiligen Vorjahres an. Preise bleiben ueber den Zeitraum gleich.
 * @param {Car} car
 * @param {General} g
 * @param {{maint?: number, depr?: number}} [shift]  Fuer die Bandbreite: Werkstatt als Anteil
 *   (0,3 = +30 %), Wertverlust in Prozentpunkten
 * @returns {SimResult}
 */
function simulate(car, g, shift = {}) {
  // 1. Eingaben lesen (Prozentwerte als Anteil: 8 % = 0.08)
  const years = clamp(Math.round(num(g.years)) || 1, 1, 20);
  const price = positive(car.price);
  const markup = clamp(num(car.markup), 0, price);
  const lossRate = clamp(num(car.depr) + (shift.depr || 0), 0, 60) / 100;
  const interestRate = positive(g.interest) / 100;
  const maint = positive(car.maint) * (1 + (shift.maint || 0));

  // Restwert nach t Jahren: startet beim Wert direkt nach dem Kauf und sinkt jedes Jahr um lossRate
  const residual = t => (price - markup) * Math.pow(1 - lossRate, t);

  // 2. Stand am Kauftag: bisherige Kosten je Posten
  const costs = { loss: markup + positive(car.oneoff), energy: 0, insurance: 0, service: 0, tax: 0, interest: 0 };

  // Verlauf: ein Eintrag je Jahr, Grundlage fuer Liniendiagramm und breakEven()
  const path = [];
  // Haengt den aktuellen Stand nach t Jahren an den Verlauf an
  const record = t => {
    // Alle Kostenposten zusammenzaehlen; [key] nimmt aus jedem CATS-Eintrag nur den Schluessel, z. B. "loss"
    let total = 0;
    for (const [key] of CATS) total += costs[key];
    // { ...costs } speichert eine Kopie, weil costs in den naechsten Jahren weiter waechst
    path.push({ t, costs: { ...costs }, total });
  };
  // Erster Eintrag: der Kauftag, noch ohne laufende Kosten
  record(0);

  // 3. Jahr fuer Jahr die Kosten dazuzaehlen
  for (let t = 1; t <= years; t++) {
    costs.energy += energyPerYear(car, g);
    costs.insurance += positive(car.insurance);
    costs.service += maint + positive(car.tyres) + positive(car.other);
    costs.tax += carTax(car, START_YEAR + t - 1);
    // Zinsen auf den Restwert zu Jahresbeginn
    costs.interest += residual(t - 1) * interestRate;
    // Wertverlust in diesem Jahr: Restwert vorher minus nachher
    costs.loss += residual(t - 1) - residual(t);
    record(t);
  }

  // 4. Ergebnis: Summe, Durchschnitt pro Jahr und Restwert am Ende
  const total = path[years].total;
  return { years, path, total, annual: total / years, residual: residual(years) };
}

/**
 * Findet den Zeitpunkt, ab dem das andere Auto insgesamt guenstiger wird.
 * Zwischen zwei Jahren wird linear interpoliert.
 * @param {SimResult} a  Ergebnis Auto A
 * @param {SimResult} b  Ergebnis Auto B
 * @returns {{year: number, cheaper: 0|1} | null}  Jahre ab Start und Index des Autos, das danach vorn
 *   liegt, oder null, wenn sich die Linien nicht kreuzen
 */
function breakEven(a, b) {
  // Positiv: B war bis dahin teurer. prev = letztes Jahr mit echtem Unterschied
  const diff = a.path.map((p,i) => b.path[i].total - p.total);
  let prev = null;
  for (let t = 0; t < diff.length; t++) {
    // Gleichstand (unter einem halben Cent) ueberspringen
    if (Math.abs(diff[t]) < 0.005) continue;
    if (prev !== null && Math.sign(diff[t]) !== Math.sign(diff[prev])) {
      // lineare Interpolation im Jahr des Vorzeichenwechsels
      const before = diff[t-1];
      return { year: (t - 1) + before / (before - diff[t]), cheaper: diff[t] < 0 ? 1 : 0 };
    }
    prev = t;
  }
  return null;
}

/** Tiefe Kopie eines einfachen Objekts (nur JSON-faehige Werte). */
const clone = o => JSON.parse(JSON.stringify(o));

/**
 * Macht aus gespeicherten oder importierten Daten einen sicheren Zustand.
 * Grundlage sind die {@link DEFAULTS}. Uebernommen werden nur bekannte Felder mit Text- oder
 * Zahlwerten, gekuerzt auf 40 Zeichen (Namen auf 30). Ein unbekannter Antrieb wird zu Benzin.
 * @param {*} saved  Beliebige Daten, z. B. aus JSON.parse
 * @returns {{general: General, cars: Car[]}}
 */
function merge(saved) {
  const s = clone(DEFAULTS);
  const take = (target, src) => {
    if (!src || typeof src !== "object") return;
    // Schleife ueber die bekannten Felder, nicht ueber die fremden Daten: Unbekanntes faellt so weg
    for (const k of Object.keys(target)) {
      const v = src[k];
      if (typeof v === "string" || (typeof v === "number" && Number.isFinite(v))) target[k] = String(v).slice(0, 40);
    }
  };
  if (saved && typeof saved === "object") {
    take(s.general, saved.general);
    s.cars.forEach((c,i) => take(c, Array.isArray(saved.cars) ? saved.cars[i] : null));
  }
  s.cars.forEach(c => { if (!TYPES[c.type]) c.type = "petrol"; c.name = c.name.slice(0, 30); });
  return s;
}

// Fuer Tests mit Node, im Browser ohne Wirkung
if (typeof module !== "undefined") {
  module.exports = { START_YEAR, DEFAULTS, TYPES, CATS, num, positive, clamp, co2Tax, evWeightTax, carTax,
                     energyPerYear, simulate, breakEven, clone, merge };
}
