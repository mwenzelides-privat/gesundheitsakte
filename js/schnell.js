// Schnelleingabe: Akute Beschwerden, Ereignisse, Messwerte oder Medikamentenänderungen per Sprache oder Text erfassen.
//
// Ablauf: 1. diktieren oder tippen → 2. Claude ordnet ein (Fach, Erkrankung, Arzt, Werte, Medikamente, Termin,
// nächste Schritte) → 3. Vorschlag prüfen und ändern → 4. Übernehmen: Eintrag unter „Dokumente“ (ohne Datei),
// Zeile im Verlauf der Erkrankung, ggf. neue Erkrankung, Medikamente, Termin und Punkte unter „Zu besprechen“.
// Claude stellt keine Diagnosen; Unklares wird als unklar ausgewiesen.
import { Z, aendern } from './speicher.js';
import { anfragen } from './auswertung.js';
import { DOKUMENT_TYPEN, STATUS_ERKRANKUNG, finde, faecher } from './modell.js';
import { blattKopf } from './ansichten.js';
import { esc, heuteIso, neueId, datum, svg } from './hilfen.js';
import { KI_MODELL } from './konfig.js';

const A = () => Z.akte;
const sauber = s => String(s || '').trim();
const gueltig = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '');

// ---------------------------------------------------------------- Diktat (Spracherkennung des Browsers)
const Erkennung = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
export const diktatMoeglich = () => !!Erkennung;
let erkennung = null;

/** Diktat starten oder beenden. Erkannter Text wird an das Textfeld angehängt. */
export function diktatUmschalten() {
  const feld = document.querySelector('#schnell-text');
  const knopf = document.querySelector('[data-aktion="diktat"]');
  if (!feld || !Erkennung) return;
  if (erkennung) { erkennung.stop(); return; }
  const r = new Erkennung();
  r.lang = 'de-DE'; r.continuous = true; r.interimResults = true;
  const anfang = feld.value.trim();
  let fertig = '';
  const zwischen = document.querySelector('#schnell-zwischen');
  r.onresult = ev => {
    let vorlaeufig = '';
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      const t = ev.results[i][0].transcript;
      if (ev.results[i].isFinal) fertig += (fertig ? ' ' : '') + t.trim(); else vorlaeufig += t;
    }
    feld.value = [anfang, fertig].filter(Boolean).join(anfang && fertig ? '\n' : '');
    if (zwischen) zwischen.textContent = vorlaeufig;
  };
  r.onerror = ev => {
    const text = { 'not-allowed': 'Das Mikrofon ist nicht freigegeben. Bitte in den Browser-Einstellungen erlauben oder das Mikrofon der Tastatur nutzen.',
      'no-speech': 'Nichts gehört. Bitte noch einmal versuchen.', network: 'Für die Spracherkennung ist eine Internetverbindung nötig.' }[ev.error];
    const p = document.querySelector('#schnell-diktat-fehler');
    if (p && text) { p.textContent = text; p.hidden = false; }
  };
  r.onend = () => {
    erkennung = null;
    if (zwischen) zwischen.textContent = '';
    if (knopf) { knopf.classList.remove('aufnahme'); knopf.innerHTML = `${svg('mikro')}Diktieren`; }
  };
  erkennung = r;
  r.start();
  if (knopf) { knopf.classList.add('aufnahme'); knopf.innerHTML = `${svg('mikro')}Aufnahme läuft – tippen zum Beenden`; }
}
export function diktatBeenden() { if (erkennung) { erkennung.onend?.(); erkennung.abort(); erkennung = null; } }

