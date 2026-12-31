// Settings → Appearance → Holidays and seasons (openFest in settings.js): what is on, each holiday by itself, where it shows, and a try-out of any of them in the preview
// on the left, at the time it is now or another one (p._festTry and p._festTime, never saved; fest.js reads it while this page is open).
import { html, nothing } from "lit";
import { t, locale, timeOpts } from "./i18n.js";
import { field, check, ofDomains, houseLock } from "./settings.js";
import { FESTS, holidayName, holidayWhen, holidayOn, seasonName, festMark } from "./fest.js";

/** the birthday calendars: the same choice as in the settings of the birthday card, for the whole house */
function calendars(p, d, fdiv, set) {
  const cals = ofDomains(p.hass, "calendar"), b = d.home?.birthdays || {}, sel = b.calendars || [];
  return fdiv(t("Verjaardagskalenders"), cals.length ? houseLock(html`<div class="chips">${cals.map(c => { const on = sel.includes(c.entity_id); return html`<button class=${on ? "on" : ""} title=${c.entity_id} @click=${() => set("home", { ...(d.home || {}), birthdays: { ...b, calendars: on ? sel.filter(x => x !== c.entity_id) : [...sel, c.entity_id] } })}>${c.attributes.friendly_name || c.entity_id}</button>`; })}</div>`) : html`<small>${t("Geen agenda's gevonden")}</small>`, t("alles in deze agenda's telt als een verjaardag; ook voor de verjaardagenkaart"));
}
/** h = the settings page's own helpers: { grp, fdiv, number, set } */
export function festSettings(p, d, { grp, fdiv, set }) {
  const f = d.fest || {}, on = !!(f.seasons || f.days), pick = p._festTry ?? null;
  const put = patch => { const n = { ...f, ...patch }; for (const k of Object.keys(n)) if (n[k] === undefined) delete n[k]; set("fest", Object.keys(n).length ? n : undefined); };
  /** only what differs from the default is kept, so a house that moves to another country follows its own days */
  const day = (k, v) => { const n = { ...(f.day || {}), [k]: v }; if (holidayOn(p, {}, k) === v) delete n[k]; put({ day: Object.keys(n).length ? n : undefined }); };
  const look = v => { p._festTry = v; if (v == null) p._festTime = null; p.requestUpdate(); };
  const now = new Date(), tm = p._festTime ?? now.getHours() * 60 + now.getMinutes(), clock = m => new Date(2026, 0, 1, 0, m).toLocaleTimeString(locale(), timeOpts()), time = v => { p._festTime = v; p.requestUpdate(); };
  const where = (k, label, sub) => field(label, check(f[k] !== false, v => put({ [k]: v ? undefined : false })), sub);
  return html`
    ${grp(t("Bekijken"), () => html`<div class="chips"><button class=${pick == null ? "on" : ""} @click=${() => look(null)}>${t("Nu")}</button>${FESTS.map(k => html`<button class=${pick === k ? "on" : ""} @click=${() => look(k)}>${holidayName(k)}</button>`)}${[1, 2, 3, 0].map(s => html`<button class=${pick === "s" + s ? "on" : ""} @click=${() => look("s" + s)}>${seasonName(s)}</button>`)}</div>
      ${pick == null ? nothing : field(t("Tijd"), html`<div class="svtry"><div class="svtryt"><input type="range" min="0" max="1435" step="5" aria-label=${t("Tijd")} .value=${String(tm)} @input=${e => time(+e.target.value)}><b>${clock(tm)}</b></div>${p._festTime != null ? html`<button class="svlive" @click=${() => time(null)}>${t("Terug naar nu")}</button>` : nothing}</div>`)}`, { foot: t("tik op een dag of een seizoen om te zien hoe het eruitziet, met het weer en de tijd van nu; je dashboard verandert er niet door") })}
    ${grp(t("De seizoenen"), () => field(t("De seizoenen"), check(!!f.seasons, v => put({ seasons: v || undefined })), t("bloesem, bloemen, vallende bladeren, rijp als het vriest")))}
    ${grp(t("Feestdagen"), () => html`
      ${field(t("Feestdagen"), check(!!f.days, v => put({ days: v || undefined })), t("versiering rond bijzondere dagen"))}
      ${f.days ? FESTS.map(k => html`<div class="festl">${festMark(k)}${field(holidayName(k), check(holidayOn(p, f, k), v => day(k, v)), holidayWhen(k))}</div>${k === "birthday" && holidayOn(p, f, k) ? calendars(p, d, fdiv, set) : nothing}`) : nothing}`)}
    ${on ? grp(t("Waar"), () => html`
      ${where("land", t("Levende landschappen"), t("als achtergrond en als schermbeveiliging"))}
      ${where("bg", t("Andere achtergronden"), t("je eigen foto, abstract of effen"))}
      ${where("cards", t("Op de kaarten"), t("figuren en een laagje sneeuw, gras of blaadjes op je kaarten, alleen op feestdagen"))}
      ${where("corners", t("In de hoeken van het scherm"), t("een tak van het seizoen; op feestdagen versiering die erbij hoort, zoals lampjes langs de bovenrand"))}
      ${where("bar", t("Slinger onder de bovenbalk"), t("lampjes, pompoentjes of vlaggetjes, alleen op feestdagen"))}
      ${where("home", t("Begroeting en logo"), t("de begroeting, de datum en een hoed op het logo"))}`) : nothing}`;
}
