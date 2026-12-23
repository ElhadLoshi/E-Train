// Dati personali del piano (pesi di riferimento, contesto, testi completi della guida).
// Stanno in dati-personali.json e si caricano al primo avvio; quello che è già stato scritto nell'app vince.
import { get, set, silently } from './store.js';

export async function loadPersonal() {
  if (get.profile().guide) return false;
  try {
    const r = await fetch('dati-personali.json'); if (!r.ok) return false;
    const { formato, versione, ...file } = await r.json(); if (formato !== 'e-train-personale') return false;
    const mine = Object.fromEntries(Object.entries(get.profile()).filter(([, v]) => v !== '' && v != null));
    return silently(() => set.profile({ ...file, ...mine, weightRef: { ...file.weightRef, ...mine.weightRef } }));
  } catch (e) { console.warn('Dati personali non caricati', e); return false; }
}