// ---------------------------------------------------------------- Schritt 1: Eingabe
export function formSchnell(text = '', tag = heuteIso()) {
  const mic = diktatMoeglich()
    ? `<button class="btn" type="button" data-aktion="diktat">${svg('mikro')}Diktieren</button>`
    : '';
  return `${blattKopf('Schnelleingabe', 'Was ist passiert?')}
    <form data-form="schnell" class="formular" novalidate>
      <p class="small muted" style="margin:0">Beschwerden, Unfall, Messwert, neues oder geändertes Medikament, Arztbesuch – einfach erzählen.
        Zum Beispiel: „Seit gestern Abend starke Schmerzen im unteren Rücken links, strahlt ins Bein aus. Ibuprofen 400 genommen. Blutdruck heute früh 145 zu 92.“</p>
      <div class="feld"><label for="schnell-text">Notiz</label>
        <textarea id="schnell-text" name="text" rows="6" placeholder="${diktatMoeglich() ? 'Tippen oder auf „Diktieren“ drücken …' : 'Tippen oder das Mikrofon der Tastatur nutzen …'}">${esc(text)}</textarea>
        <span class="hilfe" id="schnell-zwischen" aria-live="polite"></span></div>
      <p class="hinweis-text warn" id="schnell-diktat-fehler" hidden></p>
      <div class="feldreihe">
        <div class="feld"><label for="schnell-datum">Datum (wenn nicht im Text genannt)</label><input id="schnell-datum" name="datum" type="date" value="${esc(tag)}" max="${heuteIso()}"></div>
      </div>
      <p class="formular-fehler" role="alert" hidden></p>
      <div class="knoepfe formular-knoepfe">
        ${mic}
        <button class="btn primaer" type="submit">${svg('ki')}Mit Claude einordnen</button>
        <button class="btn" type="button" data-aktion="schnell-ohne">Selbst einordnen</button>
      </div>
      ${diktatMoeglich() ? '<p class="small muted" style="margin:0">Die Spracherkennung läuft über den Browser (bei Chrome über Google). Der Text wird erst mit „Mit Claude einordnen“ an Claude geschickt.</p>' : ''}
    </form>`;
}

// ---------------------------------------------------------------- Schritt 2: Claude ordnet ein
const SYSTEM = `Du ordnest kurze, oft diktierte Notizen eines Patienten in seine private Gesundheitsakte ein: akute Beschwerden, Ereignisse (Unfall, Sturz, Zeckenbiss), selbst gemessene Werte, Medikamentenänderungen, Arztbesuche oder Telefonate mit der Praxis.

Grundsätze:
- Übernimm nur, was in der Notiz steht. Erfinde nichts. Stelle keine Diagnosen und bewerte nichts medizinisch.
- Diktierte Texte enthalten Erkennungsfehler. Korrigiere offensichtliche Fehler (z. B. Medikamentennamen, „145 zu 92“ → 145/92), aber nichts Inhaltliches.
- Relative Angaben („gestern“, „seit Montag“, „letzte Woche“) rechnest du mit dem angegebenen heutigen Datum um.
- Schreibe auf Deutsch, sachlich, knapp, aus Sicht der Akte („Seit 19.12. Schmerzen …“), ohne Patientennamen.

Felder:
- titel: kurz, ohne Datum, z. B. „Rückenschmerzen links mit Ausstrahlung ins Bein“, „Blutdruck-Selbstmessung“, „Sturz mit Prellung rechtes Knie“.
- datum: Tag des Ereignisses (JJJJ-MM-TT), sonst das vorgegebene Datum.
- typ: meist „Ereignis“; „Messwerte“ wenn es nur um gemessene Werte geht.
- kat: passender Fachbereich aus der Liste.
- arzt: ID einer Praxis aus der Liste, wenn die Notiz einen Kontakt mit ihr beschreibt. Sonst leer.
- erkrankung: ID einer vorhandenen Erkrankung, zu der die Notiz gehört (z. B. Rückenschmerzen zu einer bekannten Bandscheibenerkrankung). Sonst leer.
- erkrankung_neu: nur wenn es um ein neues, eigenständiges Gesundheitsproblem geht, das nicht in der Liste steht (z. B. „Erkältung“, „Zeckenbiss“, „Prellung Knie rechts“). Bezeichnung in einfachen Worten; ICD-10-GM-Code nur, wenn er eindeutig ist, sonst leer. Sonst beide Felder leer.
- erkrankung_status: nur wenn die Notiz es ausdrücklich sagt: „abgeschlossen“ (wieder gesund), „aktiv“ (erneut aufgetreten), „chronisch“. Sonst leer.
- verlauf_eintrag: eine Zeile für den Verlauf der Erkrankung, ohne Datum am Anfang, z. B. „Schmerzschub nach Gartenarbeit, Ibuprofen 400 mg“.
- kurz: 1 bis 4 Sätze Dokumentation: was, seit wann, wie stark, was wurde getan.
- werte: selbst gemessene Werte. Blutdruck als Wert „145/92“ mit Einheit „mmHg“, Puls in „/min“. Gewicht mit dem Namen „Gewicht TT.MM.JJJJ“ und Einheit „kg“. Dezimalkomma. Schmerzstärke als „Schmerzstärke“ mit Einheit „/10“, wenn genannt.
- medikamente: nur ausdrückliche Änderungen der Dauermedikation: „neu“ (neu verordnet oder dauerhaft begonnen), „aendern“ (andere Dosis), „absetzen“. Bei vorhandenen Medikamenten die ID angeben. Einmalige Einnahme (z. B. eine Schmerztablette) ist keine Änderung – die gehört in kurz bzw. verlauf_eintrag.
- termin: nur wenn die Notiz einen konkreten künftigen Termin nennt (Datum, ggf. Uhrzeit, Praxis). Sonst alles leer.
- naechste_schritte: was der Patient selbst vorhat oder nicht vergessen will (z. B. „Beim Hausarzt ansprechen, wenn es nicht besser wird“). Keine eigenen Empfehlungen.
- unklar: was aus der Notiz nicht eindeutig hervorgeht und geprüft werden sollte (z. B. ein nicht sicher erkanntes Medikament).
- sicherheit: 0 bis 100 – wie sicher die Zuordnung ist.`;

