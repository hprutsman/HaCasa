// The night sky, worked out from a time and the home's location, without the internet: the moon to about a hundredth of a
// degree (the largest terms of Meeus, Astronomical Algorithms, ch. 47), so its rise, set and phases are right to a minute
// or two; the bright planets from the JPL's approximate elements (1800-2050); eclipses from those; and the yearly meteor
// showers from the place of the sun they peak at. astro.js is the lighter version, for the picture of the landscapes.
const RAD = Math.PI / 180, DAY = 864e5, MIN = 6e4, KM_AU = 149597870.7;
const { sin, cos, tan, asin, acos, atan2, abs, sqrt, round, floor, max, min } = Math;
const mod = (a, n) => ((a % n) + n) % n, wrap = a => mod(a + 180, 360) - 180;   // to -180 … 180
/** centuries since J2000, in dynamical time (about 70 s ahead of the clock) */
const cent = t => (t + 70000 - 946728000000) / DAY / 36525;

/* ---------- where things stand among the stars: ecliptic longitude and latitude of the date, in degrees ---------- */
export function sunEcl(t) {
  const T = cent(t), M = RAD * (357.52911 + 35999.05029 * T), C = (1.914602 - .004817 * T) * sin(M) + (.019993 - .000101 * T) * sin(2 * M) + .000289 * sin(3 * M);
  const v = M + C * RAD, e = .016708634 - .000042037 * T;
  return { lon: mod(280.46646 + 36000.76983 * T + C - .00569 - .00478 * sin(RAD * (125.04 - 1934.136 * T)), 360), lat: 0, km: KM_AU * 1.000001018 * (1 - e * e) / (1 + e * cos(v)) };
}
// D, M, M', F, longitude (1e-6°), distance (m)
const ML = [[0, 0, 1, 0, 6288774, -20905355], [2, 0, -1, 0, 1274027, -3699111], [2, 0, 0, 0, 658314, -2955968], [0, 0, 2, 0, 213618, -569925], [0, 1, 0, 0, -185116, 48888], [0, 0, 0, 2, -114332, -3149], [2, 0, -2, 0, 58793, 246158], [2, -1, -1, 0, 57066, -152138], [2, 0, 1, 0, 53322, -170733], [2, -1, 0, 0, 45758, -204586], [0, 1, -1, 0, -40923, -129620], [1, 0, 0, 0, -34720, 108743], [0, 1, 1, 0, -30383, 104755], [2, 0, 0, -2, 15327, 10321], [0, 0, 1, 2, -12528, 0], [0, 0, 1, -2, 10980, 79661], [4, 0, -1, 0, 10675, -34782], [0, 0, 3, 0, 10034, -23210], [4, 0, -2, 0, 8548, -21636], [2, 1, -1, 0, -7888, 24208], [2, 1, 0, 0, -6766, 30824], [1, 0, -1, 0, -5163, -8379], [1, 1, 0, 0, 4987, -16675], [2, -1, 1, 0, 4036, -12831], [2, 0, 2, 0, 3994, -10445], [4, 0, 0, 0, 3861, -11650], [2, 0, -3, 0, 3665, 14403]];
const MB = [[0, 0, 0, 1, 5128122], [0, 0, 1, 1, 280602], [0, 0, 1, -1, 277693], [2, 0, 0, -1, 173237], [2, 0, -1, 1, 55413], [2, 0, -1, -1, 46271], [2, 0, 0, 1, 32573], [0, 0, 2, 1, 17198], [2, 0, 1, -1, 9266], [0, 0, 2, -1, 8822], [2, -1, 0, -1, 8216], [2, 0, -2, -1, 4324], [2, 0, 1, 1, 4200], [2, 1, 0, -1, -3359], [2, -1, -1, 1, 2463], [2, -1, 0, 1, 2211], [2, -1, -1, -1, 2065], [0, 1, -1, -1, -1870]];
export function moonEcl(t) {
  const T = cent(t), L = 218.3164477 + 481267.88123421 * T - .0015786 * T * T, D = 297.8501921 + 445267.1114034 * T - .0018819 * T * T, M = 357.5291092 + 35999.0502909 * T, N = 134.9633964 + 477198.8675055 * T + .0087414 * T * T, F = 93.272095 + 483202.0175233 * T - .0036539 * T * T, E = 1 - .002516 * T;
  const A1 = 119.75 + 131.849 * T, A3 = 313.45 + 481266.484 * T; let l = 3958 * sin(A1 * RAD) + 1962 * sin((L - F) * RAD), r = 0, b = -2235 * sin(L * RAD) + 382 * sin(A3 * RAD) + 175 * (sin((A1 - F) * RAD) + sin((A1 + F) * RAD)) + 127 * sin((L - N) * RAD) - 115 * sin((L + N) * RAD);
  for (const [d, m, n, f, a, c] of ML) { const x = (d * D + m * M + n * N + f * F) * RAD, e = m ? E : 1; l += a * e * sin(x); r += c * e * cos(x); }
  for (const [d, m, n, f, a] of MB) b += a * (m ? E : 1) * sin((d * D + m * M + n * N + f * F) * RAD);
  return { lon: mod(L + l / 1e6 - .00478 * sin(RAD * (125.04 - 1934.136 * T)), 360), lat: b / 1e6, km: 385000.56 + r / 1000 };
}
// a, e, i, L, perihelion, node, each with its change a century (J2000 ecliptic)
const EL = {
  mercury: [[.38709927, .20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593], [.00000037, .00001906, -.00594749, 149472.67411175, .16047689, -.12534081]],
  venus: [[.72333566, .00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255], [.0000039, -.00004107, -.0007889, 58517.81538729, .00268329, -.27769418]],
  earth: [[1.00000261, .01671123, -.00001531, 100.46457166, 102.93768193, 0], [.00000562, -.00004392, -.01294668, 35999.37244981, .32327364, 0]],
  mars: [[1.52371034, .0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891], [.00001847, .00007882, -.00813131, 19140.30268499, .44441088, -.29257343]],
  jupiter: [[5.202887, .04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909], [-.00011607, -.00013253, -.00183714, 3034.74612775, .21252668, .20469106]],
  saturn: [[9.53667594, .05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448], [-.0012506, -.00050991, .00193609, 1222.49362201, -.41897216, -.28867794]],
};
export const PLANETS = ["venus", "jupiter", "mars", "saturn", "mercury"];   // the ones the eye can see, about the brightest first
function helio(k, T) {
  const [a, e, i, L, w, O] = EL[k][0].map((v, n) => v + EL[k][1][n] * T), M = wrap(L - w) * RAD; let E = M + e * sin(M);
  for (let n = 0; n < 6; n++) E -= (E - e * sin(E) - M) / (1 - e * cos(E));
  const x = a * (cos(E) - e), y = a * sqrt(1 - e * e) * sin(E), o = (w - O) * RAD, n = O * RAD, j = i * RAD;
  return [(cos(o) * cos(n) - sin(o) * sin(n) * cos(j)) * x + (-sin(o) * cos(n) - cos(o) * sin(n) * cos(j)) * y, (cos(o) * sin(n) + sin(o) * cos(n) * cos(j)) * x + (-sin(o) * sin(n) + cos(o) * cos(n) * cos(j)) * y, sin(o) * sin(j) * x + cos(o) * sin(j) * y];
}
export function planetEcl(k, t) {
  const T = cent(t), e = helio("earth", T); let p = helio(k, T), d = 0;
  for (let n = 0; n < 2; n++) { d = Math.hypot(p[0] - e[0], p[1] - e[1], p[2] - e[2]); p = helio(k, T - d * .0057755183 / 36525); }   // where it was when the light left
  const [x, y, z] = p.map((v, n) => v - e[n]);
  return { lon: mod(atan2(y, x) / RAD + 1.39697 * T, 360), lat: atan2(z, Math.hypot(x, y)) / RAD, km: d * KM_AU };
}
const bodyEcl = (k, t) => k === "moon" ? moonEcl(t) : k === "sun" ? sunEcl(t) : planetEcl(k, t);

