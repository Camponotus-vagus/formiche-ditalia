# Formiche in 3D: pilota

Pagina di prova, separata dal sito pubblico: tre operaie generate interamente da codice (three.js, nessun modello importato).

- `js/gen.js`: generatore (superfici per sezioni, arti, occhi, peli e squame, ombre di contatto, microscultura).
- `js/species.js`: le tre specie. Le sezioni sono ricalcate in pixel sulle foto AntWeb e convertite in millimetri con la barra di scala.
- `js/viewer.js`, `index.html`: visualizzatore, viste, confronto con la foto, specie in scala.
- `foto/`: copie delle foto AntWeb già usate dal sito (antweb1060047, antweb1060020, casent0280693).

Per provarla: `npx serve tools/formiche-3d` (servono i moduli ES, quindi non basta aprire il file).

## Limiti

- Ricostruzioni divulgative: non usarle per identificare un esemplare.
- Stimati: ventre, spessori nascosti, posa, parte delle zampe, occhio di *Strumigenys argiola*.
- *Crematogaster scutellaris*: l'esemplare fotografato ha il capo insolitamente scuro; il rosso del modello viene da altri esemplari.
- *Strumigenys argiola*: tessuto spongioso reso con una rete regolare, più ordinata del vero; fianchi del torace semplificati.
- Fluidità: provata a occhio su iPhone 11 (circa 60 fps) prima del nuovo tessuto spongioso; da riprovare su *Strumigenys*.
- Licenza e fotografo di ogni immagine da verificare prima di un uso pubblico.
