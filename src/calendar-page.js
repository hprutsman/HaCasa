// The calendar page (Meer → Agenda, or a tab in the room bar): whole weeks under each other, one column per day, with a
// button per calendar to show or hide it. The first week is the one we are in; ‹ › pages by as many weeks as are shown.
// Nothing is cut off: a busy week grows and the page scrolls. On a phone the same days are a list.
import { html, nothing } from "lit";
import { classMap } from "lit/directives/class-map.js";
import { t, tn, locale } from "./i18n.js";
import { vpPhone } from "./util.js";
import { condIcon, ico } from "./cards.js";
import { fetchEvents } from "./extras2.js";
import { addDays, sod, hm, isAllDay, dayLabel, whenText, calName, calendarColorsOf } from "./calendar.js";

const WEEKS = [1, 2, 4], DAY = 86400000, REFRESH = 10 * 60000;
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

/** first day of the week (0 = Sunday), as set in the Home Assistant profile; "language" follows the language's region */
export function firstWeekday(hass) {
  const own = WEEKDAYS.indexOf(hass.locale?.first_weekday);
  if (own >= 0) return own;
  const lang = hass.locale?.language || hass.language || locale();
  try { const l = new Intl.Locale(lang), w = l.getWeekInfo?.() || l.weekInfo; if (w) return w.firstDay % 7; } catch { /* an odd language code */ }
  return /^en(-US|-CA)?$/.test(lang) ? 0 : 1;
}
const weekStart = (d, first) => { const x = sod(d); return addDays(x, -((x.getDay() - first + 7) % 7)); };

/** the events between two days. The panel keeps last week and the five after it (loadEvents); outside that the page fetches
 *  its own, kept until another range is asked for. null = still loading */
function rangeEvents(p, from, to) {
  const cals = p.home?.calendars || [];
  const w0 = addDays(weekStart(new Date(), 1), -7);
  if (from >= w0 && to <= addDays(w0, 42)) return p.events || null;
  const key = JSON.stringify([+from, +to, cals]), c = p._calRange;
  if (c?.key !== key || Date.now() - c.at > REFRESH) {
    const mine = p._calRange = { key, at: Date.now(), events: c?.key === key ? c.events : null };
    fetchEvents(p.hass, cals, Math.round((to - from) / DAY), new Date(from)).then(events => { if (p._calRange === mine) { mine.events = events; if (events.failed?.length) mine.at = Date.now() - REFRESH + 60000; p.requestUpdate(); } });
  }
  return p._calRange.events;
}

/** the same appointment in more than one calendar is shown once, with a dot per calendar */
export function mergeEvents(events) {
  const out = new Map();
  for (const ev of events) {
    const k = `${+ev.start}|${+ev.end}|${(ev.summary || "").trim().toLowerCase()}`, has = out.get(k);
    if (!has) out.set(k, { ...ev, cals: [ev.cal] });
    else { if (!has.cals.includes(ev.cal)) has.cals.push(ev.cal); has.location ||= ev.location; has.description ||= ev.description; }
  }
  return [...out.values()];
}

/** all-day events of one week as bars: columns a to b (b not included) and the first free line r */
export function weekBars(events, first) {
  const lines = [], idx = d => Math.round((sod(d) - first) / DAY);   // rounded: a day is 23 or 25 h when the clock changes
  return events.map(ev => ({ ev, a: Math.max(0, idx(ev.start)), b: Math.min(7, idx(ev.end) + (ev.end > sod(ev.end) ? 1 : 0)) }))
    .map(x => ({ ...x, b: Math.max(x.a + 1, x.b) })).sort((x, y) => x.a - y.a || y.b - x.b)
    .map(x => { let r = lines.findIndex(end => end <= x.a); if (r < 0) r = lines.length; lines[r] = x.b; return { ...x, r }; });
}

/** the photo of the person a calendar is named after ("Emma" for Emma Jansen), or null */
function calFace(p, cal) {
  const n = calName(p, cal).trim().toLowerCase();
  const who = Object.values(p.hass.states).find(s => s.entity_id.startsWith("person.") && s.attributes.entity_picture && [s.attributes.friendly_name, s.attributes.friendly_name?.split(" ")[0]].some(x => x?.toLowerCase() === n));
  return who?.attributes.entity_picture || null;
}

const dots = (ev, colors) => ev.cals.length > 1 ? html`<span class="cpd">${ev.cals.map(c => html`<i style=${`--c:${colors.get(c)}`}></i>`)}</span>` : nothing;

