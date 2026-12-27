# Formiche in 3D: pilota

Pagina di prova, separata dal sito pubblico: otto operaie generate interamente da codice (three.js, nessun modello importato).

- `js/gen.js`: generatore (superfici per sezioni, arti, occhi, peli e squame, ombre di contatto, microscultura).
- `js/pezzi.js`: zampe, antenne, mandibole e agganci comuni.
- `js/species.js`: le tre specie del pilota e l'elenco completo; `js/generi.js`: *Messor capitatus*, *Formica sanguinea*, *Cataglyphis italica*, *Temnothorax unifasciatus*, *Ponera coarctata*. Le sezioni sono ricalcate in pixel sulle foto AntWeb e convertite in millimetri con la barra di scala.
- `js/costruisci.js`: dalla descrizione di una formica alla scena three.js.
- `js/viewer.js`, `index.html`: visualizzatore, viste, confronto con la foto, specie in scala.
- `foto/`: copie delle foto AntWeb già usate dal sito (antweb1060047, antweb1060020, casent0280693, antweb1041822, casent0173153, casent0173188, casent0172740) e, per *Cataglyphis*, casent0102115 (non presente sul sito).

- `js/studio.js`: luci comuni ai due visualizzatori.

## Pagina di anatomia (`anatomia.html`)

I due modelli della pagina di anatomia del sito, qui in versione di prova.

Il sito usa copie di `gen.js`, `pezzi.js`, `generi.js`, `anatomia.js` e `studio.js`, in `formiche-ditalia/src/lib/formiche-3d/`: si modificano qui e si copiano con `./copia-nel-sito.sh` (`--controlla` segnala le differenze). I file `.ts` di quella cartella sono invece solo del sito: `prepara.ts` calcola il modello, `operaio.ts` lo fa in un web worker, `motore.ts` lo mostra. I nomi italiani e inglesi dei termini stanno in `formiche-ditalia/src/data/anatomy-terms.ts`; chi aggiunge un termine deve scriverlo lì e in `js/anatomia-viewer.js`.

- `js/anatomia.js`: *Tetramorium moravicum* (Myrmicinae) e l'elenco dei due modelli; *Formica sanguinea* (Formicinae) usa `formica(q, true)` in `js/generi.js`, versione con placche del mesosoma, fossette, orifizi, palpi e zampe dettagliate.
- `terms`: per ogni termine, le parti o le zone che si accendono e l'inquadratura. Ai 31 termini della pagina del sito se ne aggiungono 24 (bocca, fianchi, zampe, clipeo, peziolo, gastro, peli): 55 in tutto, 45 su un modello e 51 sull'altro. `peli` accende setole o pubescenza invece di una zona; `quadro` dà l'inquadratura.
- `js/anatomia-viewer.js`: elenco dei termini, evidenziazione, tocco sul modello.
- Accentuati perché si vedano: spine e lobi propodeali, sperone apicale, fossette clipeali, orifizi, denti. Mandibole aperte di 15 gradi apposta.
- Bocca (`apparato`, `scava` in `generi.js`): cavità scavata nella superficie del capo, labbro superiore, mascelle e labbro inferiore. Forme schematiche e parti divaricate per mostrarle; nelle foto non si vedono.
- Stimati: apparato boccale, palpi, pungiglione, acidoporo, orifizio metapleurale di *Tetramorium*, confine dorsale tra pronoto e mesonoto di *Tetramorium* (nella foto non c'è una sutura visibile), ventre, posa.

Per provarla: `npx serve tools/formiche-3d` (servono i moduli ES, quindi non basta aprire il file).

## Limiti

- Ricostruzioni divulgative: non usarle per identificare un esemplare.
- Stimati: ventre, spessori nascosti, posa, parte delle zampe, occhio di *Strumigenys argiola* e di *Ponera coarctata*, barba sotto il capo di *Cataglyphis* e di *Messor*, profilo del peziolo di *Cataglyphis* (nascosto da una zampa).
- *Cataglyphis italica* è ricalcata su AntWeb casent0102115. Sul sito c'è solo il genere.
- *Crematogaster scutellaris*: l'esemplare fotografato ha il capo insolitamente scuro; il rosso del modello viene da altri esemplari.
- *Strumigenys argiola*: tessuto spongioso reso con una rete regolare, più ordinata del vero; fianchi del torace semplificati.
- Fluidità: le tre specie del pilota sono fluide su iPhone 11 (prova a occhio), e così le cinque aggiunte.
- Licenza e fotografo di ogni immagine da verificare prima di un uso pubblico.
- Revisione delle cinque aggiunte: nessuna da rifare; *Messor* accettata per la prova, le altre quattro da perfezionare. I ritocchi successivi a quel giudizio (lobi frontali, clipeo, peziolo) non sono stati rivalutati.
- Di *Formica* e *Cataglyphis* si riconosce il genere, non con sicurezza la specie.