/* ---------- where they stand above the house ---------- */
function equ(e, t) { const o = (23.4392911 - .0130042 * cent(t)) * RAD, l = e.lon * RAD, b = e.lat * RAD; return { ra: atan2(sin(l) * cos(o) - tan(b) * sin(o), cos(l)), dec: asin(sin(b) * cos(o) + cos(b) * sin(o) * sin(l)), km: e.km }; }
/** height and compass direction; the moon is near enough to stand lower than from the middle of the earth */
function above(q, t, [lat, lng]) {
  const d = t / DAY + 2440587.5 - 2451545, H = (280.46061837 + 360.98564736629 * d + lng) * RAD - q.ra, f = lat * RAD;
  const a = asin(sin(f) * sin(q.dec) + cos(f) * cos(q.dec) * cos(H)), par = q.km ? asin(6378.14 / q.km * cos(a)) : 0;
  return { alt: (a - par) / RAD, az: mod(atan2(sin(H), cos(H) * sin(f) - tan(q.dec) * cos(f)) / RAD + 180, 360) };
}
export const where = (k, t, at) => above(equ(bodyEcl(k, t), t), t, at);
/** degrees between two of them, as seen from the house */
function apart(a, b) { const s = sin((a.alt - b.alt) * RAD / 2) ** 2 + cos(a.alt * RAD) * cos(b.alt * RAD) * sin((a.az - b.az) * RAD / 2) ** 2; return 2 * asin(min(1, sqrt(s))) / RAD; }
const moonR = km => asin(1737.4 / km) / RAD, sunR = km => asin(696000 / km) / RAD;
/** height above the visible horizon: the upper edge, and the air lifts everything by half a degree */
const over = (k, t, at) => where(k, t, at).alt + .567 + (k === "moon" ? moonR(moonEcl(t).km) : k === "sun" ? .267 : 0);