export function calendarPage(p) {
  const now = new Date(), today = sod(now), st = p.pageFilter?.agenda || {}, off = st.off || 0, hide = new Set(st.hide || []);
  const set = patch => { p.pageFilter = { ...(p.pageFilter || {}), agenda: { ...st, ...patch } }; };
  const cals = p.home?.calendars || [], weeks = WEEKS.includes(p.config.calendarPage?.weeks) ? p.config.calendarPage.weeks : 2;
  const first = addDays(weekStart(now, firstWeekday(p.hass)), off * weeks * 7), last = addDays(first, weeks * 7);
  const loaded = cals.length ? rangeEvents(p, first, last) : [], colors = calendarColorsOf(p, cals);
  const events = mergeEvents((loaded || []).filter(ev => !hide.has(ev.cal) && ev.start < last && ev.end > first)), color = ev => colors.get(ev.cals[0]);
  const open = (day, ev) => p.openPopup({ type: "calday", day, ev, events: events.filter(x => x.start < addDays(day, 1) && x.end > day) });
  const short = d => d.toLocaleDateString(locale(), { day: "numeric", month: "short" });

  const wx = new Map((p.wx?.daily || []).map(f => [+sod(new Date(f.datetime)), f]));   // the weather of the coming days, in the head of the day
  const tools = html`<div class="seg pseg cpnav"><button title=${t("Vorige")} aria-label=${t("Vorige")} @click=${() => set({ off: off - 1 })}><ha-icon icon="mdi:chevron-left"></ha-icon></button><button class=${off ? "" : "on"} @click=${() => set({ off: 0 })}>${t("Vandaag")}</button><button title=${t("Volgende")} aria-label=${t("Volgende")} @click=${() => set({ off: off + 1 })}><ha-icon icon="mdi:chevron-right"></ha-icon></button></div>
    <div class="seg pseg">${WEEKS.map(n => html`<button class=${n === weeks ? "on" : ""} @click=${() => { set({ off: 0 }); p.saveUser({ calendarPage: { ...(p.userConfig?.calendarPage || {}), weeks: n } }); }}>${tn(n, "{n} week", "{n} weken")}</button>`)}</div>`;
  const who = cals.length > 1 ? html`<div class="ppills cpcals">${cals.map(c => { const face = calFace(p, c), on = !hide.has(c);
    return html`<button class=${on ? "on" : ""} style=${`--c:${colors.get(c)}`} aria-pressed=${on ? "true" : "false"} @click=${() => set({ hide: on ? [...hide, c] : [...hide].filter(x => x !== c) })}>${face ? html`<img src=${face} alt="">` : html`<i></i>`}${calName(p, c)}</button>`; })}</div>` : nothing;

  const body = !cals.length ? html`<div class="cpnone">${t("Geen agenda gekozen")}<small>${t("Kies ze bij Instellingen → Verbindingen → Agenda's")}</small></div>`
    : vpPhone() ? phoneList() : html`<div class=${classMap({ cp: true, wait: !loaded })} style=${`--w:${weeks}`}>
      <div class="cph">${Array.from({ length: 7 }, (_, i) => html`<span>${addDays(first, i).toLocaleDateString(locale(), { weekday: "long" })}</span>`)}</div>
      ${Array.from({ length: weeks }, (_, w) => week(addDays(first, w * 7)))}</div>`;

  function week(start) {
    const end = addDays(start, 7), days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
    const mine = events.filter(ev => ev.start < end && ev.end > start), bars = weekBars(mine.filter(isAllDay), start), timed = mine.filter(ev => !isAllDay(ev));
    const lines = Math.max(0, ...bars.map(x => x.r + 1));
    // a night shift is listed on the evening it starts; when that was before this week, on the first day
    const onDay = (d, i) => timed.filter(ev => ev.start < addDays(d, 1) && (ev.start >= d || i === 0)).sort((a, b) => a.start - b.start);
    return html`<div class="cpw" style=${`grid-template-rows:auto ${lines ? `repeat(${lines},auto) ` : ""}1fr`}>
      ${days.map((d, i) => html`<div class=${classMap({ cpc: true, today: +d === +today, past: d < today })} style=${`grid-column:${i + 1}`} @click=${() => open(d)}></div>`)}
      ${days.map((d, i) => html`<div class=${classMap({ cpn: true, today: +d === +today, past: d < today })} style=${`grid-column:${i + 1}`}><b>${d.getDate()}</b>${d.getDate() === 1 || +d === +first ? html`<span>${d.toLocaleDateString(locale(), { month: "short" })}</span>` : nothing}${wx.has(+d) && d >= today ? html`<em>${ico(condIcon(wx.get(+d).condition))}${Math.round(wx.get(+d).temperature)}°</em>` : nothing}</div>`)}
      ${bars.map(({ ev, a, b, r }) => html`<button class=${classMap({ cpe: true, bar: true, past: ev.end <= today, l: ev.start < start, r: ev.end > end })} style=${`--c:${color(ev)};grid-column:${a + 1}/${b + 1};grid-row:${r + 2}`} @click=${() => open(addDays(start, a), ev)}><span>${ev.summary}</span>${dots(ev, colors)}</button>`)}
      ${days.map((d, i) => html`<div class="cpt" style=${`grid-column:${i + 1};grid-row:${lines + 2}`}>${onDay(d, i).map(ev => html`<button class=${classMap({ cpe: true, past: ev.end <= now, now: ev.start <= now && ev.end > now })} style=${`--c:${color(ev)}`} @click=${() => open(d, ev)}><small>${hm(ev.start)}${dots(ev, colors)}</small><span>${ev.summary}</span></button>`)}</div>`)}
    </div>`;
  }
  function phoneList() {
    const days = Array.from({ length: weeks * 7 }, (_, i) => addDays(first, i)).filter(d => d >= today || off < 0);
    const groups = days.map(d => [d, events.filter(ev => ev.start < addDays(d, 1) && ev.end > d).sort((a, b) => isAllDay(b) - isAllDay(a) || a.start - b.start)]).filter(([, l]) => l.length);
    if (!loaded) return html`<div class="cpnone">${t("Laden…")}</div>`;
    return groups.length ? html`<div class="cpl">${groups.map(([d, l]) => html`<h3>${dayLabel(d)}${Math.abs(d - today) < 1.5 * DAY ? html`<b>${short(d)}</b>` : nothing}</h3>${l.map(ev => html`<button class=${classMap({ cpe: true, now: !isAllDay(ev) && ev.start <= now && ev.end > now })} style=${`--c:${color(ev)}`} @click=${() => open(d, ev)}><small>${isAllDay(ev) ? t("hele dag") : hm(ev.start)}${dots(ev, colors)}</small><span>${ev.summary}</span></button>`)}`)}</div>`
      : html`<div class="cpnone">${t("Niets gepland in deze periode")}</div>`;
  }
  return { sub: `${short(first)} – ${short(addDays(last, -1))}`, tools, body: html`${who}${body}` };
}

