// The moon card: the moon as it looks now, when it rises and sets, and what is worth looking up for tonight. Its popup has
// the special nights to come (showers, eclipses, the moon next to a planet), the planets of tonight and the next two weeks
// of moons. Everything is worked out here (heavens.js), except "is it clear tonight", which comes from the weather forecast,
// and the orbit of the space station and the forecast of the northern lights, which are fetched (station.js).
import { html, nothing } from "lit";
import { unsafeHTML } from "lit/directives/unsafe-html.js";
import { classMap } from "lit/directives/class-map.js";
import { t, locale, timeOpts } from "./i18n.js";
import { motionOn } from "./motion.js";
import { homeAt } from "./astro.js";
import { pressDir } from "./cards.js";
import { INK, ALIASES } from "./tokens.js";
import { moonNow, moonPass, phaseKey, nextPhase, nightOf, planetIn, special, where, cross, PLANETS } from "./heavens.js";
import { skyLive, passes, aurora } from "./station.js";

const DAY = 864e5, hm = d => new Date(d).toLocaleTimeString(locale(), timeOpts()), cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const dayDiff = d => Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / DAY);
const day = (d, o = { weekday: "short", day: "numeric", month: "short" }) => { const n = dayDiff(d); return n === 0 ? t("vandaag") : n === 1 ? t("morgen") : new Date(d).toLocaleDateString(locale(), { ...o, ...(Math.abs(n) > 300 ? { year: "numeric" } : {}) }); };
const PHASE = () => ({ new: t("Nieuwe maan"), waxcres: t("Wassende sikkel"), first: t("Eerste kwartier"), waxgib: t("Wassende maan"), full: t("Volle maan"), wangib: t("Afnemende maan"), last: t("Laatste kwartier"), wancres: t("Afnemende sikkel") });
const PLANET = () => ({ venus: t("Venus"), jupiter: t("Jupiter"), mars: t("Mars"), saturn: t("Saturnus"), mercury: t("Mercurius"), moon: t("De maan") });
const ABOUT = () => ({ venus: t("de felste van allemaal"), jupiter: t("de grootste planeet"), mars: t("de rode planeet"), saturn: t("de planeet met de ringen"), mercury: t("de kleinste planeet") });
const FULL = () => ({ wolf: t("Wolfsmaan"), snow: t("Sneeuwmaan"), worm: t("Wormmaan"), pink: t("Roze maan"), flower: t("Bloemenmaan"), strawberry: t("Aardbeienmaan"), buck: t("Hertenmaan"), sturgeon: t("Steurmaan"), corn: t("Maïsmaan"), harvest: t("Oogstmaan"), hunter: t("Jagersmaan"), beaver: t("Bevermaan"), cold: t("Koude maan") });
const SHOWER = () => ({ quadrantids: t("Boötiden"), lyrids: t("Lyriden"), etaaquariids: t("Eta-Aquariden"), deltaaquariids: t("Delta-Aquariden"), perseids: t("Perseïden"), orionids: t("Orioniden"), leonids: t("Leoniden"), geminids: t("Geminiden"), ursids: t("Ursiden") });
const DIR = () => [t("noorden"), t("noordoosten"), t("oosten"), t("zuidoosten"), t("zuiden"), t("zuidwesten"), t("westen"), t("noordwesten")];
const dir = az => DIR()[Math.round(az / 45) % 8];
const spot = h => h.alt < 25 ? t("laag in het {dir}", { dir: dir(h.az) }) : h.alt < 50 ? t("halverwege de lucht in het {dir}", { dir: dir(h.az) }) : t("hoog in het {dir}", { dir: dir(h.az) });