/** the moment between a and b where f goes through zero */
function root(f, a, b, tol = 1000) { let fa = f(a); while (b - a > tol) { const m = (a + b) / 2, fm = f(m); if ((fm > 0) === (fa > 0)) { a = m; fa = fm; } else b = m; } return (a + b) / 2; }
/** the next time from t (dir -1: the last time before it) that it comes up (up) or goes down, at most two days off */
export function cross(k, t, at, up, dir = 1, level = 0) {
  const f = x => over(k, x, at) - level, step = 12 * MIN * dir; let v = f(t);
  for (let n = 1; n <= 250; n++) { const x = t + n * step, w = f(x), rises = dir > 0 ? v <= 0 && w > 0 : v > 0 && w <= 0, sets = dir > 0 ? v > 0 && w <= 0 : v <= 0 && w > 0; if (up ? rises : sets) return round(root(f, min(x, x - step), max(x, x - step)) / MIN) * MIN; v = w; }
  return null;
}
/** the pass of the moon that matters: the one going on, else the next one: { up, rise, set, top } */
export function moonPass(t, at) {
  const up = over("moon", t, at) > 0, rise = cross("moon", t, at, true, up ? -1 : 1), set = cross("moon", rise ?? t, at, false);
  let top = null; if (rise && set) { let best = -99; for (let x = rise; x <= set; x += 10 * MIN) { const w = where("moon", x, at); if (w.alt > best) { best = w.alt; top = { t: x, alt: w.alt, az: w.az }; } } }
  return { up, rise, set, top };
}

/* ---------- phases ---------- */
const elong = t => mod(moonEcl(t).lon - sunEcl(t).lon, 360);
/** phase 0 … 1 (0 new, .25 first quarter, .5 full, .75 last quarter), the lit part and the distance */
export function moonNow(t) { const m = moonEcl(t), s = sunEcl(t), e = mod(m.lon - s.lon, 360), psi = acos(cos(m.lat * RAD) * cos(e * RAD)), i = atan2(s.km * sin(psi), m.km - s.km * cos(psi)); return { phase: e / 360, lit: (1 + cos(i)) / 2, km: m.km }; }
/** the next time from t that the phase is q (0, .25, .5, .75) */
export function nextPhase(q, t) { const g = x => wrap(elong(x) - q * 360), guess = t + mod(q * 360 - elong(t), 360) / 12.190749 * DAY; let a = guess - 1.2 * DAY, b = guess + 1.2 * DAY; const r = root(g, a, b, 5000); return r < t ? nextPhase(q, t + 3 * DAY) : r; }
const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString(), noon = t => new Date(t).setHours(12, 0, 0, 0), addDays = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };
/** new, waxcres, first, waxgib, full, wangib, last or wancres: the four moments get the whole day they fall on */
export function phaseKey(t) {
  const day0 = new Date(t).setHours(0, 0, 0, 0), a = elong(day0), b = a + mod(elong(addDays(day0, 1)) - a, 360);
  for (const [k, d] of [["new", 0], ["first", 90], ["full", 180], ["last", 270], ["new", 360]]) if (a <= d && d < b) return k;
  const e = elong(t); return e < 90 ? "waxcres" : e < 180 ? "waxgib" : e < 270 ? "wangib" : "wancres";
}
/** the name a full moon has: by month, the harvest moon is the one nearest the start of autumn; and is it extra near, or the second of its month */
export function fullMoon(t) {
  const d = new Date(t), y = d.getFullYear(), eq = Date.UTC(y, 8, 22, 18), near = x => abs(x - eq); let n = d.getMonth();
  const harvest = near(t) < 14.8 * DAY, prev = t - 29.53 * DAY; let name = ["wolf", "snow", "worm", "pink", "flower", "strawberry", "buck", "sturgeon", "corn", "hunter", "beaver", "cold"][n];
  if (harvest) name = "harvest"; else if (near(prev) < 14.8 * DAY) name = "hunter"; else if (name === "hunter") name = "beaver";
  return { name, km: moonEcl(t).km, near: moonEcl(t).km < 361000, blue: new Date(nextPhase(.5, t - 31 * DAY)).getMonth() === n && nextPhase(.5, t - 31 * DAY) < t - 20 * DAY };
}