/** a tap on an appointment: its details; a tap on a day: everything on that day */
export function calDayPopup(p, pop, ui) {
  const { ev, day, events } = pop, colors = calendarColorsOf(p, p.home?.calendars || []);
  if (ev) return ui.wrap(ev.cals.map(c => calName(p, c)).join(", "), ev.summary, whenText(ev), html`
    ${ev.location ? html`<ul>${ui.li("mdi:map-marker-outline", ev.location, "")}</ul>` : nothing}
    ${ev.description ? html`<p class="cpdesc">${ev.description}</p>` : nothing}
    ${events.length > 1 ? html`<div class="chips cpmore"><button @click=${() => p.openPopup({ ...pop, ev: undefined })}>${t("Hele dag bekijken")}</button></div>` : nothing}`);
  const list = [...events].sort((a, b) => isAllDay(b) - isAllDay(a) || a.start - b.start);
  return ui.wrap(t("Agenda"), dayLabel(day), list.length ? tn(list.length, "{n} afspraak", "{n} afspraken") : t("Niets gepland"),
    list.length ? html`<div class="cpl">${list.map(x => html`<button class="cpe" style=${`--c:${colors.get(x.cals[0])}`} @click=${() => p.openPopup({ ...pop, ev: x })}><small>${isAllDay(x) ? t("hele dag") : `${hm(x.start)} – ${hm(x.end)}`}${dots(x, colors)}</small><span>${x.summary}</span></button>`)}</div>` : nothing);
}

