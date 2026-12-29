// The two things in the sky that can't be worked out ahead: the space station (its orbit is adjusted now and then) and the
// northern lights (they follow the sun's storms). The orbit comes from CelesTrak, else wheretheiss.at, and the forecast of
// the storms (Kp, 0 to 9) from NOAA: public files, the same for everyone. Where the house stands is never sent; when the
// station can be seen from it, and how likely the lights are there, is worked out here.
import { where } from "./heavens.js";
const RAD = Math.PI / 180, DAY = 864e5, MIN = 6e4, HOUR = 36e5, RE = 6378.137, J2 = 1.08262998e-3, MU = 398600.8;
const { sin, cos, sqrt, atan2, asin, max, min } = Math, mod = (a, n) => ((a % n) + n) % n;

/* ---------- the orbit ---------- */
/** the elements from CelesTrak's JSON or from the two lines every satellite is published with; null when they make no sense */
export function readOrbit(x) {
  let o;
  if (Array.isArray(x)) x = x[0];
  if (x?.EPOCH) o = { t: Date.parse(x.EPOCH + "Z"), n: +x.MEAN_MOTION, e: +x.ECCENTRICITY, i: +x.INCLINATION, node: +x.RA_OF_ASC_NODE, w: +x.ARG_OF_PERICENTER, m: +x.MEAN_ANOMALY, dn: +x.MEAN_MOTION_DOT };
  else if (x?.line1 && x?.line2) { const a = x.line1, b = x.line2, yy = +a.slice(18, 20); o = { t: Date.UTC(yy < 57 ? 2000 + yy : 1900 + yy, 0, 1) + (+a.slice(20, 32) - 1) * DAY, n: +b.slice(52, 63), e: +("0." + b.slice(26, 33)), i: +b.slice(8, 16), node: +b.slice(17, 25), w: +b.slice(34, 42), m: +b.slice(43, 51), dn: +a.slice(33, 43) }; }
  return o && Object.values(o).every(Number.isFinite) && o.n > 14 && o.n < 17 ? o : null;
}
/** where it is, km from the middle of the earth along the axes of the stars: the pull of the bulging equator and the drag of
 *  the air as in SGP4 (its largest terms), good to a few km for some days */
export function orbitAt(o, t) {
  const d = (t - o.t) / DAY, i0 = o.i * RAD, c = cos(i0), n0 = o.n * 2 * Math.PI / 86400, b2 = 1 - o.e * o.e;
  const a1 = Math.cbrt(MU / (n0 * n0)), del = .75 * J2 * (RE / a1) ** 2 * (3 * c * c - 1) / b2 ** 1.5, a = a1 * (1 - del / 3 - del * del), p = a * b2, k = J2 * (RE / p) ** 2, rate = o.n * 360;
  const node = o.node - 1.5 * k * c * rate * d, w = o.w + .75 * k * (5 * c * c - 1) * rate * d, M = mod(o.m + rate * d + o.dn * 360 * d * d, 360) * RAD; let E = M; for (let n = 0; n < 5; n++) E = M + o.e * sin(E);
  const u0 = atan2(sqrt(b2) * sin(E), cos(E) - o.e) + w * RAD, r0 = a * (1 - o.e * cos(E)), h = k / 2, s2 = sin(2 * u0), c2 = cos(2 * u0);
  const r = r0 * (1 - 1.5 * h * (3 * c * c - 1)) + .5 * h * p * (1 - c * c) * c2, u = u0 - .25 * h * (7 * c * c - 1) * s2, N = node * RAD + 1.5 * h * c * s2, i = i0 + 1.5 * h * c * sin(i0) * c2;
  return [r * (cos(u) * cos(N) - sin(u) * cos(i) * sin(N)), r * (cos(u) * sin(N) + sin(u) * cos(i) * cos(N)), r * sin(u) * sin(i)];
}
const spin = t => (280.46061837 + 360.98564736629 * (t / DAY + 2440587.5 - 2451545)) * RAD;
/** the point on earth right under it (only to check the sums with): [lat, lng] */
export function under(o, t) { const [x, y, z] = orbitAt(o, t), g = atan2(z, Math.hypot(x, y)); return [Math.atan(Math.tan(g) / .99330562) / RAD, mod(atan2(y, x) - spin(t) + Math.PI, 2 * Math.PI) / RAD - 180]; }
/** height and direction from the house, how far, and whether the sun shines on it */
export function stationAt(o, t, [lat, lng]) {
  const s = orbitAt(o, t), th = spin(t) + lng * RAD, f = lat * RAD, q = RE / sqrt(1 - .00669438 * sin(f) ** 2), h = [q * cos(f) * cos(th), q * cos(f) * sin(th), q * .99330562 * sin(f)], v = s.map((x, n) => x - h[n]), km = Math.hypot(...v);
  const up = (v[0] * cos(f) * cos(th) + v[1] * cos(f) * sin(th) + v[2] * sin(f)) / km, north = -v[0] * sin(f) * cos(th) - v[1] * sin(f) * sin(th) + v[2] * cos(f), east = -v[0] * sin(th) + v[1] * cos(th);
  const T = (t / DAY + 2440587.5 - 2451545) / 36525, M = (357.529 + 35999.05 * T) * RAD, L = (280.466 + 36000.77 * T + 1.915 * sin(M) + .02 * sin(2 * M)) * RAD, sun = [cos(L), .91748 * sin(L), .39778 * sin(L)], along = s[0] * sun[0] + s[1] * sun[1] + s[2] * sun[2];
  return { alt: asin(up) / RAD, az: mod(atan2(east, north) / RAD, 360), km, lit: along > 0 || Math.hypot(s[0] - along * sun[0], s[1] - along * sun[1], s[2] - along * sun[2]) > RE + 20 };
}
/** the times it crosses the dark sky of the house while the sun still shines on it, high enough to stand out: { type, t, from, to, az, best } */
export function passes(o, t, at, days = 4) {
  const out = []; let cur = null, dark = false, next = 0; const step = 20000;
  for (let x = t - 10 * MIN; x < t + days * DAY; x += step) {
    if (x >= next) { dark = where("sun", x, at).alt < -5; next = x + 5 * MIN; }
    const s = dark ? stationAt(o, x, at) : null, see = s && s.alt > 10 && s.lit;
    if (see) { cur ||= { type: "iss", from: x, start: s, best: { t: x, ...s } }; cur.to = x; cur.end = s; if (s.alt > cur.best.alt) cur.best = { t: x, ...s }; }
    else { if (cur && cur.best.alt >= 20 && cur.to - cur.from >= MIN && cur.to > t) out.push({ ...cur, t: cur.from }); cur = null; if (s && s.alt < -20) x += 4 * MIN; }
  }
  return out;
}

