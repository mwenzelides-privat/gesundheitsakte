// Iteration 9: „Zu besprechen“ – was sich aus einem neu eingeordneten Dokument ergibt.
//
// Wird eine von Claude ausgewertete Datei aus dem Eingang übernommen, legt die App für jeden empfohlenen
// nächsten Schritt (z. B. „Kontrolle in 12 Monaten“) und für auffällige Messwerte einen Punkt an.
// Auf der Startseite lässt sich jeder Punkt erledigen, verwerfen oder als Erinnerung in den Google Kalender
// eintragen. Erinnerungen tragen die unsichtbare Markierung gesundheitsakte=besprechen, damit der
// Kalenderabgleich sie nicht für Arzttermine hält; andere Termine fasst die App nicht an.
import { Z, aendern } from './speicher.js';
import { finde } from './modell.js';
import { heuteIso, plusTage, plusMonate, neueId, datum } from './hilfen.js';

export const STATUS_BESPRECHEN = { offen: 'offen', geplant: 'Erinnerung eingetragen', erledigt: 'erledigt', verworfen: 'nicht nötig' };

/** Punkte für ein gerade abgelegtes Dokument anlegen (innerhalb von aendern aufrufen). Liefert die Anzahl. */
export function besprechenAnlegen(akte, doc) {
  const liste = (akte.besprechen ||= []);
  const neu = [];
  for (const text of doc.naechste || []) if (String(text).trim()) neu.push({ art: 'schritt', text: String(text).trim() });
  const auffaellig = (doc.werte || []).filter(w => Array.isArray(w) ? w[4] : w?.auffaellig)
    .map(w => Array.isArray(w) ? `${w[0]} ${w[1]}${w[2] ? ' ' + w[2] : ''}` : `${w.name} ${w.wert}${w.einheit ? ' ' + w.einheit : ''}`);
  if (auffaellig.length) neu.push({ art: 'werte', text: `Auffällige Werte besprechen: ${auffaellig.slice(0, 6).join(', ')}${auffaellig.length > 6 ? ' …' : ''}` });
  for (const p of neu) liste.push({ id: neueId('b'), doc: doc.id, ...p, erstellt: heuteIso(), status: 'offen' });
  return neu.length;
}

/** Was auf der Startseite steht: offene Punkte und eingetragene Erinnerungen, deren Tag erreicht ist. */
export function besprechenOffen(akte) {
  const heute = heuteIso();
  return (akte?.besprechen || []).filter(p => p.status === 'offen' || (p.status === 'geplant' && p.faellig && p.faellig <= heute))
    .filter(p => !p.doc || finde(akte, 'dokumente', p.doc));
}
export const besprechenGeplant = akte => (akte?.besprechen || []).filter(p => p.status === 'geplant' && p.faellig > heuteIso());

/** Datum aus „in 4 bis 6 Wochen“, „Kontrolle in 12 Monaten“, „jährlich“ … ab dem Datum des Dokuments. */
export function vorschlagDatum(text, basis = heuteIso()) {
  const t = String(text).toLowerCase();
  const heute = heuteIso();
  const ab = /^\d{4}-\d{2}-\d{2}$/.test(basis || '') ? basis : heute;
  const spaeter = d => d < heute ? plusTage(heute, 7) : d;
  // Nur echte Fristen („in 6 Monaten“, „nach 1,5 Jahren“, „alle 2 Jahre“, „in 4 bis 6 Wochen“) –
  // nicht „ab 50 Jahren“ oder Messwerte. Dezimalzahlen erlaubt.
  const m = t.match(/(?:\bin|\bnach|\balle|\binnerhalb(?: von)?)\s+(\d+(?:[.,]\d+)?)\s*(?:(?:bis|–|-)\s*\d+(?:[.,]\d+)?\s*)?(tag|woche|monat|jahr)/);
  if (m) {
    const n = parseFloat(m[1].replace(',', '.'));
    if (m[2] === 'monat' || m[2] === 'jahr') return spaeter(plusMonate(ab, Math.max(1, Math.round(n * (m[2] === 'jahr' ? 12 : 1)))));   // Kalendermonate: 31.08. + 6 Monate = 28.02.
    return spaeter(plusTage(ab, Math.max(1, Math.round(n * (m[2] === 'woche' ? 7 : 1)))));
  }
  if (/halbjährlich|halbjaehrlich|halbes jahr/.test(t)) return spaeter(plusMonate(ab, 6));
  if (/vierteljährlich|quartal/.test(t)) return spaeter(plusMonate(ab, 3));
  if (/jährlich|jaehrlich|einem jahr/.test(t)) return spaeter(plusMonate(ab, 12));
  if (/einem monat|monatlich/.test(t)) return spaeter(plusMonate(ab, 1));
  if (/einer woche|wöchentlich/.test(t)) return spaeter(plusTage(ab, 7));
  return plusTage(heute, 14);
}

