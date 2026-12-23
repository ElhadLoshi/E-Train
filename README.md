# E-Train

App per telefono che segue un piano di allenamento di 27 settimane: mezza maratona di Firenze (aprile 2027) e Lavaredo 20K (24 giugno 2027).

**Si apre da qui:** https://elhadloshi.github.io/E-Train/

## Installarla su Android

1. Apri il link in Chrome.
2. Menu con i tre puntini, poi "Aggiungi a schermata Home" e "Installa".
3. Aprila dalla nuova icona. Da quel momento funziona anche senza rete.

## Cosa fa

- **Oggi**: allenamento del giorno, avanzamento della settimana, giorni da registrare, conto alla rovescia per le gare.
- **Piano**: 27 settimane, giorno per giorno. Ogni giorno si registra come fatto, modificato o saltato, con corsa, bici, Muay Thai, palestra, dolori, sonno, peso e note.
- **Palestra**: schede A e B in base alla fase, serie con kg, ripetizioni e secondi, valori dell'ultima volta, timer per il recupero.
- **Andamento**: km e dislivello a settimana, peso, ritmi ricalcolati dai test sui 10 km, diario dei carichi.
- **Resoconto**: testo da incollare in Claude, con il piano messo a confronto con quello che è stato fatto.
- **Aggiorna il piano**: si incolla il JSON restituito da Claude e l'app cambia le settimane, dopo aver mostrato le differenze.
- **Guida**: ritmi, regole, semaforo dei dolori, gare, alimentazione, checklist.

## Dove stanno i dati

Quello che registri sta sul telefono, nella memoria di Chrome. Se colleghi GitHub, l'app lo copia a ogni salvataggio nel repository privato `E-Train-dati`, un file per giorno; da lì arrivano anche attività, sonno e peso letti dal Garmin. Il token resta sul telefono. In più si può salvare un backup da "Dati e impostazioni".

I dati personali del piano (pesi di riferimento, dettagli fisici, testi completi della guida) sono in `dati-personali.json`, pubblico come il resto del repository. L'app lo legge al primo avvio; quello che cambi dopo resta sul telefono.

## Per chi ci mette mano

HTML, CSS e JavaScript senza dipendenze e senza compilazione. Per provarla serve un server locale qualsiasi, per esempio `npx serve`.

| File | Contenuto |
| --- | --- |
| `js/plan-data.js` | il piano: settimane, giorni, schede di palestra |
| `js/guide-data.js` | i testi della guida |
| `dati-personali.json` | pesi di riferimento, contesto e testi personali |
| `js/logic.js` | confronti, ritmi, semaforo, carichi proposti |
| `js/importer.js` | formato JSON `e-train-piano` |
| `js/report.js` | testo del resoconto |
| `js/sync.js`, `js/garmin.js` | copia su GitHub e dati del Garmin |
| `js/art.js` | illustrazioni SVG |
| `js/views/` | una schermata per file |

**A ogni pubblicazione** cambia `VERSION` in `sw.js` e in `js/install.js`, con lo stesso numero: così i telefoni ricevono l'avviso "Aggiorna". Se aggiungi un file, mettilo anche nell'elenco `FILES` di `sw.js`.

Caratteri: Bagel Fat One e Rubik, licenza SIL Open Font License (testi in `fonts/`).