function schema(akte) {
  const leerOder = ids => ['', ...ids];
  const text = { type: 'string' };
  return {
    type: 'object', additionalProperties: false,
    required: ['titel', 'datum', 'typ', 'kat', 'arzt', 'erkrankung', 'erkrankung_neu', 'erkrankung_status', 'verlauf_eintrag', 'kurz', 'werte', 'medikamente', 'termin', 'naechste_schritte', 'unklar', 'sicherheit'],
    properties: {
      titel: text, datum: text,
      typ: { type: 'string', enum: DOKUMENT_TYPEN },
      kat: { type: 'string', enum: faecher(akte).map(k => k.id) },
      arzt: { type: 'string', enum: leerOder(akte.aerzte.map(a => a.id)) },
      erkrankung: { type: 'string', enum: leerOder(akte.erkrankungen.map(e => e.id)) },
      erkrankung_neu: { type: 'object', additionalProperties: false, required: ['titel', 'icd'], properties: { titel: text, icd: text } },
      erkrankung_status: { type: 'string', enum: ['', 'aktiv', 'chronisch', 'abgeschlossen'] },
      verlauf_eintrag: text, kurz: text,
      werte: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['name', 'wert', 'einheit'], properties: { name: text, wert: text, einheit: text } } },
      medikamente: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['aktion', 'medikament', 'name', 'dosierung', 'grund'],
        properties: { aktion: { type: 'string', enum: ['neu', 'aendern', 'absetzen'] }, medikament: { type: 'string', enum: leerOder((akte.medikamente || []).map(m => m.id)) }, name: text, dosierung: text, grund: text } } },
      termin: { type: 'object', additionalProperties: false, required: ['datum', 'zeit', 'titel', 'arzt'], properties: { datum: text, zeit: text, titel: text, arzt: { type: 'string', enum: leerOder(akte.aerzte.map(a => a.id)) } } },
      naechste_schritte: { type: 'array', items: text },
      unklar: { type: 'array', items: text },
      sicherheit: { type: 'integer' },
    },
  };
}

