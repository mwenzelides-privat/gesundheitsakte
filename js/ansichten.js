// Alle Ansichten der App. Jede Funktion liefert HTML für den Inhaltsbereich.
import { Z, dateiLink, duplikatVon } from './speicher.js';
import { googleDrive } from './drive.js';
import { VERSION, STAND } from './konfig.js';
import { esc, datum, tag, tageBis, relativ, svg, MON, MON_LANG, WT, WOCHE, WT_NAME, WT_LANG, heute, iso } from './hilfen.js';
import { finde, kat, faecher, katVonTermin, alter, vorsorgeLage, V_TEXT, V_RANG, STATUS_ERKRANKUNG, offen, zeitenText } from './modell.js';
import { personenVorschlaege, norm } from './kalender.js';
import { kiBereit, kiGeprueft, wirdAusgewertet, kosten, offeneDokumente, stapelStand, fehlgeschlageneDokumente, STUFE_TEXT } from './auswertung.js';
import { tkAbgleich, tkQuartale, tkWirdGelesen, qText } from './tk.js';
import { SCHWERPUNKTE, schwerpunkt, gehoertZu, schwerpunkteVon, erkrankungenVon, blutdruckMessungen, gewichtVerlauf, messquelle, QUELLE_TEXT, liniendiagramm, saeulenQuartale, spannenJahre } from './schwerpunkte.js';
import { erinnerungenAn, VORLAUF_STANDARD } from './erinnerungen.js';
import { besprechenOffen, besprechenGeplant } from './besprechen.js';

const A = () => Z.akte;
const arzt = id => finde(A(), 'aerzte', id);
const erk = id => finde(A(), 'erkrankungen', id);
const catStyle = k => `style="--h:${kat(A(), k).h}"`;
export const chip = k => k ? `<span class="chip cat" ${catStyle(k)}>${esc(kat(A(), k).name)}</span>` : '';
const mark = (k, gross) => `<span class="mono-mark cat${gross ? ' gross' : ''}" ${catStyle(k)} aria-hidden="true">${esc(kat(A(), k).kurz)}</span>`;
const nachDatum = (a, b) => (a.datum || a.von || '').localeCompare(b.datum || b.von || '');
const neuKnopf = (typ, text) => `<button class="btn" data-neu="${typ}">${svg('plus')}${text}</button>`;
const leer = (text, typ, knopf) => `<div class="leer"><p>${text}</p>${typ ? neuKnopf(typ, knopf) : ''}</div>`;

const BEISPIEL = () => Z.modus === 'beispiel'
  ? `<div class="proto"><b>Beispieldaten.</b> Alle Personen, Praxen und Werte sind erfunden. Änderungen werden nicht gespeichert.${googleDrive.eingerichtet() ? ' <button class="link" data-aktion="verbinden">Mit Google verbinden</button>' : ''}</div>` : '';

// ======================================================================
//  Begrüßung und Einrichtung
// ======================================================================
export function ansichtBegruessung() {
  const eingerichtet = googleDrive.eingerichtet() || new URLSearchParams(location.search).has('test');
  return `<div class="begruessung">
    <img class="brand-icon" src="icons/icon-192.png" alt="" width="76" height="76" style="width:76px;height:76px;border-radius:17px">
    <h1>Gesundheitsakte</h1>
    <p>Deine Krankengeschichte, Befunde, Arzttermine und Vorsorge an einem Ort. Die Daten liegen ausschließlich in deinem privaten Google Drive im Ordner <span class="mono">60 Gesundheit/Gesundheitsakte</span>.</p>
    <div class="knoepfe mitte">
      ${eingerichtet ? `<button class="btn primaer gross" data-aktion="verbinden">${svg('wolke')}Mit privatem Google-Konto anmelden</button>` : ''}
      <button class="btn gross" data-aktion="beispiel">Beispieldaten ansehen</button>
    </div>
    ${eingerichtet ? '' : `<p class="hinweis-box">Die Google-Anmeldung ist noch nicht eingerichtet. Dafür fehlt die Client-ID aus der Google Cloud Console (Anleitung in <span class="mono">LIESMICH.md</span>). Bis dahin kannst du die App mit Beispieldaten ausprobieren.</p>`}
    ${Z.status === 'fehler' || (Z.meldung && Z.status === 'getrennt') ? `<p class="hinweis-box fehler">${esc(Z.meldung)}</p>` : ''}
    <p class="small muted">Version ${VERSION} · ${STAND}</p>
  </div>`;
}

export function ansichtEinrichtung() {
  return `<div class="kopf"><div><h1>Neue Akte anlegen</h1><p>Angemeldet als <b>${esc(Z.konto?.email)}</b>. In deinem Drive gibt es noch keine Akte. Mit Jahrgang und Geschlecht stellt die App die passenden Vorsorgeuntersuchungen zusammen.</p></div></div>
  <section class="panel" style="max-width:620px">${formularProfil(true)}</section>`;
}

export function formularProfil(neu) {
  const p = A()?.profil || { kasse: 'Techniker Krankenkasse' };
  return `<form data-form="profil" class="formular" novalidate>
    <div class="feldreihe">
      <div class="feld"><label for="p-name">Name</label><input id="p-name" name="name" value="${esc(p.name)}" autocomplete="name"></div>
      <div class="feld"><label for="p-rufname">Anrede in der App</label><input id="p-rufname" name="rufname" value="${esc(p.rufname || '')}" placeholder="${esc(rufname(p) || 'z. B. Max')}" autocomplete="given-name"><span class="hilfe">leer = Vorname ohne Titel</span></div>
    </div>
    <div class="feldreihe">
      <div class="feld"><label for="p-jahrgang">Jahrgang *</label><input id="p-jahrgang" name="jahrgang" type="number" min="1900" max="${heute().getFullYear()}" inputmode="numeric" value="${esc(p.jahrgang ?? '')}" required></div>
      <div class="feld"><label for="p-geschlecht">Geschlecht *</label><select id="p-geschlecht" name="geschlecht" required>
        <option value="">bitte wählen</option>${['männlich', 'weiblich', 'divers'].map(g => `<option ${p.geschlecht === g ? 'selected' : ''}>${g}</option>`).join('')}</select></div>
    </div>
    <div class="feld"><label for="p-kasse">Krankenkasse</label><input id="p-kasse" name="kasse" value="${esc(p.kasse)}"></div>
    <p class="formular-fehler" hidden></p>
    <div class="knoepfe"><button class="btn primaer" type="submit">${neu ? 'Akte anlegen' : 'Speichern'}</button>${neu ? '' : '<button class="btn" type="button" data-zu>Abbrechen</button>'}</div>
  </form>`;
}

// ======================================================================
//  Übersicht
// ======================================================================
export function ansichtStart() {
  const a = A();
  const vs = a.vorsorge.map(v => ({ ...v, ...vorsorgeLage(a, v) }));
  const ueber = vs.filter(v => v.status === 'ueber');
  const bald = vs.filter(v => v.status === 'bald');
  const unbekannt = vs.filter(v => v.status === 'unbekannt');
  const naechste = a.termine.filter(t => tageBis(t.datum) >= 0).sort(nachDatum);
  const ohneArzt = naechste.filter(t => !t.arzt && !t.kat);
  const geaendert = a.aerzte.filter(x => x.aenderung);
  const wtag = heute().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  const schritte = [
    ['Profil ausgefüllt', !!a.profil.jahrgang, 'profil'],
    ['Ärzte erfasst', a.aerzte.length > 0, 'arzt'],
    ['Erkrankungen nachgetragen', a.erkrankungen.length > 0, 'erkrankung'],
    ['Letzte Vorsorge-Termine eingetragen', unbekannt.length === 0, null],
    ['Erste Dokumente abgelegt', a.dokumente.length > 0, 'dokument'],
  ];
  const ersteSchritte = schritte.some(s => !s[1]) ? `<section class="panel"><div class="panel-kopf"><h2>Erste Schritte</h2><span class="small muted">${schritte.filter(s => s[1]).length} von ${schritte.length} erledigt</span></div>
    <div class="liste">${schritte.map(([t, ok, typ]) => `<div class="zeile" style="align-items:center"><span class="haken ${ok ? 'ja' : ''}">${ok ? svg('haken') : ''}</span><div class="grow"><div class="t">${t}</div></div>
      ${ok ? '' : typ ? `<button class="btn klein" data-neu="${typ}">Erfassen</button>` : '<a class="btn klein" href="#vorsorge">Eintragen</a>'}</div>`).join('')}</div></section>` : '';

  const hinweise = [
    ...(Z.geteiltWartend ? [`<div class="hinweis warn"><span class="hinweis-icon">${svg('hochladen')}</span>
      <div><div class="t">${Z.geteiltWartend} geteilte ${Z.geteiltWartend === 1 ? 'Datei wartet' : 'Dateien warten'} auf die Ablage</div><div class="s">Nach dem Verbinden landen sie im Eingang.</div></div>
      <button class="btn klein primaer" data-aktion="verbinden">Verbinden</button></div>`] : []),
    ...(Z.modus === 'konto' && Z.ungespeichert && Z.status !== 'speichert' ? [`<div class="hinweis warn"><span class="hinweis-icon">${svg('wolke_aus')}</span>
      <div><div class="t">Änderungen sind noch nicht in Google Drive gespeichert</div><div class="s">Sie liegen sicher auf diesem Gerät und werden nach dem Verbinden übertragen.</div></div>
      <button class="btn klein primaer" data-aktion="verbinden">Verbinden</button></div>`] : []),
    ...ueber.map(v => {
      const ar = arzt(v.arzt);
      return `<div class="hinweis crit"><span class="hinweis-icon">${svg('vorsorge')}</span>
        <div><div class="t">${esc(v.name)} ist seit ${relativ(v.faellig).replace('vor ', '')} fällig</div>
        <div class="s">${ar ? [esc(ar.name), ar.tel ? `Tel. <span class="num">${esc(ar.tel)}</span>` : '', offen(ar).unbekannt ? '' : esc(offen(ar).text)].filter(Boolean).join(' · ') : 'Noch keine Praxis zugeordnet'}</div></div>
        ${ar ? `<button class="btn klein" data-arzt="${ar.id}">Praxis anzeigen</button>` : `<button class="btn klein" data-vorsorge="${v.id}">Zuordnen</button>`}</div>`;
    }),
    ...(unbekannt.length && a.aerzte.length ? [`<div class="hinweis plan"><span class="hinweis-icon">${svg('vorsorge')}</span>
      <div><div class="t">Bei ${unbekannt.length} Vorsorgeuntersuchungen fehlt das letzte Datum</div><div class="s">${esc(unbekannt.slice(0, 3).map(v => v.name).join(', '))}${unbekannt.length > 3 ? ' …' : ''}</div></div>
      <a class="btn klein" href="#vorsorge">Eintragen</a></div>`] : []),
    ...((Z.eingang || []).length ? [`<div class="hinweis info"><span class="hinweis-icon">${svg('eingang')}</span>
      <div><div class="t">${Z.eingang.length} ${Z.eingang.length === 1 ? 'Datei' : 'Dateien'} im Eingang</div><div class="s">In Google Drive unter Gesundheitsakte/00_Eingang, noch nicht eingeordnet</div></div>
      <a class="btn klein" href="#dokumente">Einordnen</a></div>`] : []),
    ...((Z.kalender?.kandidaten || []).length ? [`<div class="hinweis plan"><span class="hinweis-icon">${svg('kalender')}</span>
      <div><div class="t">${Z.kalender.kandidaten.length} Kalendereinträge könnten Arzttermine sein</div><div class="s">Bitte einem Arzt zuordnen oder als „kein Arzttermin“ markieren</div></div>
      <a class="btn klein" href="#termine">Ansehen</a></div>`] : []),
    ...geaendert.map(x => `<div class="hinweis warn"><span class="hinweis-icon">${svg('karte')}</span>
      <div><div class="t">Sprechzeiten geändert: ${esc(x.name)}</div>
      <div class="s">${WT_LANG[x.aenderung.tag]} jetzt ${zeitenText(x.zeiten[x.aenderung.tag])} (vorher ${esc(x.aenderung.alt)}) · laut Google Maps am ${datum(x.aenderung.datum)}</div></div>
      <button class="btn klein" data-arzt="${x.id}">Ansehen</button></div>`),
    ...ohneArzt.map(t => `<div class="hinweis plan"><span class="hinweis-icon">${svg('kalender')}</span>
      <div><div class="t">Termin „${esc(t.titel)}“ ohne Arzt</div><div class="s">${datum(t.datum)}${t.zeit ? ', ' + t.zeit + ' Uhr' : ''}</div></div>
      <button class="btn klein" data-termin="${t.id}">Zuordnen</button></div>`),
  ].join('');

  const zaehl = st => vs.filter(v => v.status === st).length;
  const aktive = a.erkrankungen.filter(e => e.status !== 'abgeschlossen').sort((x, y) => y.von.localeCompare(x.von));
  const zuletzt = [...a.dokumente].sort(nachDatum).reverse().slice(0, 5);

  const kv = a.einstellungen?.kiVerbrauch;
  const kostenKnopf = Z.modus === 'konto' && (kv || kiBereit()) ? `<button class="btn klein" data-aktion="ki-kosten" title="Kosten der Befund-Auswertung mit Claude">${svg('ki')}Claude-Kosten: ${dollar(kosten(kv))}</button>` : '';
  return `${BEISPIEL()}
  <div class="kopf"><div><h1>Guten Tag${Z.modus === 'konto' && rufname(a.profil) ? ', ' + esc(rufname(a.profil)) : ''}</h1><p>${wtag}${a.profil.jahrgang ? ` · Jahrgang ${a.profil.jahrgang}` : ''}${a.profil.kasse ? ' · ' + esc(a.profil.kasse) : ''}</p></div><div class="knoepfe"><button class="btn primaer" data-aktion="schnell" data-diktat>${svg('mikro')}Schnell erfassen</button>${kostenKnopf}</div></div>
  ${ersteSchritte}
  ${hinweise ? `<section class="hinweise" aria-label="Braucht Aufmerksamkeit">${hinweise}</section>` : ''}
  ${panelBesprechen(a)}
  ${spKacheln(a)}
  <div class="grid2">
    <div class="stack">
      <section class="panel"><div class="panel-kopf"><h2>Nächste Arzttermine</h2><a href="#termine">Alle Termine</a></div>
        ${naechste.length ? `<div class="liste">${naechste.slice(0, 4).map(terminZeile).join('')}</div>` : leer('Keine kommenden Termine eingetragen.', 'termin', 'Termin erfassen')}</section>
      <section class="panel"><div class="panel-kopf"><h2>Aktuelle Erkrankungen</h2><a href="#verlauf">Gesamter Verlauf</a></div>
        ${aktive.length ? `<div class="liste">${aktive.map(e => `<button class="zeile" data-erk="${e.id}">${mark(e.kat)}<div class="grow"><div class="t">${esc(e.titel)}</div>
          <div class="s">seit ${datum(e.von)}${e.icd ? ` · <span class="mono">${esc(e.icd)}</span>` : ''}${e.aerzte?.[0] && arzt(e.aerzte[0]) ? ' · ' + esc(arzt(e.aerzte[0]).name) : ''}</div></div>
          <span class="pill st-${e.status}">${STATUS_ERKRANKUNG[e.status]}</span></button>`).join('')}</div>` : leer('Keine laufenden oder dauerhaften Erkrankungen.', 'erkrankung', 'Erkrankung erfassen')}</section>
    </div>
    <div class="stack">
      <section class="panel"><div class="panel-kopf"><h2>Vorsorge</h2><a href="#vorsorge">Alle Untersuchungen</a></div>
        <div class="ampel">${[['ueber', 'überfällig'], ['bald', 'bald fällig'], ['geplant', 'Termin steht'], ['ok', 'erledigt']].map(([st, txt]) =>
          `<a href="#vorsorge" class="st-${st}"><b class="num">${zaehl(st)}</b><span>${txt}</span></a>`).join('')}</div>
        ${[...ueber, ...bald].length ? `<div class="liste" style="margin-top:12px">${[...ueber, ...bald].map(v => `<button class="zeile" data-vorsorge="${v.id}"><div class="grow"><div class="t">${esc(v.name)}</div>
          <div class="s">fällig ${datum(v.faellig)}${arzt(v.arzt) ? ' · ' + esc(arzt(v.arzt).name) : ''}</div></div><span class="pill st-${v.status}">${V_TEXT[v.status]}</span></button>`).join('')}</div>` : ''}
      </section>
      <section class="panel"><div class="panel-kopf"><h2>Zuletzt abgelegt</h2><a href="#dokumente">Alle Dokumente</a></div>
        ${zuletzt.length ? `<div class="liste">${zuletzt.map(docZeile).join('')}</div>` : leer('Noch keine Dokumente.', 'dokument', 'Dokument ablegen')}</section>
    </div>
  </div>`;
}

