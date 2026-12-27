# Formiche in 3D: pilota

Pagina di prova, separata dal sito pubblico: otto operaie generate interamente da codice (three.js, nessun modello importato).

- `js/gen.js`: generatore (superfici per sezioni, arti, occhi, peli e squame, ombre di contatto, microscultura).
- `js/pezzi.js`: zampe, antenne, mandibole e agganci comuni.
- `js/species.js`: le tre specie del pilota e l'elenco completo; `js/generi.js`: *Messor capitatus*, *Formica sanguinea*, *Cataglyphis italica*, *Temnothorax unifasciatus*, *Ponera coarctata*. Le sezioni sono ricalcate in pixel sulle foto AntWeb e convertite in millimetri con la barra di scala.
- `js/viewer.js`, `index.html`: visualizzatore, viste, confronto con la foto, specie in scala.
- `foto/`: copie delle foto AntWeb già usate dal sito (antweb1060047, antweb1060020, casent0280693, antweb1041822, casent0173153, casent0173188, casent0172740) e, per *Cataglyphis*, casent0102115 (non presente sul sito).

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