/* ---------- the drawings ---------- */
/** the seas of the moon, as parts of its radius: [x, y, rx, ry, turn] */
const SEAS = [[-.3, -.32, .27, .19, -20], [-.05, -.45, .13, .08, 10], [.22, -.34, .17, .12, 30], [.36, -.04, .15, .2, -10], [.5, -.3, .09, .08, 0], [.12, .16, .13, .1, 40], [-.14, .36, .17, .11, -25], [-.5, .04, .13, .26, 8], [-.26, .02, .14, .1, 0]];
const PITS = [[-.08, .7, .075], [-.34, -.02, .05], [.42, .46, .06], [.16, .52, .045], [-.52, .5, .05], [.62, .14, .04], [.02, -.72, .045]];
let NR = 0;
const LUNA = ["#fffdf4", "#ece8da", "#c3c1bb", "#fff", "#39415f", "#2f3652"];   // literal: drawn moon, its lit side, the mask and the side in the dark
/** the moon at a phase (0 new … .5 full … 1), south up on the southern half of the earth */
export function moonSvg(phase, size, south = false) {
  const id = "hcm" + (NR = (NR + 1) % 1e6), c = Math.cos(phase * 2 * Math.PI), rx = (Math.abs(c) * 50).toFixed(2), wax = phase < .5;
  const lit = `<path d="M50 0A50 50 0 0 1 50 100A${rx} 50 0 0 ${c > 0 ? 0 : 1} 50 0Z"${wax ? "" : ' transform="matrix(-1 0 0 1 100 0)"'}/>`;
  const face = SEAS.map(([x, y, a, b, r]) => `<ellipse cx="${50 + x * 50}" cy="${50 + y * 50}" rx="${a * 50}" ry="${b * 50}" transform="rotate(${r} ${50 + x * 50} ${50 + y * 50})"/>`).join("");
  const pits = PITS.map(([x, y, r]) => `<circle cx="${50 + x * 50}" cy="${50 + y * 50}" r="${r * 50}"/>`).join("");
  return html`<span class="mnm" style=${`--s:${size}px`}>${unsafeHTML(`<svg viewBox="-1 -1 102 102" aria-hidden="true"${south ? ' style="transform:rotate(180deg)"' : ""}><defs><radialGradient id="${id}g" cx="42%" cy="38%" r="68%"><stop offset="0" stop-color="${LUNA[0]}"/><stop offset=".7" stop-color="${LUNA[1]}"/><stop offset="1" stop-color="${LUNA[2]}"/></radialGradient><mask id="${id}m" maskUnits="userSpaceOnUse" x="-2" y="-2" width="104" height="104"><g fill="${LUNA[3]}" ${size > 40 ? `filter="url(#${id}b)"` : ""}>${lit}</g></mask><filter id="${id}b" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="1.1"/></filter></defs>
    <circle cx="50" cy="50" r="50" fill="${LUNA[4]}"/><g fill="${LUNA[5]}">${size > 40 ? face : ""}</g>
    <g mask="url(#${id}m)"><circle cx="50" cy="50" r="49.6" fill="url(#${id}g)"/><g fill="#a9a89f" opacity=".62">${face}</g>${size > 40 ? `<g fill="#fffdf6" opacity=".7" stroke="#aaa89e" stroke-width=".7">${pits}</g>` : ""}</g></svg>`)}</span>`;   // literal: drawn moon
}
const BALL = { venus: ["#fff6da", "#e3c589"], jupiter: ["#f3dfc0", "#b98d63"], mars: ["#f0986b", "#a8472a"], saturn: ["#f4e2ad", "#c29d58"], mercury: ["#dcd8d2", "#8c8780"] };   // literal: drawn planets
function planetSvg(k) {
  const [a, b] = BALL[k], id = "hcp" + (NR = (NR + 1) % 1e6), r = { jupiter: 15, saturn: 10.5, venus: 12, mars: 10.5, mercury: 8.5 }[k];
  const ball = `<circle cx="20" cy="20" r="${r}" fill="url(#${id})"/>`;
  return html`<span class="mnp">${unsafeHTML(`<svg viewBox="0 0 40 40" aria-hidden="true"><defs><radialGradient id="${id}" cx="36%" cy="32%" r="75%"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient><clipPath id="${id}c"><circle cx="20" cy="20" r="${r}"/></clipPath></defs>${k === "saturn" ? `<g transform="rotate(-18 20 20)"><ellipse cx="20" cy="20" rx="18.5" ry="5.5" fill="none" stroke="#d9bf86" stroke-width="2.6"/>${ball}<path d="M1.5 20a18.5 5.5 0 0 0 37 0" fill="none" stroke="#ecd9a6" stroke-width="2.6"/></g>` : ball}${k === "jupiter" ? `<g clip-path="url(#${id}c)" fill="#a8764c" opacity=".5"><rect x="4" y="12.5" width="32" height="3"/><rect x="4" y="18.5" width="32" height="4"/><rect x="4" y="26" width="32" height="2.5"/><ellipse cx="25.5" cy="24" rx="3.6" ry="2" fill="#c2543a" opacity="1"/></g>` : ""}${k === "mars" ? `<g clip-path="url(#${id}c)"><ellipse cx="20" cy="10" rx="4.5" ry="1.8" fill="#fff" opacity=".8"/><ellipse cx="22" cy="22" rx="5.5" ry="2.4" fill="#7d3420" opacity=".4"/></g>` : ""}</svg>`)}</span>`;   // literal: drawn planets
}
const STATION = '<svg viewBox="0 0 40 40" aria-hidden="true"><g transform="rotate(-24 20 20)"><g fill="#e0a94a" stroke="#8a5f1e" stroke-width=".6"><rect x="4" y="9" width="5" height="9.5"/><rect x="10" y="9" width="5" height="9.5"/><rect x="25" y="9" width="5" height="9.5"/><rect x="31" y="9" width="5" height="9.5"/><rect x="4" y="21.5" width="5" height="9.5"/><rect x="10" y="21.5" width="5" height="9.5"/><rect x="25" y="21.5" width="5" height="9.5"/><rect x="31" y="21.5" width="5" height="9.5"/></g><rect x="4" y="19" width="32" height="2" rx="1" fill="#b9bfd0"/><rect x="17.6" y="10" width="4.8" height="20" rx="2.4" fill="#f4f5fa"/><rect x="15.5" y="17" width="9" height="6" rx="2" fill="#d5d9e6"/></g></svg>';   // literal: drawn space station
const LIGHTS = '<svg viewBox="0 0 40 40" aria-hidden="true"><g fill="none" stroke-linecap="round" stroke-width="2.6"><path d="M8 25V15M12 23V10M16 24V12M20 27V14M24 28V13M28 26V10M32 24V14" stroke="#5ff0a8" opacity=".8"/><path d="M8 15v-2M12 10V8M16 12v-2M20 14v-2M24 13v-3M28 10V7M32 14v-2" stroke="#b48cff" opacity=".8"/></g><path d="M5 33l6-4 5 3 7-5 6 5 6-3v8H5z" fill="#0a1028"/></svg>';   // literal: drawn northern lights
const drawn = svg => html`<span class="mnp">${unsafeHTML(svg)}</span>`;
/** stars, always the same ones, faint where the text stands: a few of them twinkle, and one falls now and then on the night of a shower */
const STARS = (() => { let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; return Array.from({ length: 46 }, (_, i) => `<i${i % 5 ? "" : ' class="tw"'} style="${((x, y) => `left:${(x * 100).toFixed(1)}%;top:${(y * 100).toFixed(1)}%;--z:${(1 + r() * (x < .7 && y > .3 ? .3 : 1.5)).toFixed(1)}px;--o:${(x < .7 && y > .3 ? .12 + r() * .16 : .3 + r() * .6).toFixed(2)}`)(r(), r())};--d:${(r() * -6).toFixed(1)}s"></i>`).join(""); })();
const nightSky = (p, falling) => html`<div class=${classMap({ mnsky: true, still: !motionOn() || !!p.config?.perfMode })}>${unsafeHTML(STARS + (falling ? '<b class="fall"></b><b class="fall two"></b>' : ""))}</div>`;