/** „Zu besprechen“: was sich aus neu eingeordneten Dokumenten ergibt (Empfehlungen, auffällige Werte). */
function panelBesprechen(a) {
  const offenListe = besprechenOffen(a), geplant = besprechenGeplant(a);
  if (!offenListe.length && !geplant.length) return '';
  const docVon = p => finde(a, 'dokumente', p.doc);
  const zeile = p => {
    const d = docVon(p);
    const faellig = p.status === 'geplant';
    return `<div class="zeile besprechen-zeile">${d ? mark(d.kat) : ''}<div class="grow"><div class="t">${esc(p.text)}</div>
      <div class="s">${faellig ? `Erinnerung war am ${datum(p.faellig)} · ` : ''}${d ? `<button class="link" data-doc="${d.id}">${esc(d.titel)}</button> vom ${datum(d.datum)}` : ''}</div>
      <div class="knoepfe" style="margin-top:6px"><button class="btn klein" data-besprechen="${p.id}:termin">${svg('kalender', 'width="14" height="14"')}${faellig ? 'Neu erinnern' : 'Erinnern'}</button>
        <button class="btn klein" data-besprechen="${p.id}:erledigt">Erledigt</button><button class="btn klein" data-besprechen="${p.id}:verworfen">Nicht nötig</button></div></div></div>`;
  };
  return `<section class="panel" aria-label="Zu besprechen"><div class="panel-kopf"><h2>Zu besprechen${offenListe.length ? ` · ${offenListe.length}` : ''}</h2><span class="small muted">aus neu eingeordneten Dokumenten</span></div>
    ${offenListe.length ? `<div class="liste">${offenListe.map(zeile).join('')}</div>` : '<p class="small muted" style="margin:0">Alles besprochen.</p>'}
    ${geplant.length ? `<details style="margin-top:10px"><summary class="small">${geplant.length} ${geplant.length === 1 ? 'Erinnerung' : 'Erinnerungen'} eingetragen</summary><div class="liste">${geplant.sort((x, y) => x.faellig.localeCompare(y.faellig)).map(p => `<div class="zeile"><div class="grow"><div class="t">${esc(p.titel || p.text)}</div>
      <div class="s">am ${datum(p.faellig)}${p.link ? ` · <a href="${esc(p.link)}" target="_blank" rel="noopener">im Kalender</a>` : ''}</div></div><button class="btn klein" data-besprechen="${p.id}:termin">Ändern</button></div>`).join('')}</div></details>` : ''}
  </section>`;
}

const dollar = n => (n || 0).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' $';
const tausend = n => (n || 0).toLocaleString('de-DE');
/** Blatt mit den Kosten der Befund-Auswertung (aus der Übersicht). */
export function blattKosten() {
  const a = A();
  const v = a.einstellungen?.kiVerbrauch;
  const prot = [...(v?.protokoll || [])].reverse();
  const summeProt = prot.reduce((n, p) => n + (p.usd || 0), 0);
  // Auswertungen vor Version 0.7.2: Datum bekannt (kiStand), Uhrzeit und Einzelkosten nicht erfasst
  const alt = a.dokumente.filter(d => d.ki && !d.kiZeit && !String(d.kiModell || '').includes('Claude Code')).sort((x, y) => (y.kiStand || '').localeCompare(x.kiStand || ''));
  const restKosten = Math.max(0, kosten(v) - summeProt);
  const ausClaudeCode = a.dokumente.filter(d => String(d.kiModell || '').includes('Claude Code')).length;
  const titelZu = p => a.dokumente.find(d => d.kiZeit === p.zeit)?.titel;
  const uhr = z => z.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const tage = [];
  for (const p of prot) {
    const z = new Date(p.zeit), t = z.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' });
    if (tage.at(-1)?.tag !== t) tage.push({ tag: t, eintraege: [], summe: 0 });
    tage.at(-1).eintraege.push({ ...p, z }); tage.at(-1).summe += p.usd || 0;
  }
  const zeile = p => `<tr style="cursor:default"><td class="num">${uhr(p.z)} Uhr</td><td>${esc(titelZu(p) || p.datei)}${titelZu(p) && titelZu(p) !== p.datei ? `<div class="small muted">${esc(p.datei)}</div>` : ''}</td>
    <td class="small">${p.art === 'TK' ? 'TK-Diagnosen' : 'Befund'}${p.stufe ? ' · ' + esc(STUFE_TEXT[p.stufe] || p.stufe) : ''}</td><td class="num small">${tausend(p.eingabe)} / ${tausend(p.ausgabe)}</td><td class="num"><b>${dollar(p.usd)}</b></td></tr>`;
  return `${blattKopf('Befund-Auswertung', 'Kosten für Claude')}
    <div class="kennzahlen" style="margin-bottom:14px"><div><b class="num">${dollar(kosten(v))}</b><span>geschätzt gesamt</span></div>
      <div><b class="num">${tausend(v?.anzahl)}</b><span>Auswertungen</span></div>
      <div><b class="num">${v?.anzahl ? dollar(kosten(v) / v.anzahl) : '–'}</b><span>je Auswertung</span></div></div>
    <h3 style="margin:4px 0 6px">Alle Auswertungen mit Datum und Uhrzeit</h3>
    ${tage.length ? `<section class="panel" style="padding:12px"><div class="tabelle-wrap" style="display:block"><table><thead><tr><th>Uhrzeit</th><th>Dokument</th><th>Art</th><th>Token ein / aus</th><th>Kosten</th></tr></thead><tbody>
      ${tage.map(t => `<tr style="cursor:default"><td colspan="4" style="background:var(--surface-2)"><b>${t.tag}</b> · ${t.eintraege.length} ${t.eintraege.length === 1 ? 'Auswertung' : 'Auswertungen'}</td><td class="num" style="background:var(--surface-2)"><b>${dollar(t.summe)}</b></td></tr>${t.eintraege.map(zeile).join('')}`).join('')}
    </tbody></table></div></section>` : '<p class="small muted" style="margin:0">Noch keine Auswertung mit Uhrzeit erfasst.</p>'}
    ${alt.length ? `<h3 style="margin:16px 0 6px">Vor Version 0.7.2 (Uhrzeit und Einzelkosten nicht erfasst)</h3>
      <section class="panel" style="padding:12px"><div class="tabelle-wrap" style="display:block"><table><thead><tr><th>Datum</th><th>Dokument</th><th>Kosten</th></tr></thead><tbody>
      ${alt.map(d => `<tr style="cursor:default"><td class="num">${datum(d.kiStand)}</td><td>${esc(d.titel)}</td><td class="num muted">–</td></tr>`).join('')}
      <tr style="cursor:default"><td colspan="2"><b>Zusammen</b></td><td class="num"><b>${dollar(restKosten)}</b></td></tr></tbody></table></div></section>` : ''}
    <dl class="meta-grid" style="margin-top:14px">
      <dt>Seit</dt><dd>${v?.seit ? datum(v.seit) : '–'}</dd>
      <dt>Token gesamt</dt><dd>${tausend(v?.eingabe)} Eingabe (4 $ je Million) · ${tausend(v?.ausgabe)} Ausgabe (20 $ je Million)</dd>
      <dt>Modell</dt><dd>Claude Opus 5.5</dd>
    </dl>
    <p class="small muted" style="margin:14px 0 0">Die Beträge sind aus den verbrauchten Token geschätzt. Verbindlich ist die Abrechnung in der Anthropic Console (Billing/Usage), dort in US-Dollar. Fehlgeschlagene Versuche (z. B. kennwortgeschützte PDFs) kosten nichts und stehen nicht in der Liste.${ausClaudeCode ? ` ${ausClaudeCode} Dokumente wurden einmalig in Claude Code ausgewertet und sind hier nicht enthalten.` : ''}</p>
    <div class="knoepfe" style="margin-top:14px"><a class="btn" href="#einstellungen" data-zu>Einstellungen der Auswertung</a></div>`;
}

/** Anrede: eingetragener Rufname, sonst erster Vorname ohne Titel („Dr. med. Max M.“ → „Max“). */
const TITEL = /^(dr|prof|med|dent|rer|nat|phil|jur|dipl|ing|mag|msc|bsc|ma|ba|herr|frau)\.?(-[a-z]+\.?)*$/i;
export function rufname(p) {
  if (p?.rufname?.trim()) return p.rufname.trim();
  return String(p?.name || '').split(/\s+/).find(w => w && !TITEL.test(w)) || '';
}

export function terminZeile(t) {
  const d = tag(t.datum);
  const ar = arzt(t.arzt);
  const k = katVonTermin(A(), t);
  return `<button class="zeile" data-termin="${t.id}"><div class="termin-datum"><b class="num">${d.getDate()}</b><span>${MON[d.getMonth()]}</span></div>
    <div class="grow"><div class="t">${ar ? esc(ar.name) : esc(t.titel)}</div>
    <div class="s">${WT_LANG[WT[d.getDay()]]}${t.zeit ? `, ${t.zeit} Uhr` : ''}${ar ? ` · „${esc(t.titel)}“` : ''}${t.eventId ? ` <span class="quelle" title="aus Google Kalender">${svg('kalender')}</span>` : ''}</div>
    ${ar?.adresse ? `<div class="s">${esc(ar.adresse)}</div>` : ''}</div>
    ${k ? chip(k) : '<span class="pill st-bald">zuordnen</span>'}</button>`;
}
export function docZeile(d) {
  const ar = arzt(d.arzt);
  return `<button class="zeile" data-doc="${d.id}">${mark(d.kat)}<div class="grow"><div class="t">${esc(d.titel)}</div>
    <div class="s">${datum(d.datum)} · ${esc(d.typ)}${ar ? ' · ' + esc(ar.name) : ''}${d.driveId ? '' : ' · <span class="ohne-datei">ohne Datei</span>'}</div></div></button>`;
}

// ======================================================================
//  Krankheitsverlauf
// ======================================================================
export const verlaufFilter = { kat: 'alle', nurAktiv: false };
export function ansichtVerlauf() {
  const a = A();
  const kopf = `<div class="kopf"><div><h1>Krankheitsverlauf</h1><p>${a.erkrankungen.length} Erkrankungen und Behandlungen${a.erkrankungen.length ? ', neueste zuerst' : ''}.</p></div>${neuKnopf('erkrankung', 'Erkrankung erfassen')}</div>`;
  if (!a.erkrankungen.length) return `${BEISPIEL()}${kopf}<section class="panel">${leer('Noch keine Erkrankungen erfasst. Trage zuerst ein, was dir einfällt: Operationen, längere Behandlungen, dauerhafte Diagnosen. Später ergänzen die TK-Behandlungsübersichten die Liste.', 'erkrankung', 'Erste Erkrankung erfassen')}</section>`;
  const kats = [...new Set(a.erkrankungen.map(e => e.kat).filter(Boolean))];
  const liste = a.erkrankungen.filter(e => (verlaufFilter.kat === 'alle' || e.kat === verlaufFilter.kat) && (!verlaufFilter.nurAktiv || e.status !== 'abgeschlossen'))
    .sort((x, y) => y.von.localeCompare(x.von));
  const jahre = {};
  liste.forEach(e => (jahre[e.von.slice(0, 4)] ||= []).push(e));

  const startJ = Math.min(...a.erkrankungen.map(e => +e.von.slice(0, 4)));
  const t0 = new Date(startJ, 0, 1), t1 = new Date(heute().getFullYear() + 1, 0, 1);
  const anteil = d => ((d - t0) / (t1 - t0)) * 100;
  const ende = e => { if (!e.bis) return heute(); const b = tag(e.bis); return e.bis.length === 7 ? new Date(b.getFullYear(), b.getMonth() + 1, 1) : b; };
  const lanes = kats.map(k => {
    const bars = a.erkrankungen.filter(e => e.kat === k).map(e => {
      const l = anteil(tag(e.von)), r = anteil(ende(e));
      return `<button class="bar${e.bis ? '' : ' offen-ende'}" style="left:${l}%;width:${Math.max(r - l, .6)}%" data-erk="${e.id}" title="${esc(e.titel)} (${datum(e.von)}${e.bis ? '–' + datum(e.bis) : ' bis heute'})" aria-label="${esc(e.titel)}"></button>`;
    }).join('');
    return `<div class="lane-name cat" ${catStyle(k)} title="${esc(kat(a, k).name)}"><span class="dot" style="background:var(--c)"></span><span>${esc(kat(a, k).name)}</span></div><div class="lane cat" ${catStyle(k)}>${bars}</div>`;
  }).join('');
  const schritt = heute().getFullYear() - startJ > 12 ? 4 : 2;
  let jahrLabels = '';
  for (let y = startJ; y <= heute().getFullYear(); y += schritt) jahrLabels += `<span style="left:${anteil(new Date(y, 0, 1))}%">${y}</span>`;

  return `${BEISPIEL()}${kopf}
  <section class="panel"><div class="panel-kopf"><h2>Lebenslinie</h2><span class="small muted">Balken antippen für Einzelheiten</span></div>
    <div class="lanes-wrap"><div class="lanes">${lanes}<div></div><div class="jahre">${jahrLabels}</div></div></div></section>
  <div class="filter" role="group" aria-label="Nach Fachbereich filtern">
    <button data-vfilter="alle" aria-pressed="${verlaufFilter.kat === 'alle'}">Alle</button>
    ${spSchlagworte()}<span class="filter-trenner" aria-hidden="true"></span>
    ${kats.map(k => `<button class="cat" style="--h:${kat(a, k).h}" data-vfilter="${k}" aria-pressed="${verlaufFilter.kat === k}">${esc(kat(a, k).name)}</button>`).join('')}
    <button data-vaktiv aria-pressed="${verlaufFilter.nurAktiv}">Nur aktuelle</button>
  </div>
  <div class="zeitstrahl">${Object.keys(jahre).sort().reverse().map(j => `<div class="jahr-gruppe"><h2 class="num">${j}</h2><div class="ereignisse">
    ${jahre[j].map(ereignisKarte).join('')}</div></div>`).join('') || '<p class="muted">Keine Einträge für diesen Filter.</p>'}</div>`;
}
export function ereignisKarte(e) {
  const docs = A().dokumente.filter(d => d.erk === e.id);
  const aerzte = (e.aerzte || []).map(arzt).filter(Boolean);
  const trenner = '<span class="trenner" aria-hidden="true">·</span>';
  return `<article class="ereignis cat" ${catStyle(e.kat)}>
    <div class="e-kopf"><div class="t">${esc(e.titel)}</div>
      <button class="icon-btn" data-bearbeiten="erkrankung:${e.id}" aria-label="Bearbeiten" title="Bearbeiten">${svg('stift')}</button></div>
    <div class="meta">${chip(e.kat)}<span class="pill st-${e.status}">${STATUS_ERKRANKUNG[e.status]}</span>
      <span>${datum(e.von)}${e.bis ? (e.bis !== e.von ? ' – ' + datum(e.bis) : '') : ' – heute'}</span>
      ${e.icd ? `${trenner}<span class="mono">ICD ${esc(e.icd)}</span>` : ''}${aerzte.length ? `${trenner}<span>${esc(aerzte.map(x => x.name).join(', '))}</span>` : ''}</div>
    ${e.notiz ? `<p>${esc(e.notiz)}</p>` : ''}
    ${docs.length ? `<div class="docs">${docs.map(d => `<button class="doc-link" data-doc="${d.id}">${svg('datei')}${esc(d.titel)}</button>`).join('')}</div>` : ''}
  </article>`;
}