/* ---------- tonight ---------- */
/** the night of now: the one going on, or the coming one: { from, to } while it is dark enough for stars (sun 6° down) */
export function nightOf(t, at) {
  const f = x => where("sun", x, at).alt + 6, base = noon(t), s = f(t) < 0 && new Date(t).getHours() < 12 ? addDays(base, -1) : base; let from = null, to = null, v = f(s);
  for (let x = s + 15 * MIN; x <= s + DAY; x += 15 * MIN) { const w = f(x); if (from == null && v >= 0 && w < 0) from = root(f, x - 15 * MIN, x); else if (from != null && v < 0 && w >= 0) { to = root(f, x - 15 * MIN, x); break; } v = w; }
  return from != null && to != null ? { from, to } : null;   // no real night in a northern summer
}
/** when a planet stands high enough to see that night: { k, from, to, best: { t, alt, az } } or null */
export function planetIn(k, night, at) {
  const low = k === "mercury" || k === "venus" ? 5 : 8, f = x => where(k, x, at).alt - low, step = 10 * MIN; let from = null, to = null, best = null, v = f(night.from); if (v > 0) from = night.from;
  for (let x = night.from; ; x = min(x + step, night.to)) {
    const w = f(x); if (from == null && w > 0) from = root(f, x - step, x); if (from != null && to == null && v > 0 && w <= 0) to = root(f, x - step, x);
    if (w > 0 && to == null) { const h = where(k, x, at); if (!best || h.alt > best.alt) best = { t: x, ...h }; } v = w; if (x >= night.to) break;
  }
  return from == null || !best || (to ?? night.to) - from < 15 * MIN ? null : { k, from, to: to ?? night.to, best, first: { t: from, ...where(k, from, at) } };
}