function kontext(akte, notiz, tag) {
  const p = akte.profil || {};
  return `Heute ist ${heuteIso()}. Vorgegebenes Datum: ${tag}.
Patient: Jahrgang ${p.jahrgang || 'unbekannt'}, ${p.geschlecht || 'Geschlecht unbekannt'}

Arten (typ): ${DOKUMENT_TYPEN.join(', ')}

Fachbereiche (kat):
${faecher(akte).map(k => `- ${k.id}: ${k.name}`).join('\n')}

Ärzte und Praxen (arzt):
${akte.aerzte.map(a => `- ${a.id}: ${a.name}${a.fach ? ' – ' + a.fach : ''} [kat ${a.kat}]`).join('\n') || '- (noch keine)'}

Erkrankungen (erkrankung):
${akte.erkrankungen.map(e => `- ${e.id}: ${e.titel}${e.icd ? ' (' + e.icd + ')' : ''} [kat ${e.kat}, ${STATUS_ERKRANKUNG[e.status] || e.status}, ${e.von || '?'} bis ${e.bis || 'heute'}]`).join('\n') || '- (noch keine)'}

Dauermedikation (medikament):
${(akte.medikamente || []).map(m => `- ${m.id}: ${m.name}, ${m.dosierung || 'Dosis unbekannt'}${m.bis ? ' (abgesetzt)' : ''}`).join('\n') || '- (keine)'}

Notiz des Patienten:
"""
${notiz}
"""`;
}

/** Notiz an Claude schicken und einen bearbeitbaren Vorschlag liefern. */
export async function schnellAuswerten(notiz, tag) {
  notiz = sauber(notiz);
  if (!notiz) throw new Error('Bitte zuerst etwas eintragen oder diktieren.');
  if (!gueltig(tag)) tag = heuteIso();
  const a = A();
  const { r, modell, zeit, kosten } = await anfragen(null, { system: SYSTEM, schema: schema(a), text: kontext(a, notiz, tag), art: 'Schnelleingabe', effort: 'medium', maxTokens: 12000 });
  const hat = (liste, id) => id && (a[liste] || []).some(x => x.id === id);
  const erkNeu = !hat('erkrankungen', r.erkrankung) && sauber(r.erkrankung_neu?.titel)
    ? { titel: sauber(r.erkrankung_neu.titel), icd: sauber(r.erkrankung_neu.icd).toUpperCase() } : null;
  // Gibt es die „neue“ Erkrankung schon unter gleichem Namen? Dann die vorhandene nehmen.
  const gleich = erkNeu && a.erkrankungen.find(e => e.titel.toLowerCase() === erkNeu.titel.toLowerCase());
  const t = r.termin || {};
  return {
    notiz,
    titel: sauber(r.titel) || 'Notiz',
    datum: gueltig(r.datum) && r.datum <= heuteIso() ? r.datum : tag,
    typ: DOKUMENT_TYPEN.includes(r.typ) ? r.typ : 'Ereignis',
    kat: faecher(a).some(k => k.id === r.kat) ? r.kat : null,
    arzt: hat('aerzte', r.arzt) ? r.arzt : null,
    erk: gleich ? gleich.id : hat('erkrankungen', r.erkrankung) ? r.erkrankung : erkNeu ? 'neu' : '',
    erkNeu: gleich ? null : erkNeu,
    erkStatus: ['aktiv', 'chronisch', 'abgeschlossen'].includes(r.erkrankung_status) ? r.erkrankung_status : '',
    verlauf: sauber(r.verlauf_eintrag),
    kurz: sauber(r.kurz),
    werte: (r.werte || []).filter(w => sauber(w.name) && sauber(w.wert)).map(w => [sauber(w.name), sauber(w.wert), sauber(w.einheit), '', false]),
    medikamente: (r.medikamente || []).filter(m => sauber(m.name) || hat('medikamente', m.medikament))
      .map(m => ({ aktion: m.aktion, medikament: hat('medikamente', m.medikament) ? m.medikament : null, name: sauber(m.name), dosierung: sauber(m.dosierung), grund: sauber(m.grund) })),
    termin: gueltig(t.datum) && t.datum >= heuteIso() ? { datum: t.datum, zeit: /^\d{1,2}:\d{2}$/.test(sauber(t.zeit)) ? sauber(t.zeit).padStart(5, '0') : '', titel: sauber(t.titel) || 'Arzttermin', arzt: hat('aerzte', t.arzt) ? t.arzt : null } : null,
    schritte: (r.naechste_schritte || []).map(sauber).filter(Boolean),
    unklar: (r.unklar || []).map(sauber).filter(Boolean),
    sicherheit: Math.max(0, Math.min(100, Math.round(Number(r.sicherheit) || 0))),
    ki: { modell, zeit, kosten },
  };
}