// ======================================================================
//  Fachbereiche
// ======================================================================
function fachZahlen(k) {
  const a = A();
  const termine = a.termine.filter(t => katVonTermin(a, t) === k);
  const vergangen = termine.filter(t => tageBis(t.datum) < 0).sort(nachDatum);
  const kommend = termine.filter(t => tageBis(t.datum) >= 0).sort(nachDatum);
  return {
    erk: a.erkrankungen.filter(e => e.kat === k), docs: a.dokumente.filter(d => d.kat === k), aerzte: a.aerzte.filter(x => x.kat === k),
    vorsorge: a.vorsorge.filter(v => v.kat === k && v.aktiv), vergangen, kommend, letzter: vergangen.at(-1), naechster: kommend[0],
  };
}
export function ansichtFaecher() {
  const a = A();
  return `${BEISPIEL()}
  <div class="kopf"><div><h1>Fachbereiche</h1><p>Alles zu einem Fachgebiet auf einen Blick: Ärzte, Erkrankungen, Termine, Befunde und Vorsorge.</p></div>${neuKnopf('kategorie', 'Fachbereich anlegen')}</div>
  <div class="kacheln">${faecher(a).map(k => {
    const z = fachZahlen(k.id);
    const vst = z.vorsorge.map(v => vorsorgeLage(a, v).status);
    const warn = vst.includes('ueber') ? '<span class="pill st-ueber">Vorsorge überfällig</span>' : vst.includes('bald') ? '<span class="pill st-bald">Vorsorge bald fällig</span>' : '';
    return `<a class="kachel cat" ${catStyle(k.id)} href="#fach-${k.id}">
      <div class="kachel-kopf">${mark(k.id)}<b>${esc(k.name)}</b></div>
      <div class="kennzahlen"><div><b class="num">${z.erk.length}</b><span>Erkrankungen</span></div><div><b class="num">${z.docs.length}</b><span>Dokumente</span></div><div><b class="num">${z.aerzte.length}</b><span>Ärzte</span></div></div>
      <div class="kachel-fuss"><span>Zuletzt: ${z.letzter ? datum(z.letzter.datum) : '–'}</span><span>Nächster Termin: ${z.naechster ? datum(z.naechster.datum) : 'keiner'}</span>${warn}</div>
    </a>`;
  }).join('')}</div>`;
}
export function ansichtFach(k) {
  const a = A();
  if (!a.kategorien.some(x => x.id === k)) return ansichtFaecher();
  const z = fachZahlen(k);
  let extra = '';
  if (k === 'zahn') {
    const kontrollen = a.termine.filter(t => katVonTermin(a, t) === 'zahn' && tageBis(t.datum) < 0).map(t => +t.datum.slice(0, 4));
    const v = a.vorsorge.find(x => x.regelId === 'gkv-zahn');
    if (v?.zuletzt) kontrollen.push(+v.zuletzt.slice(0, 4));
    const bisJ = heute().getFullYear(), jahre = [];
    for (let y = bisJ - 9; y <= bisJ; y++) jahre.push(y);
    let kette = 0; for (let y = bisJ - (kontrollen.includes(bisJ) ? 0 : 1); kontrollen.includes(y); y--) kette++;
    extra = `<section class="panel cat" ${catStyle(k)}><div class="panel-kopf"><h2>Bonusheft</h2><span class="small muted">${kette} Jahre lückenlos · Bonus ${kette >= 10 ? '30' : kette >= 5 ? '20' : '0'} % auf Zahnersatz</span></div>
      <div class="bonus">${jahre.map(y => `<div class="${kontrollen.includes(y) ? 'ja' : (y === bisJ ? 'offen' : '')}">${String(y).slice(2)}</div>`).join('')}</div>
      <p class="small muted" style="margin:10px 0 0">Ermittelt aus Zahnarztterminen und der letzten Kontrolle. Bitte mit dem Bonusheft abgleichen.</p></section>`;
  }
  // Werteverläufe: je Messgröße (erster Wert eines Befunds) ein Diagramm, sobald es zwei Messungen gibt
  const messreihe = z.docs.filter(d => d.werte?.length).sort(nachDatum);
  const groessen = [...new Set(messreihe.map(d => d.werte[0][0]))];
  for (const name of groessen) {
    const punkte = messreihe.map(d => ({ d: d.datum, w: d.werte.find(w => w[0] === name) })).filter(p => p.w)
      .map(p => ({ d: p.d, w: zahl(p.w[1]), grenze: obergrenze(p.w[3]), einheit: p.w[2] })).filter(p => !isNaN(p.w));
    if (punkte.length >= 2) extra += `<section class="panel"><div class="panel-kopf"><h2>Verlauf ${esc(name)}</h2><span class="small muted">${esc(punkte[0].einheit)}</span></div>${spark(punkte, punkte.at(-1).grenze)}</section>`;
  }
  const meds = (a.medikamente || []).filter(m => z.erk.some(e => e.id === m.erk));
  if (meds.length) extra += `<section class="panel"><div class="panel-kopf"><h2>Dauermedikation</h2></div><div class="liste">${meds.map(m => `<div class="zeile"><div class="grow"><div class="t">${esc(m.name)}</div><div class="s">${esc(m.dosierung)} · seit ${datum(m.seit)} · ${esc(m.grund)}</div></div><span class="pill st-chronisch">dauerhaft</span></div>`).join('')}</div></section>`;

  const kk = kat(a, k);
  return `${BEISPIEL()}<a class="zurueck" href="#faecher">${svg('links', 'width="16" height="16"')}Alle Fachbereiche</a>
  <div class="fach-kopf cat" ${catStyle(k)}>${mark(k, true)}<div class="grow"><h1>${esc(kk.name)}</h1><p class="muted" style="margin:2px 0 0">${z.aerzte.map(x => esc(x.name)).join(' · ') || 'Noch kein Arzt hinterlegt'}</p></div>
    <button class="btn klein" data-bearbeiten="kategorie:${k}">${svg('stift')}Bearbeiten</button></div>
  <div class="kennband">
    <div><b class="num">${z.erk.length}</b><span>Erkrankungen</span></div>
    <div><b class="num">${z.vergangen.length}</b><span>Termine bisher</span></div>
    <div><b class="num">${z.docs.length}</b><span>Dokumente</span></div>
    <div><b>${z.letzter ? datum(z.letzter.datum) : '–'}</b><span>Letzter Besuch</span></div>
  </div>
  <div class="grid2">
    <div class="stack">
      ${extra}
      <section class="panel"><div class="panel-kopf"><h2>Erkrankungen</h2><button class="link" data-neu="erkrankung" data-kat="${k}">+ Erfassen</button></div>
        ${z.erk.length ? `<div class="liste">${z.erk.sort((x, y) => y.von.localeCompare(x.von)).map(e => `<button class="zeile" data-erk="${e.id}"><div class="grow"><div class="t">${esc(e.titel)}</div>
          <div class="s">${datum(e.von)}${e.bis ? ' – ' + datum(e.bis) : ' – heute'}${e.icd ? ` · <span class="mono">${esc(e.icd)}</span>` : ''}</div></div><span class="pill st-${e.status}">${STATUS_ERKRANKUNG[e.status]}</span></button>`).join('')}</div>` : '<p class="muted small">Keine Einträge.</p>'}</section>
      <section class="panel"><div class="panel-kopf"><h2>Dokumente</h2><button class="link" data-neu="dokument" data-kat="${k}">+ Ablegen</button></div>
        ${z.docs.length ? `<div class="liste">${z.docs.sort(nachDatum).reverse().map(docZeile).join('')}</div>` : '<p class="muted small">Keine Dokumente.</p>'}</section>
    </div>
    <div class="stack">
      <section class="panel"><div class="panel-kopf"><h2>Termine</h2><button class="link" data-neu="termin" data-kat="${k}">+ Erfassen</button></div>
        ${[...z.kommend, ...z.vergangen.slice().reverse().slice(0, 4)].map(terminZeile).join('') ? `<div class="liste">${[...z.kommend, ...z.vergangen.slice().reverse().slice(0, 4)].map(terminZeile).join('')}</div>` : '<p class="muted small">Keine Termine.</p>'}</section>
      ${z.vorsorge.length ? `<section class="panel"><div class="panel-kopf"><h2>Vorsorge</h2></div><div class="liste">${z.vorsorge.map(v => { const l = vorsorgeLage(a, v); return `<button class="zeile" data-vorsorge="${v.id}"><div class="grow"><div class="t">${esc(v.name)}</div><div class="s">${esc(v.regel)}${l.faellig ? ' · fällig ' + datum(l.faellig) : ''}</div></div><span class="pill st-${l.status}">${V_TEXT[l.status]}</span></button>`; }).join('')}</div></section>` : ''}
      <section class="panel"><div class="panel-kopf"><h2>Praxen</h2><button class="link" data-neu="arzt" data-kat="${k}">+ Arzt</button></div>
        ${z.aerzte.length ? `<div class="liste">${z.aerzte.map(x => { const o = offen(x); return `<button class="zeile" data-arzt="${x.id}"><div class="grow"><div class="t">${esc(x.name)}</div><div class="s">${esc(x.adresse || '')}</div><div class="s num">${esc(x.tel || '')}</div></div>${o.unbekannt ? '' : `<span class="offen-status"><span class="dot ${o.offen ? 'offen' : 'zu'}"></span></span>`}</button>`; }).join('')}</div>` : '<p class="muted small">Noch kein Arzt in diesem Fachbereich.</p>'}</section>
    </div>
  </div>`;
}
const zahl = s => parseFloat(String(s).replace(/[^\d,.-]/g, '').replace(',', '.'));
/** Obere Grenze aus einem Referenzbereich: „< 4,0“ → 4, „0,4 – 4,0“ → 4, „> 40“ → keine. */
function obergrenze(ref) {
  const s = String(ref || '');
  if (/^\s*>/.test(s)) return NaN;
  const zahlen = s.match(/\d+(?:[,.]\d+)?/g);
  return zahlen ? parseFloat(zahlen.at(-1).replace(',', '.')) : NaN;
}
function spark(werte, grenze) {
  // Zeichenfläche passend zur Bildschirmbreite, damit Schrift nicht verzerrt oder winzig wird
  const W = window.innerWidth < 860 ? 340 : 620, H = 100, pl = 14, pr = 44, pt = 18, pb = 22;
  const jahreEindeutig = new Set(werte.map(w => w.d.slice(0, 4))).size === werte.length;
  const xText = w => jahreEindeutig ? w.d.slice(0, 4) : w.d.slice(5, 7) + '/' + w.d.slice(2, 4);
  const hatGrenze = !isNaN(grenze);
  const max = Math.max(hatGrenze ? grenze : 0, ...werte.map(w => w.w)) * 1.15 || 1;
  const x = i => pl + (i / Math.max(werte.length - 1, 1)) * (W - pl - pr);
  const y = v => pt + (1 - v / max) * (H - pt - pb);
  const linie = werte.map((w, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(w.w).toFixed(1)}`).join(' ');
  const letzte = werte.at(-1);
  const hoch = w => hatGrenze && w > grenze;
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" role="img" aria-label="Werteverlauf">
    ${hatGrenze ? `<line x1="${pl}" x2="${W - pr}" y1="${y(grenze)}" y2="${y(grenze)}" stroke="var(--crit)" stroke-dasharray="4 4" stroke-width="1"/>
    <text x="${pl}" y="${y(grenze) - 5}" font-size="11" fill="var(--crit)">Grenze ${String(grenze).replace('.', ',')}</text>` : ''}
    <path d="${linie} L${x(werte.length - 1)},${H - pb} L${x(0)},${H - pb} Z" fill="var(--accent-soft)"/>
    <path d="${linie}" fill="none" stroke="var(--accent)" stroke-width="2.2"/>
    ${werte.map((w, i) => `<circle cx="${x(i)}" cy="${y(w.w)}" r="${i === werte.length - 1 ? 5 : 3.5}" fill="${hoch(w.w) ? 'var(--crit)' : 'var(--accent)'}"/>
      <text x="${x(i)}" y="${H - 6}" font-size="11" text-anchor="middle" fill="var(--muted)">${xText(w)}</text>`).join('')}
    <text x="${x(werte.length - 1) + 9}" y="${y(letzte.w) + 4}" font-size="12" font-weight="700" fill="${hoch(letzte.w) ? 'var(--crit)' : 'var(--fg)'}">${String(letzte.w).replace('.', ',')}</text>
  </svg>`;
}

// ======================================================================
//  Termine
// ======================================================================
export const termineFilter = { modus: 'kommend' };
export function ansichtTermine() {
  const a = A();
  const kommend = a.termine.filter(t => tageBis(t.datum) >= 0).sort(nachDatum);
  const vergangen = a.termine.filter(t => tageBis(t.datum) < 0).sort(nachDatum).reverse();
  const liste = termineFilter.modus === 'kommend' ? kommend : vergangen;
  const monate = {};
  liste.forEach(t => (monate[t.datum.slice(0, 7)] ||= []).push(t));
  const jahr = heute().getFullYear();
  const diesesJahr = a.termine.filter(t => t.datum.startsWith(String(jahr)) && tageBis(t.datum) < 0);
  const proKat = {};
  diesesJahr.forEach(t => { const k = katVonTermin(a, t); if (k) proKat[k] = (proKat[k] || 0) + 1; });
  const maxK = Math.max(1, ...Object.values(proKat));
  return `${BEISPIEL()}
  <div class="kopf"><div><h1>Arzttermine</h1><p>Aus deinem Google Kalender übernommen und den Ärzten zugeordnet, dazu selbst erfasste Termine und die aus dem Tagebuch.</p></div>
    <div class="knoepfe">${Z.modus === 'konto' ? `<button class="btn" data-aktion="kalender-abgleich">${svg('kalender')}Kalender abgleichen</button>` : ''}${neuKnopf('termin', 'Termin erfassen')}</div></div>
  ${kalenderLeiste()}
  ${personenPanel()}
  ${kandidatenPanel()}
  <div class="grid2">
    <div class="stack">
      <div class="filter" role="group" aria-label="Zeitraum">
        <button data-tmodus="kommend" aria-pressed="${termineFilter.modus === 'kommend'}">Kommend (${kommend.length})</button>
        <button data-tmodus="vergangen" aria-pressed="${termineFilter.modus === 'vergangen'}">Vergangen (${vergangen.length})</button>
      </div>
      ${Object.keys(monate).map(m => `<section class="panel monat"><h3>${MON_LANG[+m.slice(5) - 1]} ${m.slice(0, 4)}</h3><div class="liste">${monate[m].map(terminZeile).join('')}</div></section>`).join('')
        || `<section class="panel">${leer(termineFilter.modus === 'kommend' ? 'Keine kommenden Termine.' : 'Noch keine vergangenen Termine erfasst.', 'termin', 'Termin erfassen')}</section>`}
    </div>
    <div class="stack">
      <section class="panel"><div class="panel-kopf"><h2>Arztbesuche ${jahr}</h2><span class="small muted num">${diesesJahr.length} bisher</span></div>
        ${Object.keys(proKat).length ? `<div class="balken">${Object.entries(proKat).sort((x, y) => y[1] - x[1]).map(([k, n]) => `<div class="balken-zeile cat" ${catStyle(k)}><span>${esc(kat(a, k).name)}</span><div class="spur"><i style="width:${(n / maxK) * 100}%"></i></div><b class="num">${n}</b></div>`).join('')}</div>` : '<p class="muted small">Noch keine Besuche in diesem Jahr.</p>'}</section>
    </div>
  </div>`;
}

function kalenderLeiste() {
  if (Z.modus !== 'konto') return '';
  const k = Z.kalender;
  const imKalender = A().termine.filter(t => t.eventId).length;
  if (!Z.drive?.verbunden()) return `<p class="kalender-leiste">${svg('kalender')}Kalender wird beim nächsten Verbinden abgeglichen.</p>`;
  if (!Z.drive.kalenderErlaubt?.()) return `<p class="kalender-leiste warn">${svg('kalender')}Kein Zugriff auf den Google Kalender. <button class="link" data-aktion="kalender-freigeben">Zugriff erlauben</button></p>`;
  if (k?.fehler) return `<p class="kalender-leiste warn">${svg('kalender')}Kalender konnte nicht gelesen werden: ${esc(k.fehler)}</p>`;
  if (!k?.stand) return `<p class="kalender-leiste">${svg('kalender')}Kalender wird gelesen …</p>`;
  return `<p class="kalender-leiste">${svg('kalender')}Google Kalender abgeglichen um ${k.stand.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} · ${k.gelesen} Einträge gelesen · ${imKalender} Arzttermine verknüpft</p>`;
}
function personenPanel() {
  if (Z.modus !== 'konto') return '';
  const liste = personenVorschlaege();
  if (!liste.length) return '';
  return `<section class="panel"><div class="panel-kopf"><h2>Termine anderer Personen?</h2><span class="small muted">aus deinem Kalender</span></div>
    <p class="small" style="margin:0 0 10px">Diese Namen stehen in mehreren Arztterminen, sind aber weder du noch einer deiner Ärzte. Angehakte Personen werden ausgeblendet – ihre Termine kommen nicht in deine Akte. Steht dein eigener Name oder „ich“ mit im Titel, bleibt der Termin.</p>
    <form data-form="personen" class="formular" novalidate style="gap:8px">
      <div class="checks">${liste.map(p => `<label class="check" title="${esc(p.beispiele.join(' · '))}"><input type="checkbox" name="person" value="${esc(p.name)}" ${p.vorgewaehlt ? 'checked' : ''}>
        <span><b>${esc(p.name)}</b> <span class="small muted">· ${p.anzahl} Termine, z. B. „${esc(p.beispiele[0])}“</span></span></label>`).join('')}</div>
      <input type="hidden" name="alle" value="${esc(liste.map(p => p.name).join('|'))}">
      <p class="formular-fehler" hidden></p>
      <div class="knoepfe"><button class="btn primaer" type="submit">Angehakte ausblenden</button></div>
    </form></section>`;
}
function kandidatenPanel() {
  const liste = (Z.kalender?.kandidaten || []).slice().sort((x, y) => y.datum.localeCompare(x.datum));
  if (!liste.length) return '';
  return `<section class="panel"><div class="panel-kopf"><h2>Im Kalender gefunden, noch nicht zugeordnet · ${liste.length}</h2><span class="small muted">Klingt nach Arzttermin, Arzt unklar</span></div>
    <div class="liste">${liste.slice(0, 12).map(c => `<div class="zeile" style="align-items:center"><div class="termin-datum"><b class="num">${+c.datum.slice(8)}</b><span>${MON[+c.datum.slice(5, 7) - 1]} ${c.datum.slice(2, 4)}</span></div>
      <div class="grow"><div class="t">${esc(c.titel)}</div><div class="s">${c.zeit ? c.zeit + ' Uhr' : 'ganztägig'}${c.ort ? ' · ' + esc(c.ort) : ''}</div></div>
      <div class="knoepfe"><button class="btn klein primaer" data-kandidat="${esc(c.id)}">Zuordnen</button><button class="btn klein" data-kandidat-ignorieren="${esc(c.id)}">Kein Arzttermin</button></div></div>`).join('')}</div>
    ${liste.length > 12 ? `<p class="small muted" style="margin:10px 0 0">… und ${liste.length - 12} weitere. Nach dem Zuordnen erscheinen die nächsten.</p>` : ''}</section>`;
}

// ======================================================================
//  Dokumente
// ======================================================================
export const docFilter = { suche: '', kat: '', typ: '', jahr: '', sp: '' };
export function ansichtDokumente() {
  const a = A();
  const typen = [...new Set(a.dokumente.map(d => d.typ))].sort();
  const jahre = [...new Set(a.dokumente.map(d => d.datum.slice(0, 4)))].sort().reverse();
  const kats = a.kategorien.filter(k => a.dokumente.some(d => d.kat === k.id));
  let eingang = '';
  if (Z.modus === 'konto') {
    const e = Z.eingang;
    const verbunden = Z.drive?.verbunden();
    eingang = `<section class="stack" style="gap:12px">
      ${Z.geteiltWartend ? `<p class="hinweis-text warn">${Z.geteiltWartend} geteilte ${Z.geteiltWartend === 1 ? 'Datei wartet' : 'Dateien warten'} – nach dem Verbinden landen sie im Eingang. <button class="link" data-aktion="verbinden">Verbinden</button></p>` : ''}
      <label class="ablage-flaeche" id="ablage-flaeche" for="hochladen-datei" tabindex="0">
        ${svg('hochladen')}<span><b>Dateien hierher ziehen</b> oder antippen zum Auswählen<br><span class="small muted">PDFs, Fotos und Scans landen im Eingang und werden dort erkannt. Am Handy geht auch: in der TK-App oder einer anderen App „Teilen“ → „Gesundheit“.</span></span>
      </label>
      <input id="hochladen-datei" type="file" multiple accept="application/pdf,image/*" hidden>
      <div class="panel-kopf" style="margin:0"><h2>Eingang${e ? ` · ${e.length}` : ''}</h2>
      <button class="link" data-aktion="eingang">${verbunden ? 'Neu einlesen' : 'Verbinden und einlesen'}</button></div>
      ${e === null ? `<p class="muted small">${verbunden ? 'Wird gelesen …' : 'Nach dem Verbinden zeigt die App hier die Dateien aus 00_Eingang.'}</p>`
        : e.length ? `<div class="eingang">${e.map(eingangKarte).join('')}</div>`
        : `<p class="muted small">Leer. Neue Dateien kommen hierher: per Ziehen, aus der TK-App über „Teilen“ oder direkt im Ordner <span class="mono">60 Gesundheit/Gesundheitsakte/00_Eingang</span>.</p>`}
      <p class="small muted" style="margin:0">Was übernommen ist, wird im Fachordner abgelegt. Im Unterordner <span class="mono">00_Eingang/Eingearbeitet</span> steht dazu eine Verknüpfung – so siehst du in Drive, was schon verarbeitet ist.</p>
      ${(Z.unerfasst || []).length ? `<div class="panel-kopf" style="margin:8px 0 0"><h2>In Fachordnern, aber noch nicht erfasst · ${Z.unerfasst.length}</h2></div>
        <p class="muted small" style="margin:0">Diese Dateien liegen schon in einem Fachordner, haben aber noch keinen Eintrag im Verzeichnis – z. B. direkt über Laufwerk G: abgelegt.</p>
        <div class="eingang">${Z.unerfasst.slice(0, 30).map(eingangKarte).join('')}</div>` : ''}
    </section>`;
  }
  return `${BEISPIEL()}
  <div class="kopf"><div><h1>Dokumente</h1><p>${a.dokumente.length} Dokumente. Dateien liegen in Google Drive unter <span class="mono">60 Gesundheit/Gesundheitsakte/10_Fachbereiche</span>, sortiert nach Fach.</p></div>${neuKnopf('dokument', 'Dokument ablegen')}</div>
  ${eingang}
  <section class="panel stack" style="gap:14px"><div class="panel-kopf" style="margin:0"><h2>Verzeichnis</h2><span class="small muted" id="doc-anzahl"></span></div>
    ${a.dokumente.length ? `<div class="felder">
      <div class="feld"><label for="f-suche">Suche</label><input id="f-suche" type="search" placeholder="Titel, Arzt, Inhalt …" value="${esc(docFilter.suche)}"></div>
      <div class="feld"><label for="f-kat">Fachbereich</label><select id="f-kat"><option value="">Alle</option>${kats.map(k => `<option value="${k.id}" ${docFilter.kat === k.id ? 'selected' : ''}>${esc(k.name)}</option>`).join('')}</select></div>
      <div class="feld"><label for="f-typ">Art</label><select id="f-typ"><option value="">Alle</option>${typen.map(t => `<option ${docFilter.typ === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
      <div class="feld"><label for="f-sp">Schwerpunkt</label><select id="f-sp"><option value="">Alle</option>${SCHWERPUNKTE.map(s => `<option value="${s.id}" ${docFilter.sp === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></div>
      <div class="feld"><label for="f-jahr">Jahr</label><select id="f-jahr"><option value="">Alle</option>${jahre.map(j => `<option ${docFilter.jahr === j ? 'selected' : ''}>${j}</option>`).join('')}</select></div>
    </div><div id="doc-liste"></div>` : leer('Noch keine Dokumente abgelegt.', 'dokument', 'Erstes Dokument ablegen')}
  </section>`;
}
function eingangKarte(f) {
  const v = Z.vorschlaege?.[f.id];
  const dup = duplikatVon(f);
  const ar = v?.arzt ? arzt(v.arzt) : null;
  const e = v?.erk ? erk(v.erk) : null;
  const kopf = `<div class="datei">${svg('datei')}<div style="min-width:0"><div class="mono">${esc(f.name)}</div>
    <div class="small muted">${f.modifiedTime ? datum(f.modifiedTime.slice(0, 10)) : ''}${f.size ? ' · ' + Math.max(1, Math.round(f.size / 1024)) + ' KB' : ''}</div></div></div>`;
  const ansehen = f.webViewLink ? `<a class="btn klein" href="${esc(f.webViewLink)}" target="_blank" rel="noopener">Ansehen</a>` : '';
  if (dup) return `<article class="eingang-karte">${kopf}
    <p class="hinweis-text warn">Diese Datei ist schon abgelegt: „${esc(dup.titel)}“${dup.datum ? ' vom ' + datum(dup.datum) : ''}.</p>
    <div class="knoepfe"><button class="btn klein gefahr" data-duplikat-weg="${f.id}">Doppelte Datei in den Papierkorb</button>${ansehen}</div></article>`;
  if (!v) return `<article class="eingang-karte">${kopf}<p class="small muted" style="margin:0">Wird gelesen und erkannt …</p>
    <div class="knoepfe"><button class="btn klein" data-einordnen="${f.id}">Selbst einordnen</button>${ansehen}</div></article>`;
  const fertig = !!v.kat;
  const laeuft = wirdAusgewertet(f.id);
  const kiKnopf = !v.ki && !laeuft && Z.modus === 'konto' ? `<button class="btn klein" data-ki-eingang="${f.id}">${svg('ki', 'width="14" height="14"')}Mit Claude auswerten</button>` : '';
  return `<article class="eingang-karte">${kopf}
    <div class="label" style="display:flex;gap:6px;align-items:center">${svg('ki', 'width="14" height="14"')}${v.ki ? 'Auswertung von Claude' : 'Vorschlag (aus Dateiname und Text)'}</div>
    <dl class="vorschlag"><dt>Titel</dt><dd>${esc(v.titel)}</dd><dt>Datum</dt><dd>${datum(v.datum)}</dd><dt>Art</dt><dd>${esc(v.typ)}</dd>
      <dt>Fach</dt><dd>${v.kat ? chip(v.kat) : '<span class="ohne-datei">unklar</span>'}</dd><dt>Arzt</dt><dd>${ar ? esc(ar.name) : v.arztNeu ? esc(v.arztNeu.name) + ' <span class="muted">(neu)</span>' : '–'}</dd>${e ? `<dt>Erkrankung</dt><dd>${esc(e.titel)}</dd>` : v.erkNeu ? `<dt>Erkrankung</dt><dd>${esc(v.erkNeu.titel)} <span class="muted">(neu)</span></dd>` : ''}</dl>
    <div class="sicherheit"><span>Sicherheit</span><div class="spur"><i style="width:${v.sicherheit}%"></i></div><span class="num">${v.sicherheit} %</span></div>
    ${v.ki ? kiInhalt(v, true) : ''}
    <p class="small muted" style="margin:0">${esc(v.gruende.join(' · '))}</p>
    ${laeuft ? '<p class="small" style="margin:0"><span class="dreher"></span> Claude liest das Dokument …</p>' : ''}
    ${v.kiFehler && !laeuft ? `<p class="hinweis-text warn" style="margin:0">${esc(v.kiFehler)}</p>` : ''}
    <div class="knoepfe">${fertig ? `<button class="btn primaer klein" data-vorschlag-ok="${f.id}"${laeuft ? ' disabled title="Claude liest das Dokument noch"' : ''}>Übernehmen</button>` : ''}<button class="btn klein${fertig ? '' : ' primaer'}" data-einordnen="${f.id}"${laeuft ? ' disabled title="Claude liest das Dokument noch"' : ''}>${fertig ? 'Ändern' : 'Einordnen'}</button>${kiKnopf}${ansehen}</div>
  </article>`;
}
/** Inhalt einer Claude-Auswertung: Zusammenfassung, neue Einträge, Diagnosen, Werte, nächste Schritte. */
function kiInhalt(v, kompakt = false) {
  const auff = (v.werte || []).filter(w => w[4]);
  return `<div class="ki-inhalt">
    ${v.kurz ? `<p style="margin:0">${esc(v.kurz)}</p>` : ''}
    ${v.arztNeu ? `<p class="small" style="margin:0"><b>Neue Praxis:</b> ${esc(v.arztNeu.name)}${v.arztNeu.fach ? ' – ' + esc(v.arztNeu.fach) : ''} <span class="muted">(wird beim Übernehmen angelegt)</span></p>` : ''}
    ${v.erkNeu ? `<p class="small" style="margin:0"><b>Neue Erkrankung:</b> ${esc(v.erkNeu.titel)}${v.erkNeu.icd ? ` <span class="mono">${esc(v.erkNeu.icd)}</span>` : ''} <span class="muted">(wird beim Übernehmen angelegt)</span></p>` : ''}
    ${(v.diagnosen || []).length ? `<p class="small" style="margin:0"><b>Diagnosen:</b> ${v.diagnosen.map(d => esc(d.text) + (d.icd ? ` <span class="mono">${esc(d.icd)}</span>` : '')).join(' · ')}</p>` : ''}
    ${kompakt && (v.werte || []).length ? `<p class="small" style="margin:0"><b>${v.werte.length} Werte</b>${auff.length ? `, auffällig: ${auff.map(w => `<span class="wert-hoch">${esc(w[0])} ${esc(w[1])} ${esc(w[2])}</span>`).join(', ')}` : ', alle im Referenzbereich'}</p>` : ''}
    ${(v.naechste || []).length ? `<p class="small" style="margin:0"><b>Empfohlen:</b> ${v.naechste.map(esc).join(' · ')}</p>` : ''}
    ${kompakt && v.kiZeit ? `<p class="small muted" style="margin:0">Ausgewertet ${kiStempel(v)}</p>` : ''}
  </div>`;
}
/** „am 27.11.2026, 06:58 Uhr · 0,09 $“ bzw. Hinweis auf die einmalige Auswertung in Claude Code. */
function kiStempel(d) {
  if (String(d.kiModell || '').includes('Claude Code')) return `am ${datum(d.kiStand)} in Claude Code (ohne API-Kosten)`;
  if (!d.kiZeit) return d.kiStand ? `am ${datum(d.kiStand)}` : '';
  const z = new Date(d.kiZeit);
  return `am ${datum(d.kiZeit.slice(0, 10))}, ${z.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr${d.kiKosten != null ? ' · ' + dollar(d.kiKosten) : ''}${d.kiStufe === 'max' ? ' · höchste Denkstufe' : ''}`;
}
export function docListeZeichnen() {
  const ziel = document.getElementById('doc-liste'); if (!ziel) return;
  const a = A();
  const q = docFilter.suche.trim().toLowerCase();
  const spF = docFilter.sp ? schwerpunkt(docFilter.sp) : null;
  const liste = a.dokumente.filter(d => (!spF || gehoertZu(a, spF, d, 'dokument')) && (!docFilter.kat || d.kat === docFilter.kat) && (!docFilter.typ || d.typ === docFilter.typ) && (!docFilter.jahr || d.datum.startsWith(docFilter.jahr))
    && (!q || [d.titel, d.kurz, d.typ, arzt(d.arzt)?.name, kat(a, d.kat).name].join(' ').toLowerCase().includes(q))).sort(nachDatum).reverse();
  document.getElementById('doc-anzahl').textContent = `${liste.length} von ${a.dokumente.length}`;
  ziel.innerHTML = `<div class="tabelle-wrap"><table><thead><tr><th>Datum</th><th>Dokument</th><th>Art</th><th>Fach</th><th>Arzt</th><th>Datei</th></tr></thead><tbody>
    ${liste.map(d => `<tr data-doc="${d.id}" tabindex="0"><td class="num">${datum(d.datum)}</td><td><b>${esc(d.titel)}</b>${spMarken(a, d, 'dokument')}</td><td>${esc(d.typ)}</td><td>${chip(d.kat)}</td><td>${esc(arzt(d.arzt)?.name || '–')}</td><td class="small muted">${d.driveId ? 'in Drive' : (d.quelle ? esc(d.quelle) : '–')}</td></tr>`).join('')}
    </tbody></table></div>
    <div class="doc-karten liste">${liste.map(docZeile).join('')}</div>
    ${liste.length ? '' : '<p class="muted">Keine Dokumente gefunden. Filter zurücksetzen oder anderen Suchbegriff versuchen.</p>'}`;
}

// ======================================================================
//  Vorsorge
// ======================================================================
export function ansichtVorsorge() {
  const a = A();
  const vs = a.vorsorge.map(v => ({ ...v, ...vorsorgeLage(a, v) })).sort((x, y) => V_RANG[x.status] - V_RANG[y.status] || (x.faellig || '9').localeCompare(y.faellig || '9'));
  const aktiv = vs.filter(v => v.status !== 'aus'), aus = vs.filter(v => v.status === 'aus');
  const bsp = vs.find(v => v.status === 'ueber' && arzt(v.arzt)) || vs.find(v => arzt(v.arzt));
  const al = alter(a);
  const zeile = v => {
    const ar = arzt(v.arzt);
    let aktion = '';
    if (['ueber', 'bald', 'unbekannt', 'ok'].includes(v.status)) aktion = `<button class="btn ${v.status === 'ueber' ? 'primaer' : ''} klein" data-erledigt="${v.id}">${v.status === 'unbekannt' ? 'Datum eintragen' : 'Erledigt am …'}</button>`;
    if (v.status === 'geplant') aktion = `<span class="small"><b>Termin ${datum(v.termin.datum)}</b></span>`;
    const faelligText = v.status === 'spaeter' ? 'ab ' + v.faellig.slice(0, 4) : v.einmalig ? 'einmalig, erledigt' : v.status === 'unbekannt' ? 'unbekannt' : datum(v.faellig);
    return `<div class="vorsorge-zeile"><span class="streifen st-${v.status}"></span>
      <button class="vz-name" data-vorsorge="${v.id}"><div class="t">${esc(v.name)}</div><div class="s">${esc(v.regel)}</div></button>
      <div class="s">Zuletzt: <b>${datum(v.zuletzt)}</b><br>Fällig: <b>${faelligText}</b>${v.kalErinnerung && ['ueber', 'bald', 'ok'].includes(v.status) ? `<br>${svg('kalender', 'width="12" height="12"')} Erinnerung: ${v.kalErinnerung.link && !v.kalErinnerung.link.startsWith('#') ? `<a href="${esc(v.kalErinnerung.link)}" target="_blank" rel="noopener">${datum(v.kalErinnerung.datum)}</a>` : datum(v.kalErinnerung.datum)}` : ''}</div>
      <div class="s">${ar ? `${esc(ar.name)}<br><span class="num">${esc(ar.tel || '')}</span>` : '<span class="muted">keine Praxis zugeordnet</span>'}</div>
      <div class="vz-aktion"><span class="pill st-${v.status}">${V_TEXT[v.status]}</span>${aktion}</div>
    </div>`;
  };
  return `${BEISPIEL()}
  <div class="kopf"><div><h1>Vorsorge</h1><p>${a.profil.jahrgang ? `Nach den Regeln der gesetzlichen Krankenkasse und der Impfempfehlungen für ${esc(a.profil.geschlecht || 'dich')}, ${al} Jahre, plus eigene Regeln.` : 'Bitte zuerst Jahrgang und Geschlecht im Profil eintragen.'} Mit „Erledigt am …“ trägst du die letzte Untersuchung ein, daraus berechnet die App die nächste.</p></div>${neuKnopf('vorsorge', 'Eigene Regel')}</div>
  <div class="stack" style="gap:10px">${aktiv.map(zeile).join('')}</div>
  ${aus.length ? `<details class="panel"><summary><b>Ausgeschaltet (${aus.length})</b> <span class="small muted">Vorschläge und Regeln, die du nicht brauchst</span></summary><div class="stack" style="gap:10px;margin-top:12px">${aus.map(zeile).join('')}</div></details>` : ''}
  <section class="panel grid2"><div><div class="panel-kopf"><h2>So wirst du erinnert</h2>${erinnerungPill()}</div>
    <p class="small" style="margin:0 0 12px">${vorlaufText(a)} vor der Fälligkeit trägt die App um 9:00 Uhr einen Eintrag „Vorsorge: … – Termin vereinbaren“ in deinen Google Kalender ein, mit Praxis, Telefon, Adresse und Sprechzeiten. Dein S26 meldet sich dann wie bei jedem anderen Termin. Ist die Untersuchung schon fällig, steht die Erinnerung heute im Kalender und rückt alle 14 Tage nach, bis du einen Termin hast. Sobald ein passender Arzttermin im Kalender steht oder du „Erledigt am …“ einträgst, verschwindet sie.</p>
    ${erinnerungKnoepfe()}</div>
    ${bsp ? (() => { const ar = arzt(bsp.arzt); return `<div class="erinnerung"><div class="erinnerung-kopf">${svg('kalender')}Vorschau: Eintrag im Google Kalender</div>
      <div class="erinnerung-body"><b>Vorsorge: ${esc(bsp.name)} – Termin vereinbaren</b><span class="small muted">9:00 bis 9:15 Uhr · Hinweis auf dem Handy</span>
      <span class="small">${esc(ar.name)}<br>${esc(ar.adresse || '')}<br>Tel. <span class="num">${esc(ar.tel || '–')}</span></span>
      <span class="small">Sprechzeiten: ${Object.entries(ar.zeiten || {}).filter(([, z]) => z?.length).map(([t, z]) => WT_NAME[t] + ' ' + zeitenText(z)).join(' · ') || 'nicht hinterlegt'}</span></div></div>`; })() : ''}
  </section>`;
}

const vorlaufText = a => { const w = Math.round((a.einstellungen?.erinnerungVorlaufTage || VORLAUF_STANDARD) / 7); return w === 1 ? 'Eine Woche' : `${['', 'Eine', 'Zwei', 'Drei', 'Vier', 'Fünf', 'Sechs', 'Sieben', 'Acht', 'Neun', 'Zehn', 'Elf', 'Zwölf'][w] || w} Wochen`; };
function erinnerungLage() {
  const a = A();
  if (Z.modus !== 'konto') return 'beispiel';
  if (!erinnerungenAn(a)) return 'aus';
  if (!Z.drive?.verbunden()) return 'getrennt';
  if (!Z.drive.kalenderSchreibenErlaubt?.()) return 'zugriff';
  return Z.erinnerungen?.fehler ? 'fehler' : 'an';
}
function erinnerungPill() {
  const l = erinnerungLage();
  return { an: '<span class="pill st-ok">aktiv</span>', aus: '<span class="pill st-spaeter">ausgeschaltet</span>', zugriff: '<span class="pill st-bald">Zugriff fehlt</span>',
    getrennt: '<span class="pill st-spaeter">nach dem Verbinden</span>', fehler: '<span class="pill st-ueber">Fehler</span>', beispiel: '<span class="pill st-spaeter">nur mit Konto</span>' }[l];
}
function erinnerungKnoepfe() {
  const l = erinnerungLage();
  const anzahl = A().vorsorge.filter(v => v.kalErinnerung).length;
  if (l === 'an') return `<p class="small" style="margin:0 0 10px">${anzahl} ${anzahl === 1 ? 'Erinnerung steht' : 'Erinnerungen stehen'} im Kalender${Z.erinnerungen?.stand ? `, abgeglichen um ${Z.erinnerungen.stand.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr` : ''}.</p><div class="knoepfe"><button class="btn klein" data-aktion="erinnerungen-abgleich">Jetzt abgleichen</button><a class="btn klein" href="#einstellungen">Einstellungen</a></div>`;
  if (l === 'zugriff') return `<p class="small" style="margin:0 0 10px">Dafür braucht die App einmalig die Erlaubnis, Termine in deinen Kalender zu schreiben. Sie ändert nur ihre eigenen Erinnerungen.</p><button class="btn klein primaer" data-aktion="kalender-freigeben">Zugriff erlauben</button>`;
  if (l === 'fehler') return `<p class="hinweis-text warn">${esc(Z.erinnerungen.fehler)}</p><button class="btn klein" data-aktion="erinnerungen-abgleich">Noch einmal versuchen</button>`;
  if (l === 'aus') return '<a class="btn klein" href="#einstellungen">In den Einstellungen einschalten</a>';
  return '';
}

// ======================================================================
//  Ärzte
// ======================================================================
export function arztKarte(x, mitKnoepfen = true) {
  const o = offen(x);
  const heuteWt = WT[heute().getDay()];
  const tage = WOCHE.filter(t => t !== 'sa' || x.zeiten?.sa?.length);
  const route = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(x.name + ', ' + (x.adresse || ''));
  const web = x.web ? (/^https?:\/\//.test(x.web) ? x.web : 'https://' + x.web) : '';
  return `<article class="arzt">
    <div class="arzt-kopf">${mark(x.kat)}<div style="min-width:0" class="grow"><b>${esc(x.name)}</b><span class="small muted">${esc(x.fach || kat(A(), x.kat).name)}</span></div>
      ${mitKnoepfen ? `<button class="btn klein" data-bearbeiten="arzt:${x.id}" aria-label="Bearbeiten">${svg('stift')}</button>` : ''}</div>
    ${o.unbekannt ? '' : `<span class="offen-status"><span class="dot ${o.offen ? 'offen' : 'zu'}"></span>${esc(o.text)}</span>`}
    <div class="kontakt">
      ${x.adresse ? `${svg('ort')}<span>${esc(x.adresse)}</span><span></span>` : ''}
      ${x.tel ? `${svg('tel')}<a class="num" href="tel:${esc(x.tel.replace(/[^\d+]/g, ''))}">${esc(x.tel)}</a><button class="kopieren" data-copy="${esc(x.tel)}">Kopieren</button>` : ''}
      ${web ? `${svg('web')}<a href="${esc(web)}" target="_blank" rel="noopener">${esc(x.web)}</a><span></span>` : ''}
    </div>
    ${o.unbekannt ? '<p class="small muted" style="margin:0">Sprechzeiten nicht hinterlegt.</p>' : `<div class="zeiten">${tage.map(t => `<span class="${t === heuteWt ? 'heute' : ''}">${WT_NAME[t]}</span><span class="${t === heuteWt ? 'heute' : ''} ${x.aenderung?.tag === t ? 'geaendert' : ''}">${zeitenText(x.zeiten?.[t]) || 'geschlossen'}${x.aenderung?.tag === t ? ' · neu' : ''}</span>`).join('')}</div>`}
    ${x.notiz ? `<p class="small" style="margin:0">${esc(x.notiz)}</p>` : ''}
    <div class="sync">${svg('karte', 'width="14" height="14"')}${x.sync ? `Abgleich mit Google Maps am ${datum(x.sync)}` : 'Abgleich mit Google Maps ab Iteration 8'}${x.aenderung ? ` · <span class="pill st-bald">${WT_LANG[x.aenderung.tag]} geändert, vorher ${esc(x.aenderung.alt)}</span>` : ''}</div>
    <div class="knoepfe">${x.adresse ? `<a class="btn klein" href="${route}" target="_blank" rel="noopener">${svg('karte')}Route</a>` : ''}<a class="btn klein" href="#fach-${x.kat}">${esc(kat(A(), x.kat).name)}</a></div>
  </article>`;
}
export function ansichtAerzte() {
  const a = A();
  const reihenfolge = a.kategorien.map(k => k.id);
  return `${BEISPIEL()}
  <div class="kopf"><div><h1>Ärzte und Praxen</h1><p>${a.aerzte.length} Praxen. Ab Iteration 8 gleicht die App Adresse, Telefon und Sprechzeiten wöchentlich mit Google Maps ab.</p></div>${neuKnopf('arzt', 'Arzt hinzufügen')}</div>
  ${a.aerzte.length ? `<div class="aerzte">${[...a.aerzte].sort((x, y) => reihenfolge.indexOf(x.kat) - reihenfolge.indexOf(y.kat) || x.name.localeCompare(y.name)).map(x => arztKarte(x)).join('')}</div>`
    : `<section class="panel">${leer('Noch keine Ärzte erfasst. Am schnellsten geht es mit Name, Fachbereich und Telefonnummer, den Rest kannst du später ergänzen.', 'arzt', 'Ersten Arzt erfassen')}</section>`}`;
}

// ======================================================================
//  TK und Import
// ======================================================================
export function ansichtTK() {
  const a = A();
  const quartale = {};
  a.dokumente.filter(d => d.typ === 'TK-Abrechnung').forEach(d => { const m = d.titel.match(/(\d)\.\s*Quartal\s*(\d{4})/); if (m) (quartale[m[2]] ||= {})[m[1]] = true; });
  for (const q of tkQuartale(a)) { const [j, n] = q.split('-'); (quartale[j] ||= {})[n] = true; }
  const jetztJ = heute().getFullYear(), jetztQ = Math.floor(heute().getMonth() / 3) + 1;
  const jahre = [jetztJ - 3, jetztJ - 2, jetztJ - 1, jetztJ];
  const zelle = (j, q) => {
    if (quartale[j]?.[q]) return '<span class="q st-ok">übernommen</span>';
    if (j > jetztJ || (j === jetztJ && q >= jetztQ)) return '<span class="q st-spaeter">–</span>';
    return '<span class="q st-bald">fehlt</span>';
  };
  const verbunden = Z.modus === 'konto' && Z.drive?.verbunden();
  const verb = [
    ['Google-Konto (privat)', Z.konto ? esc(Z.konto.email) : 'Anmeldung, nur du hast Zugriff', Z.modus === 'konto' ? (verbunden ? 'ok' : 'getrennt') : 2],
    ['Google Drive', 'Ablage und Datenbestand akte.json', Z.modus === 'konto' ? (verbunden ? 'ok' : 'getrennt') : 2],
    ['Google Kalender', 'Arzttermine lesen, Vorsorge-Erinnerungen schreiben', Z.modus === 'konto' ? (Z.drive?.kalenderErlaubt?.() && Z.drive?.kalenderSchreibenErlaubt?.() ? 'ok' : 'getrennt') : 3],
    ['Befund-Auswertung (Claude)', 'Dokumente lesen, Kurzfassung, Werte, Einordnung, TK-Diagnosen', kiBereit() ? 'ok' : Z.modus === 'konto' ? 'getrennt' : 5],
    ['Google Maps', 'Adressen, Telefon, Sprechzeiten', 8],
    ['Hintergrunddienst (Apps Script)', 'nachts: Eingang, Maps-Abgleich, Erinnerungen', 9],
  ];
  const pillVerb = s => s === 'ok' ? '<span class="pill st-ok">verbunden</span>' : s === 'getrennt' ? '<span class="pill st-bald">getrennt</span>' : `<span class="pill st-spaeter">Iteration ${s}</span>`;
  return `${BEISPIEL()}
  <div class="kopf"><div><h1>TK und Import</h1><p>Die TK bietet keine Schnittstelle, über die ein eigenes Programm die elektronische Patientenakte abrufen kann. Deshalb kommen die Daten über drei Wege in die Akte.</p></div></div>
  <div class="wege">
    <div class="weg"><span class="nr">Weg 1 · laufend</span><h3>Aus der TK-App teilen</h3><p>In der TK-App ein Dokument der Patientenakte öffnen, „Teilen“ antippen und Google Drive, Ordner <span class="mono">60 Gesundheit/Gesundheitsakte/00_Eingang</span> wählen. Unter Dokumente → Eingang ordnest du es ein.</p><span class="pill st-bald">am S26 noch zu prüfen</span></div>
    <div class="weg"><span class="nr">Weg 2 · vierteljährlich</span><h3>Behandlungsübersicht</h3><p>Die Abrechnungsdaten der TK enthalten jeden Arztkontakt mit Diagnosen (ICD-10). Als PDF in den Eingang legen und als „TK-Abrechnung“ ablegen; unten „Diagnosen auslesen“ – Claude liest sie, und du entscheidest, was in den Krankheitsverlauf kommt.</p><span class="pill st-ok">Auswertung mit Claude</span></div>
    <div class="weg"><span class="nr">Weg 3 · einmalig</span><h3>Auskunft für alle Jahre</h3><p>Leistungs- und Kostenauskunft nach § 305 SGB V bzw. Datenauskunft nach Art. 15 DSGVO bei der TK anfordern. Liefert die Historie, auch aus der Zeit vor der Patientenakte.</p><span class="pill st-spaeter">noch nicht angefordert</span></div>
  </div>
  <div class="grid2">
    <section class="panel"><div class="panel-kopf"><h2>Behandlungsübersichten</h2><span class="small muted">je Quartal</span></div>
      <div class="quartale"><span></span>${['Q1', 'Q2', 'Q3', 'Q4'].map(q => `<span class="label" style="text-align:center">${q}</span>`).join('')}
      ${jahre.map(j => `<b class="num">${j}</b>${[1, 2, 3, 4].map(q => zelle(j, q)).join('')}`).join('')}</div></section>
    <section class="panel verbindungen"><div class="panel-kopf"><h2>Verbindungen</h2></div>
      <div class="liste">${verb.map(([n, s, st]) => `<div class="zeile"><div class="grow"><div class="t">${n}</div><div class="s">${s}</div></div>${pillVerb(st)}</div>`).join('')}</div></section>
  </div>
  ${tkUnterlagen(a)}
  ${tkDiagnosen(a)}`;
}

function tkUnterlagen(a) {
  const docs = a.dokumente.filter(d => d.typ === 'TK-Abrechnung' || d.kat === 'tk').sort(nachDatum).reverse();
  const darf = Z.modus === 'konto' && kiBereit();
  return `<section class="panel"><div class="panel-kopf"><h2>TK-Unterlagen</h2><span class="small muted">${docs.length} Dokumente</span></div>
    ${docs.length ? `<div class="liste">${docs.map(d => `<div class="zeile" style="align-items:center"><div class="grow" data-doc="${d.id}" style="cursor:pointer"><div class="t">${esc(d.titel)}</div>
      <div class="s">${datum(d.datum)} · ${esc(d.typ)}${d.tkGelesen ? ` · Diagnosen ausgelesen am ${datum(d.tkGelesen)}${d.tkZeitraum ? ` (${qText(d.tkZeitraum[0])} bis ${qText(d.tkZeitraum[1])})` : ''}` : ''}</div></div>
      ${tkWirdGelesen(d.id) ? '<span class="small"><span class="dreher"></span> wird gelesen …</span>'
        : d.driveId && darf ? `<button class="btn klein${d.tkGelesen ? '' : ' primaer'}" data-tk-lesen="${d.id}">${d.tkGelesen ? 'Neu auslesen' : 'Diagnosen auslesen'}</button>` : ''}</div>`).join('')}</div>`
      : '<p class="small muted" style="margin:0">Noch keine TK-Unterlagen abgelegt. Behandlungsübersicht oder Auskunft als PDF in den Eingang legen und als Art „TK-Abrechnung“ ablegen.</p>'}
    ${docs.length && Z.modus === 'konto' && !kiBereit() ? '<p class="small muted" style="margin:10px 0 0">Zum Auslesen braucht die App den Claude-Schlüssel (Einstellungen → Befund-Auswertung).</p>' : ''}
  </section>`;
}

function tkDiagnosen(a) {
  const gruppen = tkAbgleich(a);
  if (!gruppen.length) return '';
  const nach = st => gruppen.filter(g => g.status === st);
  const neu = nach('neu'), bekannt = nach('bekannt'), verdacht = nach('verdacht'), anlass = nach('anlass'), ign = nach('ignoriert');
  const zeitraum = g => `${qText(g.quartale[0])}${g.quartale.length > 1 ? ' bis ' + qText(g.quartale.at(-1)) : ''} · ${g.quartale.length} ${g.quartale.length === 1 ? 'Quartal' : 'Quartale'}${g.laeuft ? ' · zuletzt kürzlich' : ''}`;
  const zeile = (g, knoepfe) => `<div class="zeile" style="align-items:center">${mark(g.kat)}<div class="grow"><div class="t"><span class="mono">${esc(g.icd)}</span> ${esc(g.text)}</div>
    <div class="s">${zeitraum(g)}${g.praxen.length ? ' · ' + esc(g.praxen.slice(0, 3).join(', ')) : ''}${g.codes.length > 1 ? ` · auch ${esc(g.codes.filter(c => c !== g.icd).join(', '))}` : ''}</div></div><div class="knoepfe" style="flex:none">${knoepfe}</div></div>`;
  const bekanntZeile = g => { const e = erk(g.erk); return zeile(g, g.erweitert
    ? `<button class="btn klein" data-tk-zeitraum="${g.schluessel}" title="${esc(e?.titel || '')}">Zeitraum ergänzen${g.erweitert.von ? ' ab ' + datum(g.erweitert.von) : ''}</button>`
    : `<button class="link" data-erk="${g.erk}">${esc(e?.titel || 'Erkrankung')}</button>`); };
  return `<section class="panel stack" style="gap:12px"><div class="panel-kopf" style="margin:0"><h2>Diagnosen aus den TK-Abrechnungsdaten</h2><span class="small muted">${gruppen.length} ICD-Gruppen</span></div>
    <p class="small muted" style="margin:0">Zusammengefasst nach ICD-Gruppe (z. B. M51 = Bandscheibenschäden). Ärzte kodieren in der Abrechnung oft weiter, was nur einmal behandelt wurde – bitte prüfen, bevor du übernimmst.</p>
    ${neu.length ? `<div class="panel-kopf" style="margin:4px 0 0"><h3 style="margin:0">Neu für den Krankheitsverlauf · ${neu.length}</h3>${neu.length > 1 ? `<button class="btn klein" data-aktion="tk-alle">Alle ${neu.length} übernehmen</button>` : ''}</div>
      <div class="liste">${neu.map(g => zeile(g, `<button class="btn klein primaer" data-tk-neu="${g.schluessel}">Übernehmen</button><button class="btn klein" data-tk-ignorieren="${g.schluessel}">Ignorieren</button>`)).join('')}</div>` : '<p class="small" style="margin:0">Alle Diagnosen sind schon im Krankheitsverlauf oder bewusst ignoriert.</p>'}
    ${bekannt.length ? `<h3 style="margin:8px 0 0">Schon im Verlauf · ${bekannt.length}</h3><div class="liste">${bekannt.map(bekanntZeile).join('')}</div>` : ''}
    ${verdacht.length ? `<h3 style="margin:8px 0 0">Nur als Verdacht kodiert · ${verdacht.length}</h3><div class="liste">${verdacht.map(g => zeile(g, `<button class="btn klein" data-tk-neu="${g.schluessel}">Trotzdem übernehmen</button><button class="btn klein" data-tk-ignorieren="${g.schluessel}">Ignorieren</button>`)).join('')}</div>` : ''}
    ${anlass.length ? `<details><summary class="small">Vorsorge, Impfungen und andere Anlässe · ${anlass.length} (kommen nicht in den Verlauf)</summary><div class="liste" style="margin-top:8px">${anlass.map(g => zeile(g, '')).join('')}</div></details>` : ''}
    ${ign.length ? `<details><summary class="small">Ignoriert · ${ign.length}</summary><div class="liste" style="margin-top:8px">${ign.map(g => zeile(g, `<button class="btn klein" data-tk-zeigen="${g.schluessel}">Wieder vorschlagen</button>`)).join('')}</div></details>` : ''}
  </section>`;
}

// ======================================================================
//  Einstellungen und Mehr
// ======================================================================
export function ansichtEinstellungen() {
  const a = A();
  const p = a.profil;
  const verbunden = Z.modus === 'konto' && Z.drive?.verbunden();
  return `${BEISPIEL()}
  <div class="kopf"><div><h1>Einstellungen</h1></div></div>
  <div class="grid2">
    <div class="stack">
      <section class="panel"><div class="panel-kopf"><h2>Profil</h2><button class="link" data-bearbeiten="profil:">Bearbeiten</button></div>
        <dl class="meta-grid"><dt>Name</dt><dd>${esc(p.name || '–')}</dd><dt>Anrede</dt><dd>${esc(rufname(p) || '–')}</dd><dt>Jahrgang</dt><dd>${esc(p.jahrgang || '–')}</dd><dt>Geschlecht</dt><dd>${esc(p.geschlecht || '–')}</dd><dt>Krankenkasse</dt><dd>${esc(p.kasse || '–')}</dd></dl></section>
      <section class="panel"><div class="panel-kopf"><h2>Fachbereiche</h2>${neuKnopf('kategorie', 'Neu')}</div>
        <div class="liste">${a.kategorien.map(k => `<button class="zeile" data-bearbeiten="kategorie:${k.id}" style="align-items:center">${mark(k.id)}<div class="grow"><div class="t">${esc(k.name)}</div>
          <div class="s">${a.aerzte.filter(x => x.kat === k.id).length} Ärzte · ${a.erkrankungen.filter(x => x.kat === k.id).length} Erkrankungen · ${a.dokumente.filter(x => x.kat === k.id).length} Dokumente${k.kein_fach ? ' · nur für Dokumente' : ''}</div></div></button>`).join('')}</div></section>
    </div>
    <div class="stack">
      <section class="panel"><div class="panel-kopf"><h2>Speicherort</h2></div>
        ${Z.modus === 'konto' ? `<dl class="meta-grid"><dt>Konto</dt><dd>${esc(Z.konto.email)}</dd><dt>Verbindung</dt><dd>${verbunden ? 'verbunden' : 'getrennt'}</dd>
          <dt>Akte</dt><dd class="mono">60 Gesundheit/Gesundheitsakte/akte.json</dd><dt>Gespeichert</dt><dd>${Z.ungespeichert ? 'Änderungen noch nicht übertragen' : Z.zuletztGespeichert ? 'zuletzt ' + Z.zuletztGespeichert.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : 'aktuell'}</dd>
          <dt>Sicherungen</dt><dd>täglich in <span class="mono">90_Sicherungen</span>, die letzten 30 Tage</dd></dl>
          <div class="knoepfe" style="margin-top:14px">${verbunden ? '<button class="btn" data-aktion="trennen">Verbindung trennen</button>' : '<button class="btn primaer" data-aktion="verbinden">Verbinden</button>'}
          <button class="btn" data-aktion="export">Akte als Datei speichern</button><button class="btn" data-aktion="abmelden-loeschen">Abmelden und Daten von diesem Gerät entfernen</button></div>`
        : `<p class="small" style="margin:0 0 12px">Du siehst Beispieldaten. Nichts davon wird gespeichert.</p><div class="knoepfe">${googleDrive.eingerichtet() || new URLSearchParams(location.search).has('test') ? '<button class="btn primaer" data-aktion="verbinden">Mit Google verbinden</button>' : ''}<button class="btn" data-aktion="begruessung">Zur Startseite</button></div>`}
      </section>
      ${Z.modus === 'konto' ? kiEinstellungen(a) : ''}
      ${Z.modus === 'konto' ? kalenderEinstellungen(a) : ''}
      <section class="panel"><div class="panel-kopf"><h2>Daten übernehmen</h2></div>
        <p class="small" style="margin:0 0 12px">Ergänzt die Akte um Einträge aus einer Import-Datei (.json), z. B. aus dem OneNote-Gesundheitstagebuch. Vorhandenes wird nicht gelöscht, doppelte Einträge werden übersprungen. Vor der Übernahme siehst du, was hinzukommt.</p>
        <label class="btn" for="import-datei">${svg('hochladen')}Import-Datei wählen …</label>
        <input id="import-datei" type="file" accept=".json,application/json" hidden>
        ${(a.importe || []).length ? `<p class="small muted" style="margin:10px 0 0">Bisher übernommen: ${a.importe.map(i => `${esc(i.quelle)} (${datum(i.datum.slice(0, 10))})`).join(', ')}</p>` : ''}
      </section>
      <section class="panel"><div class="panel-kopf"><h2>Über</h2></div><p class="small" style="margin:0">Gesundheitsakte, Version ${VERSION} vom ${STAND}. Die App läuft ohne eigenen Server; alle Daten liegen in deinem Google Drive und zwischengespeichert in diesem Browser.</p></section>
    </div>
  </div>`;
}

function kiEinstellungen(a) {
  const e = a.einstellungen || {};
  const v = e.kiVerbrauch;
  const offen = offeneDokumente(a).length;
  const st = stapelStand();
  const fehl = fehlgeschlageneDokumente(a);
  const verbunden = Z.drive?.verbunden();
  const usd = n => n.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' $';
  return `<section class="panel"><div class="panel-kopf"><h2>Befund-Auswertung (Claude)</h2></div>
    <p class="small" style="margin:0 0 12px">Claude liest Befunde, Arztbriefe, Laborberichte und Scans, fasst sie in einfachen Worten zusammen und schlägt Fach, Arzt, Erkrankung, Diagnosen (ICD-10) und Messwerte vor. Dafür wird das jeweilige Dokument an Anthropic übertragen.</p>
    <dl class="meta-grid">
      <dt>Schlüssel</dt><dd>${kiBereit() ? 'eingetragen · <button class="link" data-aktion="ki-entfernen">entfernen</button>' : !verbunden ? 'wird beim Verbinden geladen' : kiGeprueft() ? 'noch keiner' : 'wird geprüft …'}</dd>
      <dt>Modell</dt><dd>Claude Opus 5.5 · Arztbriefe, Befunde, Labor und Bildgebung mit höchster Denkstufe, Rechnungen und Formulare mit normaler</dd>
      <dt>Automatisch</dt><dd><label class="schalter"><input type="checkbox" data-ki-automatik ${e.kiAutomatisch === false ? '' : 'checked'}> neue Dateien im Eingang gleich auswerten</label></dd>
      <dt>Verbrauch</dt><dd>${v ? `${v.anzahl} Auswertungen seit ${datum(v.seit)}, etwa ${usd(kosten(v))}` : 'noch keine Auswertung'}</dd>
    </dl>
    ${!kiBereit() && verbunden ? `<form data-form="ki-schluessel" class="feldreihe" novalidate style="margin-top:12px;align-items:end" autocomplete="off">
      <div class="feld"><label for="ki-schluessel">Claude-API-Schlüssel</label><input id="ki-schluessel" name="schluessel" type="password" placeholder="sk-ant-…" autocomplete="off" spellcheck="false"></div>
      <div class="knoepfe"><button class="btn primaer" type="submit">Prüfen und speichern</button></div><p class="formular-fehler" hidden></p>
    </form>
    <p class="small muted" style="margin:8px 0 0">Den Schlüssel legst du in der Anthropic Console unter „API Keys“ an (console.anthropic.com, eigenes Konto mit Guthaben). Er wird nur in deinem Google Drive gespeichert (<span class="mono">Gesundheitsakte/claude-zugang.json</span>), nicht in der App und nicht auf GitHub.</p>` : ''}
    ${kiBereit() ? `<h3 style="margin:14px 0 6px">Vorhandene Dokumente</h3>
      ${st ? `<p class="small" style="margin:0 0 8px"><span class="dreher"></span> ${st.fertig} von ${st.gesamt} ausgewertet${st.fehler ? `, ${st.fehler} Fehler` : ''} … <button class="link" data-aktion="ki-stopp">anhalten</button></p>`
        : offen ? `<p class="small" style="margin:0 0 8px">${offen === 1 ? 'Ein Dokument mit Datei ist' : offen + ' Dokumente mit Datei sind'} noch nicht ausgewertet. Kosten etwa 5–15 Cent je Dokument, zusammen also rund ${usd(offen * 0.1)}. Eigene Notizen bleiben als „Eigene Notiz“ erhalten.</p>
          <button class="btn" data-aktion="ki-stapel">${svg('ki')}${offen === 1 ? 'Jetzt auswerten' : `Alle ${offen} auswerten`}</button>`
        : '<p class="small muted" style="margin:0">Alle Dokumente mit Datei sind ausgewertet.</p>'}
      ${fehl.length ? `<h3 style="margin:14px 0 6px">Nicht auswertbar · ${fehl.length}</h3><div class="liste">${fehl.map(d => `<div class="zeile" style="align-items:center"><div class="grow" data-doc="${d.id}" style="cursor:pointer"><div class="t">${esc(d.titel)}</div>
        <div class="s">${esc(d.kiFehler)}</div></div><button class="btn klein" data-ki-doc="${d.id}">Erneut versuchen</button></div>`).join('')}</div>` : ''}` : ''}
  </section>`;
}

function kalenderEinstellungen(a) {
  const e = a.einstellungen || {};
  const erlaubt = Z.drive?.kalenderErlaubt?.();
  const kal = e.kalender?.length ? e.kalender : ['primary'];
  const namen = Z.kalenderNamen || {};
  return `<section class="panel"><div class="panel-kopf"><h2>Google Kalender</h2>${erlaubt ? '<button class="link" data-aktion="kalender-abgleich">Jetzt abgleichen</button>' : ''}</div>
    <dl class="meta-grid">
      <dt>Lesen</dt><dd>${erlaubt ? 'erlaubt' : Z.drive?.verbunden() ? 'nicht erlaubt · <button class="link" data-aktion="kalender-freigeben">Zugriff erlauben</button>' : 'beim nächsten Verbinden'}</dd>
      <dt>Schreiben</dt><dd>${Z.drive?.kalenderSchreibenErlaubt?.() ? 'erlaubt, nur eigene Erinnerungen' : Z.drive?.verbunden() ? 'nicht erlaubt · <button class="link" data-aktion="kalender-freigeben">Zugriff erlauben</button>' : 'beim nächsten Verbinden'}</dd>
      <dt>Vorsorge</dt><dd><label class="schalter"><input type="checkbox" data-erinnerung-schalter ${erinnerungenAn(a) ? 'checked' : ''}> Erinnerungen in den Hauptkalender eintragen</label></dd>
      <dt>Vorlauf</dt><dd><select data-vorlauf aria-label="Vorlauf der Erinnerung">${[14, 28, 42, 56, 84].map(t => `<option value="${t}" ${(e.erinnerungVorlaufTage || VORLAUF_STANDARD) === t ? 'selected' : ''}>${t / 7} Wochen vor der Fälligkeit</option>`).join('')}</select></dd>
      <dt>Kalender</dt><dd>${kal.map(id => esc(namen[id] || (id === 'primary' ? 'Hauptkalender' : id))).join(', ')}${erlaubt ? ' · <button class="link" data-aktion="kalender-wahl">Auswählen</button>' : ''}</dd>
      <dt>Zeitraum</dt><dd>ab 2021 bis 2 Jahre voraus</dd>
      ${Z.kalender?.stand ? `<dt>Zuletzt</dt><dd>${Z.kalender.stand.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr, ${Z.kalender.gelesen} Einträge gelesen</dd>` : ''}
      <dt>Ignoriert</dt><dd>${(e.kalenderIgnoriert || []).length} Einträge${(e.kalenderIgnoriert || []).length ? ' · <button class="link" data-aktion="kalender-ignoriert-zuruecksetzen">zurücksetzen</button>' : ''}</dd>
    </dl>
    <h3 style="margin:14px 0 6px">Termine dieser Personen ausblenden</h3>
    <div class="filter">${(e.kalenderPersonen || []).map(p => `<button type="button" data-person-entfernen="${esc(p)}" title="Wieder einblenden" aria-pressed="false">${esc(p)} ✕</button>`).join('') || '<span class="small muted">noch keine</span>'}</div>
    <form data-form="person-neu" class="feldreihe" novalidate style="margin-top:8px;align-items:end">
      <div class="feld"><label for="person-neu">Name hinzufügen</label><input id="person-neu" name="name" placeholder="z. B. Vorname eines Kindes oder Haustiers"></div>
      <div class="knoepfe"><button class="btn" type="submit">Hinzufügen</button></div><p class="formular-fehler" hidden></p>
    </form>
    ${(e.kalenderRegeln || []).length ? `<h3 style="margin:14px 0 6px">Eigene Zuordnungsregeln</h3><div class="liste">${e.kalenderRegeln.map((r, i) => `<div class="zeile" style="align-items:center"><div class="grow"><div class="t">„${esc(r.stichwort)}“</div>
      <div class="s">→ ${esc(r.arzt ? (arzt(r.arzt)?.name || 'gelöschter Arzt') : kat(a, r.kat).name)}</div></div><button class="btn klein" data-regel-loeschen="${i}">Löschen</button></div>`).join('')}</div>` : ''}
    <p class="small muted" style="margin:12px 0 0">Gespeichert werden nur Einträge, die als Arzttermin erkannt werden: am Arztnamen, an Stichwörtern wie „Zahnarzt“ oder „Physio“ oder an deinen Regeln. Alles andere bleibt nur im Kalender.</p>
  </section>`;
}

export const MEHR_ZIELE =['dokumente', 'vorsorge', 'aerzte', 'tk', 'einstellungen'];
export const NAV = [
  ['start', 'Übersicht'], ['verlauf', 'Krankheitsverlauf'], ['faecher', 'Fachbereiche'], ['termine', 'Termine'],
  ['dokumente', 'Dokumente'], ['vorsorge', 'Vorsorge'], ['aerzte', 'Ärzte'], ['tk', 'TK und Import'], ['einstellungen', 'Einstellungen'],
];
/** Navigation am PC. Die Schwerpunkte stehen nicht in der Leiste, sondern in der Auswahl „Ansicht“ im Krankheitsverlauf. */
export const navListe = () => NAV;
/** Farbe je Schwerpunkt (Blutdruck rot, Rücken wie der Fachbereich Rücken & Orthopädie). */
const spFarbH = id => id === 'blutdruck' ? 352 : kat(A(), 'ruecken').h;
/** Schlagworte Blutdruck und Rücken: führen zur jeweiligen Schwerpunktseite. */
function spSchlagworte(aktiv = '') {
  return SCHWERPUNKTE.map(sp => `<a class="sp-tag cat" style="--h:${spFarbH(sp.id)}" href="#sp-${sp.id}" aria-pressed="${aktiv === sp.id}"${aktiv === sp.id ? ' aria-current="page"' : ''}>${svg(sp.icon)}${esc(sp.name)}</a>`).join('');
}
export function ansichtMehr() {
  const a = A();
  const ueber = a.vorsorge.filter(v => vorsorgeLage(a, v).status === 'ueber').length;
  const z = { dokumente: `${a.dokumente.length} Dokumente${Z.eingang?.length ? ` · ${Z.eingang.length} im Eingang` : ''}`, vorsorge: ueber ? `${ueber} überfällig` : 'alles im Blick', aerzte: `${a.aerzte.length} Praxen`, tk: 'Import und Verbindungen', einstellungen: 'Profil, Fachbereiche, Speicherort' };
  return `${BEISPIEL()}<div class="kopf"><div><h1>Mehr</h1></div></div>
  <section class="panel"><div class="liste">${MEHR_ZIELE.map(id => `<a class="zeile" href="#${id}" style="align-items:center"><span class="hinweis-icon" style="color:var(--accent)">${svg(id)}</span><div class="grow"><div class="t">${NAV.find(n => n[0] === id)[1]}</div><div class="s">${z[id]}</div></div></a>`).join('')}</div></section>`;
}

// ======================================================================
//  Detailblätter
// ======================================================================
const zuKnopf = `<button class="schliessen" data-zu aria-label="Schließen">${svg('zu')}</button>`;
export const blattKopf = (label, titel) => `<div class="blatt-kopf"><div><span class="label">${esc(label)}</span>${titel ? `<h2 style="font-size:1.35rem;margin-top:4px">${esc(titel)}</h2>` : ''}</div>${zuKnopf}</div>`;

export function blattDokument(id) {
  const a = A(); const d = finde(a, 'dokumente', id); if (!d) return null;
  const ar = arzt(d.arzt), e = erk(d.erk), link = dateiLink(d);
  return `${blattKopf(d.typ, d.titel)}
    <dl class="meta-grid">
      <dt>Datum</dt><dd>${datum(d.datum)}</dd><dt>Fach</dt><dd>${chip(d.kat)}</dd>
      <dt>Arzt</dt><dd>${ar ? esc(ar.name) : '–'}</dd>
      <dt>Erkrankung</dt><dd>${e ? esc(e.titel) + (e.icd ? ' <span class="mono">' + esc(e.icd) + '</span>' : '') : '–'}</dd>
      ${d.quelle ? `<dt>Quelle</dt><dd>${esc(d.quelle)}</dd>` : ''}
      ${schwerpunkteVon(A(), d, 'dokument').length ? `<dt>Schwerpunkt</dt><dd>${schwerpunkteVon(A(), d, 'dokument').map(s => `<a href="#sp-${s.id}" data-zu>${esc(s.name)}</a>`).join(', ')}</dd>` : ''}
      <dt>Datei</dt><dd class="mono">${d.datei ? esc(d.datei) : d.driveId ? 'in Google Drive' : 'keine Datei hinterlegt'}</dd>
    </dl>
    ${d.kurz || d.ki ? `<section class="ki"><span class="label">${svg('ki', 'width="14" height="14"')}${d.ki ? `Auswertung von Claude · ${kiStempel(d)}` : 'Inhalt / Notiz'}</span>${d.ki ? kiInhalt({ ...d, arztNeu: null, erkNeu: null }) : `<p>${esc(d.kurz)}</p>`}</section>` : ''}
    ${!d.ki && d.kiFehler ? `<p class="hinweis-text warn">Auswertung nicht möglich: ${esc(d.kiFehler)}</p>` : ''}
    ${d.notiz ? `<section class="ki"><span class="label">${svg('stift', 'width="14" height="14"')}Eigene Notiz</span><p>${esc(d.notiz)}</p></section>` : ''}
    ${wirdAusgewertet(d.id) ? '<p class="small"><span class="dreher"></span> Claude liest das Dokument …</p>' : ''}
    ${d.werte?.length ? `<section class="panel" style="padding:12px"><div class="tabelle-wrap" style="display:block"><table><thead><tr><th>Wert</th><th>Ergebnis</th><th>Referenz</th></tr></thead><tbody>
      ${d.werte.map(([n, w, ein, ref, hoch]) => `<tr style="cursor:default"><td>${esc(n)}</td><td class="num ${hoch ? 'wert-hoch' : ''}">${esc(w)} ${esc(ein)}${hoch ? ' ↑' : ''}</td><td class="num muted">${esc(ref)}</td></tr>`).join('')}
    </tbody></table></div></section>` : ''}
    <div class="knoepfe">${link ? `<a class="btn primaer" href="${esc(link)}" target="_blank" rel="noopener">${svg('datei')}In Drive öffnen</a>` : ''}
      <button class="btn" data-bearbeiten="dokument:${d.id}">${svg('stift')}Bearbeiten</button>
      ${d.driveId && Z.modus === 'konto' && !wirdAusgewertet(d.id) ? `<button class="btn" data-ki-doc="${d.id}">${svg('ki')}${d.ki ? 'Neu auswerten' : 'Mit Claude auswerten'}</button>` : ''}</div>`;
}
export function blattArzt(id) {
  const x = arzt(id); if (!x) return null;
  const a = A();
  const termine = a.termine.filter(t => t.arzt === id).sort(nachDatum).reverse().slice(0, 5);
  return `${blattKopf('Praxis')}${arztKarte(x)}
    ${termine.length ? `<section class="panel"><div class="panel-kopf"><h2>Termine</h2></div><div class="liste">${termine.map(terminZeile).join('')}</div></section>` : ''}`;
}
export function blattErkrankung(id) {
  const e = erk(id); if (!e) return null;
  return `${blattKopf('Erkrankung')}<div class="ereignisse ohne-linie">${ereignisKarte(e)}</div>`;
}
export function blattTermin(id) {
  const a = A(); const t = finde(a, 'termine', id); if (!t) return null;
  const ar = arzt(t.arzt), k = katVonTermin(a, t), d = tag(t.datum);
  return `${blattKopf('Termin', t.titel)}
    <dl class="meta-grid"><dt>Wann</dt><dd>${WT_LANG[WT[d.getDay()]]}, ${datum(t.datum)}${t.zeit ? `, ${t.zeit} Uhr` : ''} · ${relativ(t.datum)}</dd>
      <dt>Arzt</dt><dd>${ar ? esc(ar.name) : 'nicht zugeordnet'}</dd><dt>Fach</dt><dd>${k ? chip(k) : '–'}</dd>
      ${t.ort ? `<dt>Ort</dt><dd>${esc(t.ort)}</dd>` : ''}
      ${t.notiz ? `<dt>Notiz</dt><dd>${esc(t.notiz)}</dd>` : ''}<dt>Quelle</dt><dd>${t.quelle === 'kalender' ? 'Google Kalender' : t.quelle === 'import' ? 'Gesundheitstagebuch' + (t.eventId ? ', mit Kalendereintrag verknüpft' : '') : 'selbst erfasst' + (t.eventId ? ', mit Kalendereintrag verknüpft' : '')}</dd></dl>
    ${ar ? arztKarte(ar, false) : ''}
    <div class="knoepfe"><button class="btn primaer" data-bearbeiten="termin:${t.id}">${svg('stift')}${t.quelle === 'kalender' ? 'Arzt oder Fach ändern' : 'Bearbeiten'}</button>
      ${t.link && !t.link.startsWith('#') ? `<a class="btn" href="${esc(t.link)}" target="_blank" rel="noopener">${svg('kalender')}Im Kalender öffnen</a>` : ''}
      ${t.quelle === 'kalender' ? `<button class="btn gefahr" data-termin-ignorieren="${t.id}">Kein Arzttermin</button>` : ''}</div>`;
}

// ======================================================================
//  Schwerpunkte (Blutdruck, Rücken)
// ======================================================================
export const spFilter = { bd: '24h', quellen: new Set(['praxis', 'uhr', 'heim']) };
const SP_FARBE = { sys: 'hsl(24 var(--cat-s) var(--cat-l))', dia: 'hsl(212 var(--cat-s) var(--cat-l))', gewicht: 'var(--accent)' };
const SP_FORM = { praxis: 'voll', uhr: 'hohl', heim: 'quadrat' };
// Farbe folgt der Messquelle (feste Reihenfolge): Praxis blau, Uhr orange, Heim grün-blau
const Q_FARBE = { praxis: 'hsl(212 var(--cat-s) var(--cat-l))', uhr: 'hsl(24 var(--cat-s) var(--cat-l))', heim: 'hsl(165 var(--cat-s) var(--cat-l))' };
const zahlText = n => String(Math.round(n * 10) / 10).replace('.', ',');
const bdText = p => p ? `${zahlText(p.sys)}/${zahlText(p.dia)}` : '–';
function spMarken(a, x, typ) {
  const l = schwerpunkteVon(a, x, typ);
  return l.length ? ` ${l.map(s => `<span class="sp-marke">${esc(s.name)}</span>`).join(' ')}` : '';
}
function formLegende(quellen) {
  const z = { praxis: '<svg viewBox="0 0 14 14"><circle cx="7" cy="7" r="5" fill="var(--fg)"/></svg>', uhr: '<svg viewBox="0 0 14 14"><circle cx="7" cy="7" r="4.5" fill="none" stroke="var(--fg)" stroke-width="2"/></svg>', heim: '<svg viewBox="0 0 14 14"><rect x="2.5" y="2.5" width="9" height="9" rx="1.5" fill="var(--fg)"/></svg>' };
  return quellen.map(q => `<span>${z[q]}${esc(QUELLE_TEXT[q])}</span>`).join('');
}

/** „Gewicht 99,5 kg · −10,8 kg seit 17.11.2025“ – Veränderung seit Beginn der aktuellen Messreihe (ab 2025). */
function gewText(gew) {
  if (gew.length < 2) return '';
  const jetzt = gew.at(-1), start = gew.filter(p => p.datum >= '2025-01-01')[0] || gew[0];
  const diff = jetzt.wert - start.wert;
  return `<div class="s">Gewicht ${zahlText(jetzt.wert)} kg${start !== jetzt ? ` · ${diff > 0 ? '+' : '−'}${zahlText(Math.abs(diff))} kg seit ${datum(start.datum)}` : ''}</div>`;
}
/** Kacheln in der Übersicht. */
function spKacheln(a) {
  const mess = blutdruckMessungen(a).filter(m => m.art === '24h' && m.h24);
  const praxis = mess.filter(m => m.quelle === 'praxis').at(-1), letzte = mess.at(-1);
  const gew = gewichtVerlauf(a);
  const rSp = schwerpunkt('ruecken');
  const rErk = erkrankungenVon(a, rSp).filter(e => e.status !== 'abgeschlossen');
  const rTermine = a.termine.filter(t => gehoertZu(a, rSp, t, 'termin'));
  const jahr = rTermine.filter(t => tageBis(t.datum) <= 0 && tageBis(t.datum) > -365).length;
  const naechster = rTermine.filter(t => tageBis(t.datum) >= 0).sort(nachDatum)[0];
  return `<section class="sp-kacheln" aria-label="Meine Schwerpunkte">
    <a class="sp-kachel" href="#sp-blutdruck"><div class="sp-kopf">${svg('sp-blutdruck')}<b>Blutdruck</b></div>
      ${letzte ? `<div class="sp-zahl num">${bdText(letzte.h24 || letzte.tag)} <span>mmHg</span></div><div class="s">letzte 24-h-Messung, ${datum(letzte.datum)} · ${esc(QUELLE_TEXT[letzte.quelle])}</div>` : '<div class="s">Noch keine 24-h-Messung ausgewertet</div>'}
      ${praxis && praxis !== letzte ? `<div class="s">Praxis zuletzt: ${bdText(praxis.h24)} mmHg (${datum(praxis.datum)})</div>` : ''}
      ${gewText(gew)}</a>
    <a class="sp-kachel" href="#sp-ruecken"><div class="sp-kopf">${svg('sp-ruecken')}<b>Rücken</b></div>
      ${rErk.length ? `<div class="sp-zahl small" style="font-size:1rem">${esc(rErk[0].titel)}</div><div class="s">seit ${datum(rErk[0].von)}${rErk.length > 1 ? ` · +${rErk.length - 1} weitere` : ''}</div>` : '<div class="s">Keine laufende Rücken-Erkrankung</div>'}
      <div class="s">${jahr} Behandlungen in den letzten 12 Monaten${naechster ? ` · nächster Termin ${datum(naechster.datum)}` : ''}</div></a>
  </section>`;
}

export function ansichtSchwerpunkt(id) {
  const sp = schwerpunkt(id);
  if (!sp) return ansichtStart();
  return id === 'blutdruck' ? spBlutdruck(A(), sp) : spRuecken(A(), sp);
}

function spGemeinsam(a, sp) {
  const docs = a.dokumente.filter(d => gehoertZu(a, sp, d, 'dokument')).sort(nachDatum).reverse();
  const termine = a.termine.filter(t => gehoertZu(a, sp, t, 'termin')).sort(nachDatum);
  const kommend = termine.filter(t => tageBis(t.datum) >= 0), vorbei = termine.filter(t => tageBis(t.datum) < 0).reverse();
  const erks = erkrankungenVon(a, sp).sort((x, y) => y.von.localeCompare(x.von));
  const med = (a.medikamente || []).filter(m => gehoertZu(a, sp, m, 'medikament'));
  const empfehlungen = docs.filter(d => d.naechste?.length).slice(0, 2);
  return { docs, kommend, vorbei, erks, med, empfehlungen };
}
const erkZeile = e => `<button class="zeile" data-erk="${e.id}">${mark(e.kat)}<div class="grow"><div class="t">${esc(e.titel)}</div>
  <div class="s">${datum(e.von)}${e.bis ? ' bis ' + datum(e.bis) : ' bis heute'}${e.icd ? ` · <span class="mono">${esc(e.icd)}</span>` : ''}</div></div><span class="pill st-${e.status}">${STATUS_ERKRANKUNG[e.status]}</span></button>`;
function spListen(g, sp) {
  return `<div class="grid2">
    <div class="stack">
      ${g.empfehlungen.length ? `<section class="panel"><div class="panel-kopf"><h2>Aktuelle Empfehlungen</h2></div>${g.empfehlungen.map(d => `<div style="margin-bottom:10px"><div class="small muted">${datum(d.datum)} · <button class="link" data-doc="${d.id}">${esc(d.titel)}</button></div><ul style="margin:4px 0 0 18px;padding:0">${d.naechste.map(n => `<li>${esc(n)}</li>`).join('')}</ul></div>`).join('')}</section>` : ''}
      <section class="panel"><div class="panel-kopf"><h2>Termine</h2><a href="#termine">Alle Termine</a></div>
        ${g.kommend.length ? `<h3 style="margin:0 0 6px">Kommend</h3><div class="liste">${g.kommend.slice(0, 4).map(terminZeile).join('')}</div>` : '<p class="small muted" style="margin:0 0 8px">Kein kommender Termin.</p>'}
        ${g.vorbei.length ? `<h3 style="margin:10px 0 6px">Zuletzt · ${g.vorbei.length} insgesamt</h3><div class="liste">${g.vorbei.slice(0, 5).map(terminZeile).join('')}</div>` : ''}</section>
    </div>
    <div class="stack">
      <section class="panel"><div class="panel-kopf"><h2>Dokumente · ${g.docs.length}</h2><button class="link" data-sp-dokumente="${sp.id}">Alle im Verzeichnis</button></div>
        ${g.docs.length ? `<div class="liste">${g.docs.slice(0, 12).map(docZeile).join('')}</div>${g.docs.length > 12 ? `<p class="small muted" style="margin:8px 0 0">… und ${g.docs.length - 12} weitere</p>` : ''}` : '<p class="small muted" style="margin:0">Noch keine Dokumente zu diesem Thema.</p>'}
        <p class="small muted" style="margin:10px 0 0">Zugeordnet über Erkrankung, Fachbereich und Stichwörter. Im Dokument unter „Bearbeiten → Schwerpunkt“ lässt sich das ändern.</p></section>
    </div>
  </div>`;
}

function spBlutdruck(a, sp) {
  const g = spGemeinsam(a, sp);
  const alle = blutdruckMessungen(a);
  const art = spFilter.bd;
  const ziel = { '24h': [130, 80, '24 h'], tag: [135, 85, 'tagsüber'], nacht: [120, 70, 'nachts'] }[art];
  const gew = gewichtVerlauf(a);
  const vierundzwanzig = alle.filter(m => m.art === '24h');
  const praxis = vierundzwanzig.filter(m => m.quelle === 'praxis' && m.h24);
  const uhr = vierundzwanzig.filter(m => m.quelle === 'uhr' && m.h24);
  const uhrMonat = alle.filter(m => m.quelle === 'uhr' && m.art === 'monat').at(-1);
  const ueber = m => m.h24 && (m.h24.sys >= 130 || m.h24.dia >= 80);
  const startGew = gew.filter(p => p.datum >= '2025-01-01')[0] || gew[0], jetztGew = gew.at(-1);
  return `${BEISPIEL()}
  <div class="kopf"><div><h1>${svg('sp-blutdruck')} Blutdruck</h1><p>${g.erks.length ? g.erks.map(e => esc(e.titel)).join(', ') + ` · seit ${datum(g.erks.at(-1).von)}` : 'Alle Messungen, Befunde und Termine rund um den Blutdruck'}${g.med.length ? ' · ' + g.med.map(m => esc(m.name + (m.dosis ? ' ' + m.dosis : ''))).join(', ') : ''}</p></div></div>
  <div class="kennzahlen sp-zahlen">
    <div><b class="num">${praxis.length ? bdText(praxis.at(-1).h24) : '–'}</b><span>Praxis, 24 h · ${praxis.length ? datum(praxis.at(-1).datum) : 'keine'}</span></div>
    ${uhrMonat ? `<div><b class="num">${bdText(uhrMonat.h24)}</b><span>Huawei-Uhr, Mittel ${MON_LANG[+uhrMonat.datum.slice(5, 7) - 1]} ${uhrMonat.datum.slice(0, 4)} · ${uhrMonat.n} Messungen</span></div>` : `<div><b class="num">${uhr.length ? bdText(uhr.at(-1).h24) : '–'}</b><span>Huawei-Uhr, 24 h · ${uhr.length ? datum(uhr.at(-1).datum) : 'keine'}</span></div>`}
    <div><b class="num">${vierundzwanzig.filter(ueber).length} / ${vierundzwanzig.filter(m => m.h24).length}</b><span>24-h-Messungen über 130/80</span></div>
    ${jetztGew ? `<div><b class="num">${zahlText(jetztGew.wert)} kg</b><span>${startGew && startGew !== jetztGew ? `${jetztGew.wert - startGew.wert > 0 ? '+' : ''}${zahlText(jetztGew.wert - startGew.wert)} kg seit ${datum(startGew.datum)}` : 'Gewicht'}</span></div>` : ''}
  </div>
  ${bdJahre(a, alle, gew, art, ziel)}
  <section class="panel"><div class="panel-kopf"><h2>Alle Messungen</h2><span class="small muted">${alle.length} Einträge</span></div>
    <div class="tabelle-wrap" style="display:block"><table><thead><tr><th>Datum</th><th>Quelle</th><th>24 h</th><th>Tag</th><th>Nacht</th><th>Puls</th><th>Nachtabsenkung</th></tr></thead><tbody>
    ${[...alle].reverse().map(m => `<tr data-doc="${m.doc.id}" tabindex="0"><td class="num">${m.art === 'monat' ? datum(m.datum).slice(3) : datum(m.datum)}</td><td>${esc(QUELLE_TEXT[m.quelle])}${m.art === 'monat' ? ` <span class="muted small">Monatsmittel${m.n ? ` · ${m.n} Messungen` : ''}</span>` : ''}</td>
      ${m.ohneWerte ? '<td colspan="3" class="muted">Bericht fehlt – Werte in der Praxis anfordern</td>' : `<td class="num ${ueber(m) ? 'wert-hoch' : ''}">${bdText(m.h24)}</td><td class="num">${bdText(m.tag)}</td><td class="num">${bdText(m.nacht)}</td>`}<td class="num">${m.puls ? zahlText(m.puls) : '–'}</td>
      <td class="num">${m.dipping != null ? zahlText(m.dipping) + ' %' + (m.dipping < 10 ? ' <span class="muted small">(zu gering)</span>' : '') : '–'}</td></tr>`).join('')}
    </tbody></table></div></section>
  ${g.erks.length ? `<section class="panel"><div class="panel-kopf"><h2>Erkrankungen</h2></div><div class="liste">${g.erks.map(erkZeile).join('')}</div></section>` : ''}
  ${spListen(g, sp)}`;
}

/** Jahresmittel als Spannen je Messquelle, Zielbereich, Durchschnitt aller gewählten Messungen und Gewicht je Jahr. */
function bdJahre(a, alle, gew, art, ziel) {
  const an = spFilter.quellen;
  const wert = m => art === '24h' ? m.h24 : art === 'tag' ? m.tag : m.nacht;
  const mit = alle.filter(m => wert(m) && (art === '24h' || m.art === '24h'));
  const gewaehlt = mit.filter(m => an.has(m.quelle));
  const ohne = alle.filter(m => m.ohneWerte && an.has(m.quelle));
  const jahrVon = m => +m.datum.slice(0, 4);
  const alleJahre = [...mit, ...alle.filter(m => m.ohneWerte), ...gew].map(m => +m.datum.slice(0, 4));
  if (!alleJahre.length) return '<section class="panel"><p class="small muted">Noch keine Messwerte.</p></section>';
  const jahre = []; for (let j = Math.min(...alleJahre); j <= Math.max(...alleJahre, heute().getFullYear()); j++) jahre.push(j);
  const gruppen = ['praxis', 'uhr', 'heim'].filter(q => an.has(q)).map(q => ({ id: q, name: QUELLE_TEXT[q], farbe: Q_FARBE[q] }));
  const gewicht = m => m.art === 'monat' ? (m.n || 1) : 1;   // Monatsmittel zählen mit ihrer Zahl an Messungen
  const daten = [];
  for (const j of jahre) for (const g of gruppen) {
    const ms = gewaehlt.filter(m => jahrVon(m) === j && m.quelle === g.id); if (!ms.length) continue;
    const n = ms.reduce((s, m) => s + gewicht(m), 0);
    const sys = ms.reduce((s, m) => s + wert(m).sys * gewicht(m), 0) / n, dia = ms.reduce((s, m) => s + wert(m).dia * gewicht(m), 0) / n;
    const liste = ms.map(m => `${m.art === 'monat' ? 'Monat ' + datum(m.datum).slice(3) : datum(m.datum)}: ${bdText(wert(m))}${m.n ? ` (${m.n} Messungen)` : ''}`).join('\n');
    daten.push({ jahr: j, gruppe: g.id, oben: sys, unten: dia, textOben: String(Math.round(sys)), textUnten: String(Math.round(dia)),
      titel: `${j} · ${g.name} · ${ziel[2]}\nMittel ${Math.round(sys)}/${Math.round(dia)} mmHg aus ${ms.length} ${ms.length === 1 ? 'Messung' : 'Messungen'}\n${liste}` });
  }
  const schnitt = k => gewaehlt.length ? gewaehlt.reduce((s, m) => s + wert(m)[k], 0) / gewaehlt.length : null;
  const ss = schnitt('sys'), sd = schnitt('dia');
  const ohneDaten = art === '24h' ? ohne.map(m => ({ jahr: jahrVon(m), gruppe: m.quelle, titel: `${datum(m.datum)} · ${QUELLE_TEXT[m.quelle]}: Messung bekannt, Bericht mit Werten fehlt` })) : [];
  const knoepfe = ['praxis', 'uhr', 'heim'].map(q => `<button type="button" data-bdquelle="${q}" aria-pressed="${an.has(q)}"><i class="sp-q" style="background:${Q_FARBE[q]}"></i>${q === 'praxis' ? 'Praxis' : q === 'uhr' ? 'Huawei-Uhr' : 'Heim'}</button>`).join('');
  // Gewicht je Jahr: Spanne vom niedrigsten zum höchsten Wert, Kreis = Jahresmittel
  const gDaten = jahre.map(j => { const ps = gew.filter(p => +p.datum.slice(0, 4) === j); if (!ps.length) return null;
    const lo = Math.min(...ps.map(p => p.wert)), hi = Math.max(...ps.map(p => p.wert)), mi = ps.reduce((s, p) => s + p.wert, 0) / ps.length;
    return { jahr: j, gruppe: 'gewicht', oben: hi, unten: lo, mitte: mi, textOben: zahlText(Math.round(mi * 10) / 10), titel: `${j} · Gewicht\nMittel ${zahlText(Math.round(mi * 10) / 10)} kg, ${zahlText(lo)}–${zahlText(hi)} kg aus ${ps.length} Messungen` }; }).filter(Boolean);
  const mini = inhalt => `<svg viewBox="0 0 40 28" width="40" height="28" aria-hidden="true">${inhalt}</svg>`;
  const erkl = (bild, text) => `<div class="erkl">${bild}<span>${text}</span></div>`;
  return `<section class="panel"><div class="panel-kopf"><h2>Blutdruck je Jahr</h2>
    <div class="filter" role="group" aria-label="Zeitraum der Mittelwerte">${[['24h', '24 Stunden'], ['tag', 'Tag'], ['nacht', 'Nacht']].map(([k, t]) => `<button type="button" data-bdart="${k}" aria-pressed="${art === k}">${t}</button>`).join('')}</div></div>
    <div class="filter sp-quellen" role="group" aria-label="Messquellen ein- und ausblenden"><span class="small muted">Anzeigen:</span>${knoepfe}</div>
    ${gruppen.length && daten.length ? spannenJahre({ jahre, gruppen, daten, band: { von: ziel[1], bis: ziel[0] },
        linien: ss ? [{ y: ss, text: `Ø ${Math.round(ss)}` }, { y: sd, text: `Ø ${Math.round(sd)}` }] : [], hoehe: 280, label: `Blutdruck-Jahresmittel ${ziel[2]} je Messquelle` })
      + `<div class="sp-erklaerung">
        ${erkl(mini(`<rect x="15" y="6" width="10" height="16" rx="3" fill="${Q_FARBE.praxis}"/><text x="20" y="5" font-size="7" text-anchor="middle" fill="var(--fg)" font-weight="700">138</text><text x="20" y="28" font-size="7" text-anchor="middle" fill="var(--muted)">85</text>`), '<b>Säule</b> = Jahresmittel: oben der obere Wert (systolisch), unten der untere Wert (diastolisch), in mmHg')}
        ${erkl(mini(gruppen.map((g, k) => `<rect x="${6 + k * 11}" y="7" width="8" height="14" rx="2" fill="${g.farbe}"/>`).join('')), `<b>Farbe</b> = woher die Werte kommen: ${gruppen.map(g => `<i class="sp-q" style="background:${g.farbe}"></i>${esc(g.name)}`).join(', ')}`)}
        ${erkl(mini('<rect x="3" y="7" width="34" height="14" fill="var(--ok-soft)" stroke="var(--ok)" stroke-width="1"/>'), `<b>Grüne Fläche</b> = Zielbereich ${ziel[2]}: unter ${ziel[0]}/${ziel[1]} mmHg. Liegt die Säule ganz darin, ist der Wert im Ziel.`)}
        ${ss ? erkl(mini('<line x1="2" x2="30" y1="14" y2="14" stroke="var(--fg)" stroke-width="1.5" stroke-dasharray="2 3"/><text x="39" y="17" font-size="8" text-anchor="end" fill="var(--fg)" font-weight="700">Ø</text>'), `<b>Gepunktete Linien mit Ø</b> = Durchschnitt aller angezeigten Messungen: ${Math.round(ss)}/${Math.round(sd)} mmHg`) : ''}
      </div>`
      : '<p class="small muted">Für diese Auswahl gibt es keine Messwerte.</p>'}
    <p class="small muted" style="margin:10px 0 0">Die Langzeitmessung der Praxis ist medizinisch maßgeblich, Uhr und Heimmessung zeigen den Trend. ${art === '24h' ? 'Bei der Uhr und der Heimmessung zählen alle Einzelmessungen des Jahres.' : 'Tag und Nacht gibt es nur aus 24-Stunden-Messungen.'} Tippe auf eine Säule, um die Einzelwerte zu sehen.</p>
    ${gDaten.length ? `<h3 style="margin:20px 0 4px">Gewicht je Jahr</h3>${spannenJahre({ jahre, gruppen: [{ id: 'gewicht', name: 'Gewicht', farbe: 'var(--muted)' }], daten: gDaten, hoehe: 170, schritt: 5, rand: 3, label: 'Gewicht je Jahr' })}
      <div class="sp-erklaerung">${erkl(mini('<rect x="15" y="4" width="10" height="20" rx="3" fill="var(--muted)"/><circle cx="20" cy="15" r="3" fill="var(--surface)" stroke="var(--muted)" stroke-width="1.5"/>'), '<b>Säule</b> = leichtester bis schwerster Wert im Jahr, <b>weißer Punkt</b> und Zahl darüber = Jahresmittel in kg')}</div>` : ''}
  </section>`;
}

function spRuecken(a, sp) {
  const g = spGemeinsam(a, sp);
  const art = t => { const ar = t.arzt ? a.aerzte.find(x => x.id === t.arzt) : null; const s = norm(`${t.titel} ${ar?.fach || ''} ${ar?.name || ''}`);
    return /physio|krankengym/.test(s) ? 'Physiotherapie' : /osteopath/.test(s) ? 'Osteopathie' : 'Arzt (Orthopädie, Neurochirurgie, Radiologie)'; };
  const gruppen = [{ name: 'Arzt (Orthopädie, Neurochirurgie, Radiologie)', farbe: 'hsl(212 var(--cat-s) var(--cat-l))' }, { name: 'Physiotherapie', farbe: 'hsl(24 var(--cat-s) var(--cat-l))' }, { name: 'Osteopathie', farbe: 'hsl(300 var(--cat-s) var(--cat-l))' }];
  const vorbei = [...g.vorbei].reverse();
  const daten = [];
  if (vorbei.length) {
    const q = iso => `${iso.slice(0, 4)}-${Math.floor((+iso.slice(5, 7) - 1) / 3) + 1}`;
    let [j, n] = q(vorbei[0].datum).split('-').map(Number); const [je, ne] = q(heute().toISOString().slice(0, 10)).split('-').map(Number);
    if (n !== 1) n = 1;   // ab Jahresbeginn, damit die Jahreszahlen stimmen
    while (j < je || (j === je && n <= ne)) { daten.push({ quartal: `${j}-${n}`, werte: {} }); if (++n > 4) { n = 1; j++; } }
    for (const t of vorbei) { const z = daten.find(d => d.quartal === q(t.datum)); if (z) z.werte[art(t)] = (z.werte[art(t)] || 0) + 1; }
  }
  const befunde = g.docs.filter(d => ['Bildgebung', 'Befund', 'Arztbrief'].includes(d.typ));
  return `${BEISPIEL()}
  <div class="kopf"><div><h1>${svg('sp-ruecken')} Rücken</h1><p>Befunde, Behandlungen und Termine rund um Wirbelsäule und Bandscheiben</p></div></div>
  ${g.erks.length ? `<section class="panel"><div class="panel-kopf"><h2>Erkrankungen</h2><a href="#verlauf">Gesamter Verlauf</a></div><div class="liste">${g.erks.map(erkZeile).join('')}</div></section>` : ''}
  ${daten.length ? `<section class="panel"><div class="panel-kopf"><h2>Behandlungen je Quartal</h2><span class="small muted">${vorbei.length} Termine</span></div>
    ${saeulenQuartale({ gruppen, daten, label: 'Rücken-Behandlungen je Quartal' })}
    <div class="legende">${gruppen.map(x => `<span><i style="background:${x.farbe}"></i>${esc(x.name)}</span>`).join('')}</div>
    <p class="small muted" style="margin:8px 0 0">Gezählt werden vergangene Termine aus dem Kalender und dem Gesundheitstagebuch, die zum Rücken gehören.</p></section>` : ''}
  ${befunde.length ? `<section class="panel"><div class="panel-kopf"><h2>Befunde und Arztbriefe · ${befunde.length}</h2></div>
    <div class="liste">${befunde.slice(0, 8).map(d => `<button class="zeile" data-doc="${d.id}">${mark(d.kat)}<div class="grow"><div class="t">${esc(d.titel)}</div>
      <div class="s">${datum(d.datum)}${d.arzt && arzt(d.arzt) ? ' · ' + esc(arzt(d.arzt).name) : ''}</div>
      ${(d.diagnosen || []).length ? `<div class="s">${d.diagnosen.slice(0, 4).map(x => esc(x.text) + (x.icd ? ` <span class="mono">${esc(x.icd)}</span>` : '')).join(' · ')}</div>` : d.kurz ? `<div class="s">${esc(d.kurz.split(/(?<=\.)\s/)[0])}</div>` : ''}</div></button>`).join('')}</div></section>` : ''}
  ${spListen(g, sp)}`;
}