/* ---------- what there is to see ---------- */
const CACHE = new Map();
/** worked out once a minute, the special nights once an hour */
export function moonData(p) {
  const at = homeAt(p), now = Date.now(), keep = (k, stamp, make) => { const id = k + at, c = CACHE.get(id); if (c?.stamp === stamp) return c.v; const v = make(); CACHE.set(id, { stamp, v }); return v; };
  const events = keep("e", Math.floor(now / 36e5), () => special(now - 6 * 36e5, at)).filter(e => (e.to || e.t + DAY / 2) > now);
  const sky = skyLive(p), flights = (sky.orbit ? keep("i", `${Math.floor(now / 36e5)}|${sky.stamp}`, () => passes(sky.orbit, now, at)) : []).filter(e => e.to > now);
  return keep("m", `${Math.floor(now / 6e4)}|${sky.stamp}`, () => {
    const night = nightOf(now, at), planets = night ? PLANETS.map(k => planetIn(k, night, at)).filter(x => x && x.to > now).sort((a, b) => a.from - b.from) : [];
    const lights = aurora(sky.kp, night, at);
    return { ...moonNow(now), key: phaseKey(now), pass: moonPass(now, at), night, planets, lights, events: [...events, ...flights, ...(lights?.level ? [lights] : [])].sort((a, b) => a.t - b.t), at, now, south: at[0] < 0 };
  });
}
const isTonight = (d, e) => (d.night && e.t >= Math.min(d.now, d.night.from) - 36e5 && e.t <= d.night.to) || dayDiff(e.t) === 0;
/** an event in words: { title, sub, when, icon } */
function tell(e) {
  const P = PLANET();
  if (e.type === "shower") return { ico: "star", title: t("Vallende sterren: {name}", { name: SHOWER()[e.k] }), short: t("Vallende sterren vannacht"), when: nightText(e), sub: `${t("tot {n} per uur op een donkere plek, het meest rond {t}", { n: e.count, t: hm(e.t) })}${e.bright ? "; " + t("door de felle maan zie je er minder") : ""}` };
  if (e.type === "iss") return { ico: "iss", title: t("Het ruimtestation vliegt over"), short: t("Ruimtestation om {t}", { t: hm(e.t) }), when: `${day(e.t)}, ${hm(e.t)}`, sub: `${flight(e)}, ${t("{n} min te zien", { n: Math.max(1, Math.round((e.to - e.from) / 6e4)) })}` };
  if (e.type === "aurora") return { ico: "aurora", title: lightsName(e), short: e.level > 1 ? t("Goede kans op {licht}", { licht: lightsName(e).toLowerCase() }) : t("Kans op {licht}", { licht: lightsName(e).toLowerCase() }), when: nightText(e), sub: "" };
  if (e.type === "pair") { const moon = e.a === "moon"; return { ico: moon ? "moon" : e.a, two: e.b, phase: moonNow(e.t).phase, title: moon ? t("De maan bij {planet}", { planet: P[e.b] }) : t("{a} en {b} vlak bij elkaar", { a: P[e.a], b: P[e.b] }), when: nightText(e), sub: t("het dichtst bij elkaar rond {t}, {spot}", { t: hm(e.t), spot: spot(e) }) }; }
  if (e.type === "opposition") return { ico: e.k, title: t("{planet} op zijn helderst", { planet: P[e.k] }), when: day(e.t), sub: t("dicht bij de aarde en de hele nacht te zien") };
  if (e.type === "full") return { ico: "full", title: `${t("Volle maan")}: ${FULL()[e.name]}`, when: `${day(e.t)}, ${hm(e.t)}`, sub: [e.near ? t("een supermaan: extra groot en helder") : "", e.blue ? t("de tweede van deze maand, een blauwe maan") : ""].filter(Boolean).join("; ") || t("komt op rond zonsondergang") };
  if (e.type === "lunar") return { ico: "red", title: e.total ? t("Totale maansverduistering") : t("Maansverduistering"), when: day(e.t), sub: e.total ? t("van {a} tot {b}; de maan kleurt rood", { a: hm(e.from), b: hm(e.to) }) : t("van {a} tot {b}; er gaat een hap uit de maan", { a: hm(e.from), b: hm(e.to) }) };
  return { ico: "sun", part: e.part, title: e.total ? t("Totale zonsverduistering") : t("Zonsverduistering"), when: day(e.t), sub: `${t("van {a} tot {b}, het meest om {t}", { a: hm(e.from), b: hm(e.to), t: hm(e.t) })}. ${t("Kijk alleen met een eclipsbril!")}` };
}
const flight = e => dir(e.start.az) === dir(e.end.az) ? t("in het {dir}", { dir: dir(e.end.az) }) : t("van {a} naar {b}", { a: dir(e.start.az), b: dir(e.end.az) }), lightsName = e => e.south ? t("Zuiderlicht") : t("Noorderlicht");
/** a night belongs to the evening it starts on */
function nightText(e) { const d = new Date(e.t); if (d.getHours() >= 12) return day(d) === t("vandaag") ? t("vanavond") : day(d); const eve = new Date(d); eve.setDate(eve.getDate() - 1); return dayDiff(d) === 0 && Date.now() > d.setHours(0, 0, 0, 0) ? t("vannacht") : dayDiff(eve) === 0 ? t("vannacht") : t("nacht van {a} op {b}", { a: eve.toLocaleDateString(locale(), { weekday: "short", day: "numeric", month: "short" }), b: new Date(e.t).toLocaleDateString(locale(), { weekday: "short" }) }); }
const RANK = ["solar", "lunar", "aurora", "shower", "iss", "full", "pair", "opposition"];
const best = d => d.events.filter(e => isTonight(d, e)).sort((a, b) => RANK.indexOf(a.type) - RANK.indexOf(b.type))[0] || null;
const list = a => a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} ${t("en")} ${a.at(-1)}`;
/** the line on the card: the special of tonight, else the planets before midnight, else the next full moon */
function cardLine(d) {
  const e = best(d); if (e) { const x = tell(e); return { star: true, text: x.short || x.title }; }
  const mid = new Date(d.night?.from || d.now).setHours(24, 0, 0, 0), up = d.planets.filter(x => x.from < Math.max(mid, d.now + 36e5)).map(x => PLANET()[x.k]);
  if (up.length) return { text: t("Vanavond te zien: {list}", { list: list(up.slice(0, 3)) }), small: up.slice(0, 3).join(", ") };
  return { text: t("Volle maan: {when}", { when: day(nextPhase(.5, d.now)) }) };
}
/** is it going to be clear: the hours of tonight in the forecast */
function clearText(p, d) {
  if (!d.night) return ""; const a = Math.max(d.night.from, d.now), h = (p.wx?.hourly || []).filter(f => { const x = +new Date(f.datetime); return x >= a - 36e5 && x <= Math.min(a + 5 * 36e5, d.night.to); }).map(f => f.condition); if (!h.length) return "";
  const ok = h.filter(c => ["sunny", "clear-night", "windy"].includes(c)).length, part = h.filter(c => c === "partlycloudy").length;
  return ok * 2 >= h.length ? t("heldere lucht") : ok + part ? t("soms wolken ervoor") : t("bewolkt, misschien niet te zien");
}
const moonTimes = d => { const { rise, set } = d.pass, one = (l, x) => { const n = x ? dayDiff(x) : 0; return html`<div><small>${l}${n === 1 ? html`<span> · ${t("morgen")}</span>` : n === -1 ? html`<span> · ${t("gisteren")}</span>` : nothing}</small><b>${x ? hm(x) : "–"}</b></div>`; }; return [one(t("Maan op"), rise), one(t("Maan onder"), set)]; };

export function moonCard(p) {
  const d = moonData(p), line = cardLine(d), shower = d.events.some(e => e.type === "shower" && isTonight(d, e)), name = PHASE()[d.key];
  return html`<div class="card moon" ${pressDir(p, { tap: () => p.openPopup({ type: "moon" }) })}>
    ${nightSky(p, shower)}<div class="mnbig">${moonSvg(d.phase, 74, d.south)}</div>
    <div class="mnlit"><b>${Math.round(d.lit * 100)}<sup>%</sup></b><span>${t("verlicht")}</span></div>
    <div class=${classMap({ n: true, long: name.length > 14 })}>${name}</div>
    <div class=${classMap({ s: true, star: !!line.star })}>${line.star ? html`<ha-icon icon="mdi:star-four-points"></ha-icon>` : nothing}<span class="lg">${line.text}</span><span class="sh">${line.small || line.text}</span></div>
    <div class="mnt">${moonTimes(d)}</div>
  </div>`;
}

/* ---------- the widget next to the title (widgets.js) ---------- */
/** the next time it rises and the next time it sets, whichever comes first in front */
function nextTimes(d) {
  const rise = d.pass.up ? d.pass.set && cross("moon", d.pass.set, d.at, true) : d.pass.rise, set = d.pass.set;
  return [[t("Maan op"), rise], [t("Maan onder"), set]].filter(x => x[1]).sort((a, b) => a[1] - b[1]).map(([l, x]) => `${l} ${hm(x)}`).join(" · ");
}
export const moonWidget = {
  icon: "mdi:moon-waning-crescent", name: () => t("Maan en sterren"), sub: () => t("de maan van nu en wat er vannacht te zien is"), when: () => t("op een avond met iets bijzonders aan de hemel"), ready: () => true,
  /** a special night: from an hour before dark; an eclipse or the space station from an hour before it starts */
  moment: (p, c, r, now) => {
    const d = moonData(p), e = best(d); if (!e) return null; const own = ["lunar", "solar", "iss"].includes(e.type), from = own ? e.from : d.night?.from, to = own ? e.to : d.night?.to;
    return from && +now > from - 36e5 && +now < to ? { w: 64, why: tell(e).short || tell(e).title } : null;
  },
  view: (p, c) => {
    const d = moonData(p), line = cardLine(d), full = nextPhase(.5, d.now), nights = Array.from({ length: 5 }, (_, i) => { const x = new Date(); x.setDate(x.getDate() + i); x.setHours(21, 0, 0, 0); return { x, i, ...moonNow(+x) }; });
    return { tap: () => p.openPopup({ type: "moon" }), top: html`<div class="wdf mnw">${moonSvg(d.phase, 60, d.south)}<b class="txt">${PHASE()[d.key]}</b></div><div class=${line.star ? "wdl mnstar" : "wdl"}>${line.text}</div>`, cap: nextTimes(d),
      bar: c.nights === false ? nothing : html`${nights.map(n => html`<div class="wdx"><span>${n.i ? n.x.toLocaleDateString(locale(), { weekday: "short" }).replace(".", "") : t("Nu")}</span>${moonSvg(n.phase, 24, d.south)}<b>${Math.round(n.lit * 100)}%</b></div>`)}<div class="wdx sep end"><span>${t("Volle maan")}</span>${moonSvg(.5, 24, d.south)}<b>${dayDiff(full) < 1 ? t("vandaag") : new Date(full).toLocaleDateString(locale(), { day: "numeric", month: "short" })}</b></div>` };
  },
};

/* ---------- the popup ---------- */
function eventIcon(x, d) {
  if (x.ico === "iss") return drawn(STATION);
  if (x.ico === "star") return html`<span class="mnp"><ha-icon icon="mdi:creation"></ha-icon></span>`;
  if (x.ico === "moon") return html`<span class="mnp duo">${moonSvg(x.phase, 30, d.south)}${planetSvg(x.two)}</span>`;
  if (x.ico === "full") return html`<span class="mnp">${moonSvg(.5, 30, d.south)}</span>`;
  if (x.ico === "red") return html`<span class="mnp red">${moonSvg(.5, 30, d.south)}</span>`;
  if (x.ico === "sun") return html`<span class="mnp"><i class="ecl" style=${`--p:${Math.round((1 - x.part) * 100)}%`}></i></span>`;
  return x.two ? html`<span class="mnp duo">${planetSvg(x.ico)}${planetSvg(x.two)}</span>` : planetSvg(x.ico);
}
function planetRow(d, x) {
  const upNow = x.from <= d.now && d.now >= d.night.from, look = upNow ? d.now : Math.min(x.from + 45 * 6e4, (x.from + x.to) / 2), h = where(x.k, look, d.at);
  return html`<li>${planetSvg(x.k)}<div>${PLANET()[x.k]}<small>${ABOUT()[x.k]}</small></div><span class="st">${upNow ? t("nu te zien") : t("vanaf {t}", { t: hm(x.from) })}<small>${spot(h)}</small></span></li>`;
}
const stationRow = e => html`<li class="hot">${drawn(STATION)}<div>${t("Ruimtestation")}<small>${t("een felle stip die niet knippert")}</small></div><span class="st">${e.from <= Date.now() ? t("nu te zien") : hm(e.t)}<small>${flight(e)}</small></span></li>`;
/** always there, also when the chance is nil: how strong the storm gets, and how strong it has to be here */
const lightsRow = e => html`<li class=${e.level ? "hot" : ""}>${drawn(LIGHTS)}<div>${lightsName(e)}<small>${t("zonnestorm {kp}, hier nodig: {need}", { kp: Math.round(e.kp), need: Math.max(1, Math.ceil(e.need)) })}</small></div><span class="st">${e.level > 1 ? t("goede kans") : e.level ? t("kleine kans") : t("vannacht niet")}${e.level ? html`<small>${t("rond {t}, kijk naar het {dir}", { t: hm(e.t), dir: e.south ? t("zuiden") : t("noorden") })}</small>` : nothing}</span></li>`;
export function moonPopup(p, pop, ui) {
  const d = moonData(p), miles = p.hass.config?.unit_system?.length === "mi", far = Math.round(d.km * (miles ? .621371 : 1) / 100) * 100, top = d.pass.top, clear = clearText(p, d);
  const hero = html`<div class="mnhero">${nightSky(p, d.events.some(e => e.type === "shower" && isTonight(d, e)))}${moonSvg(d.phase, 128, d.south)}<div class="mnh"><strong>${PHASE()[d.key]}</strong><span>${t("{n}% verlicht", { n: Math.round(d.lit * 100) })}</span><span>${d.pass.up ? t("nu te zien, {spot}", { spot: spot(where("moon", d.now, d.at)) }) : d.pass.rise ? t("komt op om {t} in het {dir}", { t: `${hm(d.pass.rise)}${dayDiff(d.pass.rise) === 1 ? ` (${t("morgen")})` : ""}`, dir: dir(where("moon", d.pass.rise, d.at).az) }) : ""}</span></div></div>`;
  if (pop.form) return ui.wrap(t("Maan en sterren"), hero, "", nothing, "moonpop");
  const flights = d.events.filter(e => e.type === "iss"), soon = flights.filter(e => isTonight(d, e)).slice(0, 3), later = flights.filter(e => !isTonight(d, e)).slice(0, 2);
  const near = [...later, ...d.events.filter(e => !["lunar", "solar", "iss", "aurora"].includes(e.type)).slice(0, 5)], ecl = d.events.filter(e => ["lunar", "solar"].includes(e.type)).slice(0, 2), rows = [...near, ...ecl].sort((a, b) => a.t - b.t);
  const nights = Array.from({ length: 14 }, (_, i) => { const x = new Date(); x.setDate(x.getDate() + i); x.setHours(21, 0, 0, 0); return { x, i, ...moonNow(+x), k: phaseKey(+x) }; });
  const kpis = [
    [hm0(d.pass.rise), t("Maan op")], [hm0(d.pass.set), t("Maan onder")], top ? [hm(top.t), t("Op zijn hoogst")] : null,
    [day(nextPhase(.5, d.now), { day: "numeric", month: "short" }), t("Volle maan")], [day(nextPhase(0, d.now), { day: "numeric", month: "short" }), t("Nieuwe maan")], [html`${far.toLocaleString(locale())}<small>${miles ? t("mijl") : "km"}</small>`, t("Hoe ver weg")],
  ].filter(Boolean);
  return ui.wrap(t("Maan en sterren"), hero, "", html`
    <div class="prow"><span>${t("De maan, twee weken vooruit")}</span></div>
    <div class="mndays">${nights.map(n => html`<div class=${classMap({ today: !n.i, key: ["new", "first", "full", "last"].includes(n.k) })} title=${PHASE()[n.k]}><small>${n.i ? n.x.toLocaleDateString(locale(), { weekday: "short" }).replace(".", "") : t("Nu")}</small>${moonSvg(n.phase, 32, d.south)}<b>${n.x.getDate()}</b></div>`)}</div>
    <div class=${`wkpi n${kpis.length}`}>${kpis.map(([v, l]) => html`<div><b>${v}</b><span>${l}</span></div>`)}</div>
    <div class="prow"><span>${t("Vanavond en vannacht")}</span><b>${clear}</b></div>
    ${d.planets.length || soon.length || d.lights ? html`<ul class="mnl">${soon.map(stationRow)}${d.planets.map(x => planetRow(d, x))}${d.lights ? lightsRow(d.lights) : nothing}</ul>` : html`<div class="mnno">${d.night ? t("Geen planeten te zien vannacht") : t("Het wordt vannacht niet donker genoeg voor sterren")}</div>`}
    ${rows.length ? html`<div class="prow"><span>${t("Bijzonder aan de hemel")}</span></div>
      <ul class="mnl">${rows.map(e => { const x = tell(e); return html`<li class=${isTonight(d, e) ? "hot" : ""}>${eventIcon(x, d)}<div>${x.title}<em>${cap(x.when)}</em><small>${x.sub}</small></div></li>`; })}</ul>` : nothing}`, "moonpop");
}
const hm0 = x => x ? hm(x) : "–";

// literal: a night sky, the same in every theme
const NIGHT = "radial-gradient(120% 110% at 82% 8%,rgba(96,116,190,.5) 0%,rgba(44,56,112,.32) 38%,transparent 72%),linear-gradient(170deg,#0d1433 0%,#1a2350 58%,#2b3468 100%)";   // literal: drawn night
export const moonStyles = `
  .mnm{display:inline-block;width:var(--s);height:var(--s);flex:none;line-height:0}
  .mnm svg{width:100%;height:100%;display:block;overflow:visible}
  .mnsky{position:absolute;inset:-1px;border-radius:inherit;overflow:hidden;background:${NIGHT};pointer-events:none}
  .mnsky i{position:absolute;width:var(--z);height:var(--z);border-radius:50%;background:#fff;opacity:var(--o)}   /* literal: star */
  .mnsky i.tw{animation:mn-tw 5s ease-in-out var(--d) infinite}
  .mnsky .fall{position:absolute;left:62%;top:-6%;width:74px;height:1.5px;border-radius:2px;background:linear-gradient(90deg,#fff,transparent);transform:rotate(-34deg);opacity:0;animation:mn-fall 9s ease-in 2s infinite}   /* literal: shooting star */
  .mnsky .fall.two{left:34%;animation-delay:6.5s}
  .mnsky.still *{animation:none!important}
  @keyframes mn-tw{0%,100%{opacity:var(--o)}50%{opacity:.12}}
  @keyframes mn-fall{0%{opacity:0;transform:translate(0,0) rotate(-34deg)}1.5%{opacity:.95}9%{opacity:0;transform:translate(-190px,128px) rotate(-34deg)}100%{opacity:0;transform:translate(-190px,128px) rotate(-34deg)}}
  :host .card.card.card.moon,:host(:is(.classic,.nlight)) .card.card.card.moon,.popup.moonpop>h2,.mnhero.mnhero{--hc-ink-rgb:255,255,255;--icof:none;${INK} ${ALIASES} color:var(--hc-ink)}   /* literal: white on the night */
  .card.card.moon:is(*,:hover){background:none!important;border-width:0;backdrop-filter:none;-webkit-backdrop-filter:none;overflow:hidden}
  .card.moon{grid-template-rows:max-content 1fr max-content max-content 12px max-content;grid-template-columns:minmax(0,1fr);grid-template-areas:"i" "." "n" "s" "." "l"}
  :where(.card.moon)>*:not(.mnsky){position:relative;z-index:1}
  .card.card.moon>.mnbig{position:absolute;right:18px;top:13px;line-height:0;filter:drop-shadow(0 0 16px rgba(226,232,255,.34))}   /* literal: moonlight */
  .card.moon .mnlit{grid-area:i;display:flex;align-items:baseline;gap:8px;white-space:nowrap}
  .card.moon .mnlit b{font-size:34px;font-weight:600;letter-spacing:-1.4px;line-height:.85}
  .card.moon .mnlit sup{font-size:17px;letter-spacing:0;vertical-align:top;line-height:1;margin-left:1px;font-weight:500;color:var(--fg-2)}
  .card.moon .mnlit span{font-size:13px;color:var(--fg-2)}
  .card.card.card.moon :is(.n,.mnlit b,.mnt b){color:var(--hc-ink)}
  .card.moon .s{color:var(--fg-2);display:flex;align-items:center;gap:5px;min-width:0}
  .card.moon .s span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .card.moon .s .sh{display:none}
  .card.moon .s.star{color:#ffe7a3;font-weight:700}   /* literal: starlight */
  .card.moon .s ha-icon{--mdc-icon-size:14px;flex:none}
  .card.moon .mnt{grid-area:l;display:grid;grid-template-columns:1fr 1fr;gap:14px;padding-top:10px;border-top:1px solid rgba(var(--hc-ink-rgb),.18);font-size:13px;line-height:1;white-space:nowrap}
  .card.moon .mnt small{display:block;font-size:12px;font-weight:500;margin-bottom:7px;color:rgba(var(--hc-ink-rgb),.62)}
  .card.moon .mnt b{font-weight:700;color:var(--hc-ink)}
  .wdf.mnw{gap:14px}
  .wdf.mnw .mnm{filter:drop-shadow(0 0 4px rgba(226,232,255,.5))}   /* literal: moonlight */
  .wdf.mnw>b.txt{font-size:34px}
  .wdl.mnstar{color:color-mix(in srgb,var(--hc-warn) 45%,var(--hc-ink))}
  .popup.moonpop{width:min(570px,calc(100vw - 32px));position:relative;isolation:isolate}   /* as the weather window: the sky (z-index -1) lies over the glass and under the text */
  .popup.moonpop>h2 .hb button{background:rgba(255,255,255,.16);border-color:transparent}   /* literal: on the night */
  .popup.moonpop>.big{margin:14px 0 0;font-size:inherit;letter-spacing:0;line-height:1.3}
  .popup.moonpop>.big+.sub{margin:0}
  .popup.moonpop .prow{margin:26px 0 8px;font-size:15px}
  .popup.moonpop .prow>span{font-weight:700}
  .popup.moonpop .prow>b{font-size:13px;font-weight:500;color:var(--fg-3)}
  .mnhero{padding:6px 0 26px;display:flex;align-items:center;gap:26px}
  .mnhero .mnsky{z-index:-1;inset:0 0 auto;height:272px;border-radius:0;-webkit-mask-image:linear-gradient(to bottom,#000 66%,rgba(0,0,0,.5) 84%,transparent);mask-image:linear-gradient(to bottom,#000 66%,rgba(0,0,0,.5) 84%,transparent)}   /* literal: mask. From the top edge of the window, fading into its glass */
  .mnhero>.mnm{filter:drop-shadow(0 0 22px rgba(226,232,255,.36))}   /* literal: moonlight */
  .mnh{min-width:0;display:flex;flex-direction:column;gap:5px}
  .mnh strong{font-size:26px;font-weight:700;letter-spacing:-.6px;line-height:1.1;margin-bottom:3px}
  .mnh span{font-size:14px;font-weight:500;color:var(--fg-2)}
  .popup.moonpop .mnl li{grid-template-columns:40px 1fr max-content;align-items:center;gap:14px;background:none!important;border:0;border-bottom:1px solid var(--line);border-radius:0;box-shadow:none;backdrop-filter:none;-webkit-backdrop-filter:none;padding:12px 2px;margin:0}
  .popup.moonpop .mnl li:last-child{border-bottom:0}
  .popup .mnl li>div small{white-space:normal}
  .popup .mnl li em{display:block;font-style:normal;font-size:13px;font-weight:600;color:var(--fg-2);margin-top:2px}
  .popup .mnl li.hot em{color:var(--hc-warn)}
  .popup .mnl .st{text-align:right}
  .popup .mnl .st small{display:block;font-size:12px;font-weight:500;letter-spacing:0;text-transform:none;color:var(--fg-2);margin-top:3px}
  .mnp{width:40px;height:40px;flex:none;display:grid;place-items:center;border-radius:50%;background:#1a2350;color:#ffe7a3;line-height:0;overflow:hidden}   /* literal: a piece of night behind each drawing */
  .mnp svg{width:30px;height:30px}
  .mnp .mnm svg{width:100%;height:100%}
  .mnp .mnm{--s:24px!important}
  .mnp .mnp{background:none;width:auto;height:auto}
  .mnp.duo{grid-template-columns:auto auto;align-content:center;justify-content:center}
  .mnp.duo .mnm{--s:17px!important}
  .mnp.duo .mnp svg{width:17px;height:17px}
  .mnp.red .mnm{position:relative}
  .mnp.red .mnm::after{content:"";position:absolute;inset:0;border-radius:50%;background:rgba(190,58,24,.68)}   /* literal: the red of an eclipsed moon. No blend mode: one inside a popup switches off the blur behind all of it */
  .mnp ha-icon{--mdc-icon-size:22px}
  .mnp .ecl{width:22px;height:22px;border-radius:50%;background:radial-gradient(circle at calc(50% + var(--p)) 42%,#1a2350 0 10.5px,transparent 11px),#ffd257}   /* literal: the sun with a bite out of it */
  .mnno{font-size:14px;color:var(--fg-3);padding:6px 0}
  .mndays{display:grid;grid-template-columns:repeat(7,1fr);gap:8px;border-radius:var(--r-sm);background:var(--hc-fill-1);padding:14px 8px}
  .mndays>div{display:flex;flex-direction:column;align-items:center;gap:6px;padding:7px 0;border-radius:var(--hc-radius-sm);font-size:12px;line-height:1}
  .mndays small{color:var(--fg-3);font-size:11px}
  .mndays b{font-weight:600}
  .mndays .today{background:var(--hc-fill-3)}
  .mndays .key b{color:var(--hc-warn)}
  @media (max-width:900px){
    .wdf.mnw{gap:9px}
    .wdf.mnw .mnm{--s:36px!important;filter:none}
    .wdf.mnw>b.txt{font-size:19px;max-width:34vw}
    .card.moon{grid-template-rows:max-content 1fr max-content max-content 7px max-content}
    .card.card.moon>.mnbig{right:11px;top:9px}
    .card.moon .mnbig .mnm{--s:46px!important}
    .card.moon .mnlit{gap:4px}
    .card.moon .s .lg{display:none}
    .card.moon .s .sh{display:block}
    .card.moon .mnlit b{font-size:24px;letter-spacing:-.8px}
    .card.moon .mnlit sup{font-size:12px}
    .card.moon .mnlit span{font-size:9.5px}
    .card.moon .n{font-size:calc(13.5px * var(--hc-title-k,1));-webkit-line-clamp:1}
    .card.moon .n.long{font-size:calc(11.5px * var(--hc-title-k,1))}
    .card.moon .mnt{gap:6px;padding-top:7px;font-size:11px}
    .card.moon .mnt small{font-size:9.5px;margin-bottom:4px}
    .card.moon .mnt small span{display:none}
  }
  @media (max-width:520px){
    .mnhero{gap:16px}
    .mnhero>.mnm{--s:92px!important}
    .mnh strong{font-size:21px}
    .mnh span{font-size:13px}
    .mndays{gap:4px;padding:10px 4px}
  }
`;