/** Leerer Vorschlag zum Selbst-Einordnen (ohne Claude). */
export function schnellLeer(notiz, tag) {
  const n = sauber(notiz);
  return { notiz: n, titel: n.split(/[.!?\n]/)[0].slice(0, 80) || 'Notiz', datum: gueltig(tag) ? tag : heuteIso(), typ: 'Ereignis', kat: null, arzt: null, erk: '', erkNeu: null, erkStatus: '',
    verlauf: '', kurz: n, werte: [], medikamente: [], termin: null, schritte: [], unklar: [], sicherheit: 0, ki: null };
}

// ---------------------------------------------------------------- Schritt 3: Vorschlag prüfen
const wertZeile = w => `${w[0]}: ${w[1]}${w[2] ? ' ' + w[2] : ''}`;
const MED_TEXT = { neu: 'Neu aufnehmen', aendern: 'Dosis ändern', absetzen: 'Absetzen' };

export function formSchnellVorschlag(v) {
  const a = A();
  Z.schnellVorschlag = v;
  const opt = (liste, wert) => liste.map(([w, t]) => `<option value="${esc(w)}" ${String(w) === String(wert ?? '') ? 'selected' : ''}>${esc(t)}</option>`).join('');
  const katOpt = [['', 'bitte wählen'], ...faecher(a).map(k => [k.id, k.name])];
  const arztOpt = [['', '– keiner –'], ...[...a.aerzte].sort((x, y) => x.name.localeCompare(y.name)).map(x => [x.id, x.name])];
  const erkOpt = [['', '– keine (nur als Eintrag) –'], ...(v.erkNeu ? [['neu', `Neu anlegen: ${v.erkNeu.titel}`]] : []), ['neu-leer', 'Neue Erkrankung anlegen …'],
    ...[...a.erkrankungen].sort((x, y) => (y.von || '').localeCompare(x.von || '')).map(e => [e.id, `${e.titel}${e.status === 'abgeschlossen' ? ' (abgeschlossen)' : ''}`])];
  const typOpt = DOKUMENT_TYPEN.filter(t => t !== 'TK-Abrechnung').map(t => [t, t]);
  const medName = m => m.medikament ? finde(a, 'medikamente', m.medikament)?.name || m.name : m.name;
  const ki = v.ki ? `<div class="label" style="display:flex;gap:6px;align-items:center">${svg('ki', 'width="14" height="14"')}Vorschlag von Claude · Sicherheit ${v.sicherheit} %</div>` : '<div class="label">Selbst einordnen</div>';

  return `${blattKopf('Schnelleingabe', 'Prüfen und übernehmen')}
    <form data-form="schnell-ok" class="formular" novalidate>
      ${ki}
      <blockquote class="schnell-original">${esc(v.notiz)}</blockquote>
      ${v.unklar.length ? `<div class="hinweis-text warn"><b>Bitte prüfen:</b> ${esc(v.unklar.join(' · '))}</div>` : ''}
      <div class="feld"><label for="s-titel">Titel *</label><input id="s-titel" name="titel" value="${esc(v.titel)}" required></div>
      <div class="feldreihe">
        <div class="feld"><label for="s-datum">Datum *</label><input id="s-datum" name="datum" type="date" value="${esc(v.datum)}" max="${heuteIso()}" required></div>
        <div class="feld"><label for="s-typ">Art</label><select id="s-typ" name="typ">${opt(typOpt, v.typ)}</select></div>
      </div>
      <div class="feldreihe">
        <div class="feld"><label for="s-kat">Fachbereich *</label><select id="s-kat" name="kat" required>${opt(katOpt, v.kat)}</select></div>
        <div class="feld"><label for="s-arzt">Arzt / Praxis</label><select id="s-arzt" name="arzt">${opt(arztOpt, v.arzt)}</select></div>
      </div>
      <div class="feld"><label for="s-kurz">Dokumentation</label><textarea id="s-kurz" name="kurz" rows="4">${esc(v.kurz)}</textarea></div>

      <fieldset class="schnell-gruppe"><legend>Verlauf</legend>
        <div class="feld"><label for="s-erk">Erkrankung</label><select id="s-erk" name="erk">${opt(erkOpt, v.erk)}</select></div>
        <div class="feldreihe" data-erk-neu ${v.erk === 'neu' || v.erk === 'neu-leer' ? '' : 'hidden'}>
          <div class="feld"><label for="s-erk-titel">Neue Erkrankung</label><input id="s-erk-titel" name="erkTitel" value="${esc(v.erkNeu?.titel || '')}"></div>
          <div class="feld"><label for="s-erk-icd">ICD-10 (wenn bekannt)</label><input id="s-erk-icd" name="erkIcd" value="${esc(v.erkNeu?.icd || '')}" class="mono"></div>
        </div>
        <div class="feldreihe">
          <div class="feld"><label for="s-verlauf">Zeile im Verlauf</label><input id="s-verlauf" name="verlauf" value="${esc(v.verlauf)}" placeholder="z. B. Schmerzschub nach Gartenarbeit"></div>
          <div class="feld"><label for="s-status">Status der Erkrankung</label><select id="s-status" name="erkStatus">${opt([['', 'unverändert'], ...Object.entries(STATUS_ERKRANKUNG)], v.erkStatus)}</select></div>
        </div>
      </fieldset>

      ${v.werte.length || !v.ki ? `<div class="feld"><label for="s-werte">Messwerte (eine Zeile je Wert: „Name: Wert Einheit“)</label>
        <textarea id="s-werte" name="werte" rows="${Math.max(2, v.werte.length)}" class="mono">${esc(v.werte.map(wertZeile).join('\n'))}</textarea></div>` : ''}

      ${v.medikamente.length ? `<fieldset class="schnell-gruppe"><legend>Medikamente</legend>
        ${v.medikamente.map((m, i) => `<label class="check"><input type="checkbox" name="med" value="${i}" checked> ${esc(MED_TEXT[m.aktion] || m.aktion)}: <b>${esc(medName(m))}</b>${m.dosierung ? ' – ' + esc(m.dosierung) : ''}</label>`).join('')}
      </fieldset>` : ''}

      ${v.termin ? `<fieldset class="schnell-gruppe"><legend>Termin</legend>
        <label class="check"><input type="checkbox" name="termin" checked> ${esc(v.termin.titel)} am ${datum(v.termin.datum)}${v.termin.zeit ? ', ' + esc(v.termin.zeit) + ' Uhr' : ''}${v.termin.arzt ? ' · ' + esc(finde(a, 'aerzte', v.termin.arzt)?.name || '') : ''}</label>
        <span class="hilfe">Wird in der App eingetragen, nicht im Google Kalender.</span>
      </fieldset>` : ''}

      ${v.schritte.length ? `<fieldset class="schnell-gruppe"><legend>Zu besprechen</legend>
        ${v.schritte.map((s, i) => `<label class="check"><input type="checkbox" name="schritt" value="${i}" checked> ${esc(s)}</label>`).join('')}
      </fieldset>` : ''}

      <p class="formular-fehler" role="alert" hidden></p>
      <div class="knoepfe formular-knoepfe">
        <button class="btn primaer" type="submit">Übernehmen</button>
        <button class="btn" type="button" data-aktion="schnell-zurueck">Text ändern</button>
        <button class="btn" type="button" data-zu>Abbrechen</button>
      </div>
    </form>`;
}