/* ---------- things worth staying up for ---------- */
// peak at this place of the sun (J2000), the radiant (ra, dec) and how many an hour under a perfect sky
const SHOWERS = [["quadrantids", 283.15, 230, 49, 80], ["lyrids", 32.32, 271, 34, 18], ["etaaquariids", 45.5, 338, -1, 50], ["deltaaquariids", 127, 340, -16, 25], ["perseids", 140, 48, 58, 100], ["orionids", 208, 95, 16, 20], ["leonids", 235.27, 152, 22, 10], ["geminids", 262.2, 112, 33, 150], ["ursids", 270.7, 217, 76, 10]];
function showers(t, days, at) {
  const out = [];
  for (const [k, lon, ra, dec, zhr] of SHOWERS) {
    const g = x => wrap(sunEcl(x).lon - 1.39697 * cent(x) - lon), guess = t - 2 * DAY + mod(-g(t - 2 * DAY), 360) / .98565 * DAY; if (guess > t + (days + 2) * DAY) continue;
    const peak = root(g, guess - 3 * DAY, guess + 3 * DAY, MIN); let night = null;
    for (const n of [-1, 0, 1]) { const w = nightOf(addDays(noon(peak), n), at); if (w && (!night || abs((w.from + w.to) / 2 - peak) < abs((night.from + night.to) / 2 - peak))) night = w; }
    if (!night || night.to < t) continue;
    let best = null; for (let x = Math.ceil(night.from / (15 * MIN)) * 15 * MIN; x <= night.to - 40 * MIN; x += 15 * MIN) { const h = above({ ra: ra * RAD, dec: dec * RAD }, x, at); if (h.alt > 15 && (!best || h.alt > best.alt + .01)) best = { t: x, ...h }; }
    if (!best) continue;
    const m = moonNow(best.t), bright = m.lit > .4 && where("moon", best.t, at).alt > 0;
    out.push({ type: "shower", k, t: best.t, from: night.from, to: night.to, az: best.az, count: round(zhr * sin(best.alt * RAD) / 5) * 5, bright });
  }
  return out;
}
/** the moon next to a planet, or two planets together, at the closest moment of the night that both are up */
function pairs(t, days, at, nights) {
  const out = [], list = ["moon", ...PLANETS];
  for (const night of nights) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j], lim = a === "moon" ? 6 : 1.6, mid = (night.from + night.to) / 2, A = bodyEcl(a, mid), B = bodyEcl(b, mid);
    if (abs(wrap(A.lon - B.lon)) > lim + (a === "moon" ? 8 : 2) || abs(A.lat - B.lat) > lim + 2) continue;
    let best = null; for (let x = max(night.from, t); x <= night.to; x += 30 * MIN) { const p = where(a, x, at), q = where(b, x, at); if (p.alt < 5 || q.alt < 5) continue; const d = apart(p, q); if (!best || d < best.deg) best = { t: x, deg: d, az: p.az, alt: p.alt }; best.from ??= x; best.to = x; }
    if (best && best.deg <= lim) out.push({ type: "pair", a, b, ...best });
  }
  return out.filter(x => !out.some(y => y !== x && y.a === x.a && y.b === x.b && abs(y.t - x.t) < 4 * DAY && y.deg < x.deg));   // only the closest night of a run
}
/** Mars, Jupiter or Saturn opposite the sun: at its nearest and brightest, up all night */
function oppositions(t, days) {
  const out = []; for (const k of ["mars", "jupiter", "saturn"]) { const g = x => wrap(planetEcl(k, x).lon - sunEcl(x).lon - 180); let v = g(t - DAY); for (let x = t; x <= t + days * DAY; x += DAY) { const w = g(x); if (abs(v) < 20 && (v > 0) !== (w > 0)) { out.push({ type: "opposition", k, t: root(g, x - DAY, x, MIN) }); break; } v = w; } }
  return out;
}
/** eclipses that can be seen from the house. moon: how much of it goes into the dark shadow; sun: how much is covered at most */
export function eclipses(t, days, at) {
  const out = [];
  for (let x = nextPhase(.5, t - DAY); x < t + days * DAY; x = nextPhase(.5, x + 20 * DAY)) {
    if (abs(moonEcl(x).lat) > 1.2) continue;
    const mag = y => { const m = moonEcl(y), s = sunEcl(y), r = moonR(m.km), pm = asin(6378.14 / m.km) / RAD, ps = asin(6378.14 / s.km) / RAD, u = 1.01 * (pm + ps - sunR(s.km)) + .002, d = Math.hypot(wrap(m.lon - s.lon - 180) * cos(m.lat * RAD), m.lat); return (u + r - d) / (2 * r); };
    let best = { t: x, m: -9 }, from = null, to = null, seen = false; for (let y = x - 180 * MIN; y <= x + 180 * MIN; y += 2 * MIN) { const m = mag(y); if (m > best.m) best = { t: y, m }; if (m > 0) { from ??= y; to = y; if (where("moon", y, at).alt > 2) seen = true; } }
    if (best.m > .03 && seen && to > t) out.push({ type: "lunar", t: best.t, from, to, total: best.m >= 1, part: min(1, best.m), up: where("moon", best.t, at).alt > 0 });
  }
  for (let x = nextPhase(0, t - DAY); x < t + days * DAY; x = nextPhase(0, x + 20 * DAY)) {
    if (abs(moonEcl(x).lat) > 1.6) continue;
    let best = null, from = null, to = null; for (let y = x - 240 * MIN; y <= x + 240 * MIN; y += 2 * MIN) {
      const s = where("sun", y, at); if (s.alt < 0) continue;
      const d = apart(where("moon", y, at), s), rs = sunR(sunEcl(y).km), rm = moonR(moonEcl(y).km) * 1.008, m = (rs + rm - d) / (2 * rs); if (m <= 0) continue; from ??= y; to = y; if (!best || m > best.m) best = { t: y, m, total: d <= rm - rs };
    }
    if (best && best.m > .03 && to > t) out.push({ type: "solar", t: best.t, from, to, total: best.total, part: min(1, best.m) });
  }
  return out;
}
/** everything special from now on, in order: showers, meetings and oppositions for the coming weeks, full moons, and the eclipses of two years */
export function special(t, at, days = 45) {
  const nights = []; for (let n = 0; n < days; n++) { const w = nightOf(n ? addDays(noon(t), n) : t, at); if (w && w.to > t && !nights.some(x => abs(x.from - w.from) < DAY / 2)) nights.push(w); }
  const full = []; for (let x = nextPhase(.5, t - DAY); x < t + days * DAY; x = nextPhase(.5, x + 20 * DAY)) if (x > t || sameDay(x, t)) full.push({ type: "full", t: x, ...fullMoon(x) });
  return [...showers(t, days, at), ...pairs(t, days, at, nights), ...oppositions(t, days), ...full, ...eclipses(t, 730, at)].sort((a, b) => a.t - b.t);
}