export const calendarPageStyles = `
  @media (max-width:1200px){ .ptools:has(.cpnav) .hab span{display:none} }
  .cpnav button ha-icon{--mdc-icon-size:20px;display:block}
  .cpcals button{padding-left:8px;opacity:.55}
  .cpcals button.on{opacity:1}
  .cpcals button i{width:12px;height:12px;border-radius:50%;margin:0 2px 0 4px;box-shadow:inset 0 0 0 2px var(--c)}
  .cpcals button.on i{background:var(--c)}
  .cpcals button img{width:24px;height:24px;border-radius:50%;object-fit:cover;box-shadow:0 0 0 2px var(--c)}
  .cp{margin-top:18px;border-radius:var(--r);border:1px solid var(--line);background:var(--hc-fill-2);box-shadow:var(--hc-highlight);backdrop-filter:blur(var(--hc-blur)) saturate(1.2);-webkit-backdrop-filter:blur(var(--hc-blur)) saturate(1.2);overflow:hidden;transition:opacity .2s}
  .cp.wait{opacity:.5}
  /* over a background of its own the glass blurs the photo, as the cards of a room do: that needs the page without its mask (a mask keeps what lies behind the page out of reach) */
  .bg:not(.plain,.out)~.page:has(.cpcals,.cp,.cpl){-webkit-mask-image:none;mask-image:none}
  .bg:not(.plain,.out)~.page .cpl .cpe{backdrop-filter:blur(var(--hc-blur));-webkit-backdrop-filter:blur(var(--hc-blur))}
  .cph{display:grid;grid-template-columns:repeat(7,minmax(0,1fr))}
  .cph span{padding:10px 6px;text-align:center;font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:var(--fg-3);overflow:hidden;text-overflow:ellipsis}
  .cpw{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));row-gap:3px;min-height:max(110px,calc((100dvh - 430px) / var(--w)));border-top:1px solid var(--line)}
  .cpc{grid-row:1/-1;cursor:pointer}
  .cpc+.cpc{border-left:1px solid var(--hc-line-soft)}
  .cpc.today{background:var(--hc-fill-3)}
  .cpn,.cpt,.cpw .cpe{z-index:1}
  .cpn{grid-row:1;display:flex;align-items:center;gap:5px;padding:6px 6px 2px;pointer-events:none;font-size:12px;font-weight:600;color:var(--fg-2)}
  .cpn b{min-width:26px;height:26px;line-height:26px;text-align:center;border-radius:50%;font-size:15px;color:var(--hc-ink)}
  .cpn.today b{background:var(--hc-ink);color:var(--hc-ink-inverse)}
  .cpn em{margin-left:auto;display:inline-flex;align-items:center;gap:4px;font-style:normal;color:var(--fg-3)}
  .cpn em ha-icon,.cpn em img.ico{width:16px;height:16px;--mdc-icon-size:16px}
  .cpn.past{opacity:.5}
  .cpt{display:flex;flex-direction:column;gap:3px;padding:0 4px 8px;min-width:0;pointer-events:none}
  .cpt .cpe{pointer-events:auto}
  .cpe{display:block;min-width:0;border:0;border-left:3px solid var(--c);border-radius:var(--hc-radius-sm);padding:4px 7px;text-align:left;font:inherit;font-size:13px;font-weight:600;line-height:1.25;color:var(--hc-ink);background:color-mix(in srgb,var(--c) 30%,transparent);cursor:pointer}
  .cpe span{overflow-wrap:anywhere}
  .cpe small{display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:11px;font-weight:600;color:var(--fg-2)}
  .cpe.past{opacity:.5}
  .cpe.now{box-shadow:inset 0 0 0 1.5px var(--c)}
  .cpe.bar{display:flex;align-items:center;justify-content:space-between;gap:6px;margin:0 4px;background:color-mix(in srgb,var(--c) 50%,transparent)}
  .cpe.bar.l{margin-left:0;border-left:0;border-top-left-radius:0;border-bottom-left-radius:0}
  .cpe.bar.r{margin-right:0;border-top-right-radius:0;border-bottom-right-radius:0}
  .cpd{display:inline-flex;gap:3px;flex:none}
  .cpd i{width:7px;height:7px;border-radius:50%;background:var(--c)}
  .cpl{display:flex;flex-direction:column;gap:4px;margin-top:14px}
  .cpl h3{display:flex;justify-content:space-between;margin:14px 2px 2px;font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:var(--fg-2)}
  .cpl h3 b{font-weight:600;letter-spacing:0;text-transform:none;color:var(--fg-3)}
  .cpl .cpe{padding:9px 12px;font-size:14px}
  .cpnone{margin-top:40px;text-align:center;font-size:15px;font-weight:600;color:var(--fg-2)}
  .cpnone small{display:block;margin-top:6px;font-size:13px;font-weight:500;color:var(--fg-3)}
  .popup .cpdesc{margin-top:14px;font-size:14px;line-height:1.5;color:var(--fg-2);white-space:pre-line;overflow-wrap:anywhere}
  .popup .cpmore{margin-top:16px}
  @media (max-width:900px){ .cpcals{flex-wrap:wrap} .cpcals button{height:34px} .ptools:has(.cpnav){flex-wrap:wrap} .ptools:has(.cpnav) .hab{display:none} .ptools:has(.cpnav) .pseg{height:40px} .ptools:has(.cpnav) .pseg button{padding:0 11px} }
`;