/** Messwerte aus dem Textfeld lesen: „Blutdruck: 145/92 mmHg“ → ['Blutdruck', '145/92', 'mmHg', '', false]. */
export function werteLesen(text) {
  return String(text || '').split('\n').map(z => z.trim()).filter(Boolean).map(z => {
    const i = z.lastIndexOf(':');
    if (i < 1) return null;
    const name = z.slice(0, i).trim();
    const m = z.slice(i + 1).trim().match(/^(\S+)\s*(.*)$/);
    return m ? [name, m[1], m[2].trim(), '', false] : null;
  }).filter(Boolean);
}

// ---------------------------------------------------------------- Schritt 4: übernehmen
export function schnellUebernehmen(fd) {
  const v = Z.schnellVorschlag;
  if (!v) throw new Error('Der Vorschlag ist nicht mehr vorhanden. Bitte die Schnelleingabe neu starten.');
  const wert = n => sauber(fd.get(n));
  const titel = wert('titel'), tag = wert('datum'), katId = wert('kat');
  if (!titel) throw new Error('Bitte einen Titel eintragen.');
  if (!gueltig(tag) || tag > heuteIso()) throw new Error('Bitte ein gültiges Datum (nicht in der Zukunft) wählen.');
  if (!katId) throw new Error('Bitte einen Fachbereich wählen.');
  const arztId = wert('arzt') || null;
  let erkWahl = wert('erk');
  const erkTitel = wert('erkTitel'), erkIcd = wert('erkIcd').toUpperCase();
  if ((erkWahl === 'neu' || erkWahl === 'neu-leer') && !erkTitel) throw new Error('Bitte die neue Erkrankung benennen oder „keine“ wählen.');
  const verlauf = wert('verlauf'), erkStatus = wert('erkStatus');
  const werte = fd.has('werte') ? werteLesen(fd.get('werte')) : v.werte;
  const meds = fd.getAll('med').map(i => v.medikamente[+i]).filter(Boolean);
  const schritte = fd.getAll('schritt').map(i => v.schritte[+i]).filter(Boolean);
  const mitTermin = fd.get('termin') === 'on' && v.termin;
  const stand = datum(tag);
  const teile = [];

  aendern(x => {
    // Erkrankung: vorhandene ergänzen oder neue anlegen
    let erk = null;
    if (erkWahl === 'neu' || erkWahl === 'neu-leer') {
      erk = x.erkrankungen.find(e => e.titel.toLowerCase() === erkTitel.toLowerCase());
      if (!erk) {
        erk = { id: neueId('e'), titel: erkTitel, icd: erkIcd, kat: katId, von: tag.slice(0, 7), bis: erkStatus === 'abgeschlossen' ? tag.slice(0, 7) : null,
          status: erkStatus || 'aktiv', aerzte: arztId ? [arztId] : [], notiz: '' };
        x.erkrankungen.push(erk); teile.push(`Erkrankung „${erkTitel}“ angelegt`);
      }
    } else if (erkWahl) erk = finde(x, 'erkrankungen', erkWahl);
    if (erk) {
      const zeile = `${stand}: ${verlauf || titel}`;
      if (!String(erk.notiz || '').includes(zeile)) erk.notiz = [sauber(erk.notiz), zeile].filter(Boolean).join('\n');
      if (arztId && !(erk.aerzte || []).includes(arztId)) erk.aerzte = [...(erk.aerzte || []), arztId];
      if (erkStatus && erk.status !== erkStatus) {
        erk.status = erkStatus;
        erk.bis = erkStatus === 'abgeschlossen' ? tag.slice(0, 7) : null;
      }
      if (!teile.length) teile.push(`im Verlauf von „${erk.titel}“ ergänzt`);
    }

    // Eintrag (Dokument ohne Datei) – die eigentliche Dokumentation
    const doc = {
      id: neueId('d'), datum: tag, titel, typ: wert('typ') || 'Ereignis', kat: katId, quelle: 'Spracheingabe', arzt: arztId, erk: erk?.id || null,
      kurz: wert('kurz'), werte, diagnosen: [], naechste: schritte, notiz: `Eigene Notiz (Schnelleingabe): „${v.notiz}“`,
      ...(werte.length ? { messquelle: 'heim' } : {}),
      ...(v.ki ? { ki: true, kiModell: v.ki.modell || KI_MODELL, kiStand: heuteIso(), kiZeit: v.ki.zeit || null, kiKosten: v.ki.kosten ?? null, kiStufe: 'medium' } : {}),
    };
    x.dokumente.push(doc);

    // Medikamente
    for (const m of meds) {
      const vorhanden = m.medikament ? finde(x, 'medikamente', m.medikament) : null;
      if (m.aktion === 'neu' && !vorhanden) {
        (x.medikamente ||= []).push({ id: neueId('m'), name: m.name, dosierung: m.dosierung, seit: tag, grund: m.grund, erk: erk?.id || null });
        teile.push(`Medikament „${m.name}“ aufgenommen`);
      } else if (vorhanden && m.aktion === 'absetzen') {
        vorhanden.bis = tag; vorhanden.dosierung = `abgesetzt am ${stand} (vorher: ${vorhanden.dosierung || '–'})`;
        teile.push(`„${vorhanden.name}“ als abgesetzt markiert`);
      } else if (vorhanden) {
        vorhanden.dosierung = `${m.dosierung || vorhanden.dosierung} (Stand ${stand})`; delete vorhanden.bis;
        teile.push(`Dosis von „${vorhanden.name}“ geändert`);
      }
    }

    // Termin (nur in der App)
    if (mitTermin) {
      const t = v.termin;
      x.termine.push({ id: neueId('t'), quelle: 'manuell', datum: t.datum, zeit: t.zeit, titel: t.titel, arzt: t.arzt || null, kat: t.arzt ? null : katId, notiz: `Aus der Schnelleingabe vom ${stand}`, manuell: true });
      teile.push(`Termin am ${datum(t.datum)} eingetragen`);
    }

    // Zu besprechen
    for (const s of schritte) (x.besprechen ||= []).push({ id: neueId('b'), doc: doc.id, art: 'schritt', text: s, erstellt: heuteIso(), status: 'offen' });
    if (schritte.length) teile.push(`${schritte.length} ${schritte.length === 1 ? 'Punkt' : 'Punkte'} unter „Zu besprechen“`);
  });
  Z.schnellVorschlag = null;
  return `Erfasst: „${titel}“${teile.length ? ' – ' + teile.join(', ') : ''}.`;
}