/* ---------- the northern lights ---------- */
/** how near the magnetic pole the house is, in degrees of magnetic latitude (the pole of 2025: 80.7° north, 72.7° west) */
export function magLat([lat, lng]) { return asin(sin(lat * RAD) * sin(80.7 * RAD) + cos(lat * RAD) * cos(80.7 * RAD) * cos((lng + 72.7) * RAD)) / RAD; }
/** the storm it takes: the lights stand overhead down to 66.5° less 2.05° for every step of Kp, and low on the horizon some 4° further */
export const kpNeeded = at => max(0, (66.5 - 4 - Math.abs(magLat(at))) / 2.05);
/** tonight's chance: { kp, need, level } with level 0 none, 1 perhaps, 2 good; null without a forecast, or too near the equator to ever see them */
export function aurora(kp, night, at) {
  const need = kpNeeded(at); if (!kp?.length || !night || need > 9) return null;
  const on = kp.filter(([t]) => t + 3 * HOUR > night.from && t < night.to); if (!on.length) return null;
  const top = on.reduce((a, b) => b[1] > a[1] ? b : a); return { type: "aurora", south: at[0] < 0, kp: top[1], need, level: top[1] >= need + 1.5 ? 2 : top[1] >= need ? 1 : 0, t: min(max(top[0] + 1.5 * HOUR, night.from), night.to), from: max(top[0], night.from), to: min(top[0] + 3 * HOUR, night.to) };
}

/* ---------- fetching: seldom, once for all the cards, and kept in the browser ---------- */
const KEY = "hacasa_sky", live = { orbit: null, kp: null }, asked = {}, waiting = new Set(); let read = false;
const json = async url => { const c = new AbortController(), k = setTimeout(() => c.abort(), 12000); try { const r = await fetch(url, { signal: c.signal, credentials: "omit", referrerPolicy: "no-referrer" }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return await r.json(); } finally { clearTimeout(k); } };
const GET = {
  orbit: [8 * HOUR, async () => { for (const u of ["https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=json", "https://api.wheretheiss.at/v1/satellites/25544/tles"]) try { const o = readOrbit(await json(u)); if (o) return o; } catch { /* the next one */ } return null; }],
  kp: [2 * HOUR, async () => { const l = (await json("https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json")).map(x => Array.isArray(x) ? [Date.parse(x[0].replace(" ", "T") + "Z"), +x[1]] : [Date.parse(x.time_tag + "Z"), +x.kp]).filter(x => x.every(Number.isFinite)); return l.length ? l : null; }],
};
/** what is known now: { orbit, kp, stamp }. Asks for something newer when it is time, and draws the panel again when that is in */
export function skyLive(p) {
  if (!read) { read = true; try { Object.assign(live, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch { /* nothing kept */ } }
  const now = Date.now();
  for (const [k, [every, get]] of Object.entries(GET)) {
    if (live[k]?.at > now - every && live[k].at <= now) continue;
    waiting.add(p); if (asked[k] > now - 20 * MIN && asked[k] <= now) continue;   // failed a moment ago, or still on its way
    asked[k] = now; get().then(v => { if (!v) return; live[k] = { at: Date.now(), v }; try { localStorage.setItem(KEY, JSON.stringify(live)); } catch { /* private window */ } for (const x of waiting) x.requestUpdate?.(); waiting.clear(); }).catch(() => {});
  }
  const o = live.orbit?.v; return { orbit: o && Math.abs(now - o.t) < 10 * DAY ? o : null, kp: live.kp && now - live.kp.at < DAY ? live.kp.v : null, stamp: `${live.orbit?.at}|${live.kp?.at}` };
}
