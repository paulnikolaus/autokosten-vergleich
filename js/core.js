/* Rechenkern ohne DOM: Startwerte, Kfz-Steuer, Kosten über die Jahre, Prüfen geladener Daten */
"use strict";
const START_YEAR = 2027;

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

const TYPES = { petrol:"Benzin", diesel:"Diesel", hybrid:"Hybrid (Benzin)", phev:"Plug-in-Hybrid (Benzin)", ev:"Elektro" };

const CATS = [
  ["loss","Wertverlust und Anschaffung","--s1"],
  ["energy","Sprit und Strom","--s2"],
  ["insurance","Versicherung","--s3"],
  ["service","Werkstatt, Reifen, HU","--s4"],
  ["tax","Kfz-Steuer","--s5"],
  ["interest","Zinsen","--s6"]
];

/* ---------- Rechenkern (ohne DOM) ---------- */
function num(v) {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  let s = String(v ?? "").trim().replace(/\s/g,"");
  if (s.includes(",")) s = s.replace(/\./g,"").replace(",",".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g,"");
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}
const clamp = (x,lo,hi) => Math.min(hi, Math.max(lo,x));

function co2Tax(co2, regYear) {
  if (regYear >= 2021) {
    const steps = [[95,115,2.0],[115,135,2.2],[135,155,2.5],[155,175,2.9],[175,195,3.4],[195,Infinity,4.0]];
    return steps.reduce((sum,[lo,hi,rate]) => sum + Math.max(0, Math.min(co2,hi) - lo) * rate, 0);
  }
  const free = regYear >= 2014 ? 95 : regYear >= 2012 ? 110 : 120;
  return Math.max(0, co2 - free) * 2;
}

function evWeightTax(kg) {
  let sum = 0;
  for (let upper = 200; upper < kg + 200; upper += 200) {
    sum += upper <= 2000 ? 11.25 : upper <= 3000 ? 12.02 : 12.78;
  }
  return Math.floor(sum * 0.5);
}

// Kfz-Steuer in € für ein Kalenderjahr
function carTax(car, year) {
  if (String(car.taxOverride ?? "").trim() !== "") return Math.max(0, num(car.taxOverride));
  const reg = num(car.regYear);
  if (car.type === "ev") {
    const full = evWeightTax(Math.max(0, num(car.weight)));
    if (reg > 2030) return full;
    const exemptEnd = Math.min(reg + 10, 2036);
    return full * clamp(year + 1 - exemptEnd, 0, 1);
  }
  const perHundred = car.type === "diesel" ? 9.5 : 2;
  return Math.floor(Math.ceil(Math.max(0,num(car.ccm)) / 100) * perHundred + co2Tax(num(car.co2), reg));
}

function energyPerYear(car, g) {
  const km = Math.max(0, num(g.km));
  const home = clamp(num(g.homeShare),0,100) / 100;
  const elPrice = home * num(g.elHome) + (1 - home) * num(g.elPublic);
  const fuelPrice = car.type === "diesel" ? num(g.diesel) : num(g.petrol);
  const share = car.type === "ev" ? 1 : car.type === "phev" ? clamp(num(car.eShare),0,100) / 100 : 0;
  return km / 100 * (share * num(car.kwh) * elPrice + (1 - share) * num(car.cons) * fuelPrice);
}

// Aufsummierte Kosten je Posten für t = 0..N
function simulate(car, g, shift = {}) {
  const years = clamp(Math.round(num(g.years)) || 1, 1, 20);
  const price = Math.max(0, num(car.price));
  const markup = clamp(num(car.markup), 0, price);
  const oneoff = Math.max(0, num(car.oneoff));
  const v0 = price - markup;
  const d = clamp(num(car.depr) + (shift.depr || 0), 0, 60) / 100;
  const r = Math.max(0, num(g.interest)) / 100;
  const maint = Math.max(0, num(car.maint)) * (1 + (shift.maint || 0));
  const service = maint + Math.max(0,num(car.tyres)) + Math.max(0,num(car.other));
  const run = { energy:0, insurance:0, service:0, tax:0, interest:0 };
  const path = [];
  for (let t = 0; t <= years; t++) {
    if (t > 0) {
      run.energy += energyPerYear(car, g);
      run.insurance += Math.max(0, num(car.insurance));
      run.service += service;
      run.tax += carTax(car, START_YEAR + t - 1);
      run.interest += r * v0 * Math.pow(1 - d, t - 1);
    }
    const cat = { loss: oneoff + price - v0 * Math.pow(1 - d, t), ...run };
    path.push({ t, cat, total: CATS.reduce((s,[k]) => s + cat[k], 0) });
  }
  const end = path[years];
  return { years, path, total: end.total, annual: end.total / years,
           residual: v0 * Math.pow(1 - d, years) };
}

function breakEven(a, b) {
  const diff = a.path.map((p,i) => b.path[i].total - p.total);
  let prev = null;
  for (let t = 0; t < diff.length; t++) {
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
const clone = o => JSON.parse(JSON.stringify(o));

// Gespeicherte oder importierte Daten auf bekannte Felder und Textwerte beschränken
function merge(saved) {
  const s = clone(DEFAULTS);
  const take = (target, src) => {
    if (!src || typeof src !== "object") return;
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

// Für Tests mit Node, im Browser ohne Wirkung
if (typeof module !== "undefined") {
  module.exports = { START_YEAR, DEFAULTS, TYPES, CATS, num, clamp, co2Tax, evWeightTax, carTax,
                     energyPerYear, simulate, breakEven, clone, merge };
}