// ---------------------------------------------------------------- Testmodus (?test)
export function schnellTestAntwort(anfrage) {
  const s = anfrage.output_config.format.schema.properties;
  const erste = n => s[n].enum.filter(Boolean)[0] || '';
  const kat = s.kat.enum.includes('ruecken') ? 'ruecken' : s.kat.enum[0];
  const notiz = anfrage.messages[0].content.at(-1).text.split('"""')[1] || '';
  const r = {
    titel: 'Rückenschmerzen links (Test)', datum: heuteIso(), typ: 'Ereignis', kat, arzt: '',
    erkrankung: erste('erkrankung'), erkrankung_neu: { titel: erste('erkrankung') ? '' : 'Rückenschmerzen (Test)', icd: '' }, erkrankung_status: '',
    verlauf_eintrag: 'Schmerzschub, Ibuprofen 400 mg (Test)',
    kurz: `Testauswertung der Notiz: ${notiz.trim().slice(0, 120)}`,
    werte: /blutdruck/i.test(notiz) ? [{ name: 'Blutdruck', wert: '145/92', einheit: 'mmHg' }] : [],
    medikamente: /ibuprofen/i.test(notiz) ? [{ aktion: 'neu', medikament: '', name: 'Ibuprofen 400 mg', dosierung: 'bei Bedarf', grund: 'Rückenschmerzen' }] : [],
    termin: /termin/i.test(notiz) ? { datum: '2027-01-15', zeit: '9:30', titel: 'Hausarzt (Test)', arzt: erste('arzt') } : { datum: '', zeit: '', titel: '', arzt: '' },
    naechste_schritte: ['Beim nächsten Arzttermin ansprechen (Test)'], unklar: [], sicherheit: 80,
  };
  return { model: KI_MODELL, stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(r) }], usage: { input_tokens: 2500, output_tokens: 400 } };
}