export function besprechenSetzen(id, status) {
  aendern(a => { const p = (a.besprechen || []).find(x => x.id === id); if (p) { p.status = status; p.erledigtAm = status === 'offen' ? null : heuteIso(); } });
}

/** Erinnerung eintragen: im Google Kalender (wenn erlaubt) und in der Akte. Liefert die Meldung. */
export async function erinnerungEintragen(id, { titel, tag, notiz = '' }) {
  const p = (Z.akte.besprechen || []).find(x => x.id === id);
  if (!p) throw new Error('Diesen Punkt gibt es nicht mehr.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tag || '')) throw new Error('Bitte ein Datum wählen.');
  if (tag < heuteIso()) throw new Error('Das Datum liegt in der Vergangenheit. Bitte ein Datum ab heute wählen.');
  const doc = finde(Z.akte, 'dokumente', p.doc);
  const kal = Z.akte.einstellungen?.erinnerungKalender || 'primary';
  let ev = null;
  const drive = Z.drive;
  const kalOk = Z.modus === 'konto' && drive?.verbunden() && drive.kalenderSchreibenErlaubt?.();
  // Steht die Erinnerung schon im Kalender, darf sie nur mit Kalenderzugriff geändert werden – sonst bliebe der alte Eintrag verwaist.
  if (p.eventId && Z.modus === 'konto' && !kalOk) throw new Error('Diese Erinnerung steht schon im Google Kalender. Zum Ändern bitte mit Google verbinden und den Kalender freigeben.');
  if (kalOk) {
    const app = location.origin + location.pathname.replace(/[^/]*$/, '') + '#start';
    const daten = {
      summary: `Gesundheit: ${titel}`,
      description: [notiz, doc ? `Aus: ${doc.titel} vom ${datum(doc.datum)}` : '', `Empfehlung: ${p.text}`, 'Erinnerung aus deiner Gesundheitsakte.', app].filter(Boolean).join('\n\n'),
      start: { dateTime: `${tag}T09:00:00`, timeZone: 'Europe/Berlin' },
      end: { dateTime: `${tag}T09:15:00`, timeZone: 'Europe/Berlin' },
      transparency: 'transparent',
      reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 0 }] },
      extendedProperties: { private: { gesundheitsakte: 'besprechen', besprechenId: p.id } },
    };
    // Erst neu anlegen, dann die alte Erinnerung löschen: Scheitert das Anlegen, bleibt die alte gültig.
    ev = await drive.terminAnlegen(kal, daten);
    if (p.eventId && p.eventId !== ev.id) { try { await drive.terminLoeschen(p.kalenderId || kal, p.eventId); } catch (e) { console.warn('Alte Erinnerung:', e); } }
  }
  aendern(a => {
    const x = a.besprechen.find(y => y.id === id);
    Object.assign(x, { status: 'geplant', faellig: tag, titel, notiz, eventId: ev?.id || null, kalenderId: ev ? kal : null, link: ev?.htmlLink || null });
  });
  return ev ? `Erinnerung am ${datum(tag)} im Google Kalender eingetragen.` : `Erinnerung am ${datum(tag)} in der App vermerkt. Für den Google Kalender bitte verbinden und den Kalender freigeben.`;
}
