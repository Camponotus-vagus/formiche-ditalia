#!/bin/sh
# Copia nel sito i moduli usati dalla pagina di anatomia. Si modifica qui, poi si lancia questo script.
# Con --controlla non copia: segnala se le due versioni sono diverse.
cd "$(dirname "$0")" || exit 1
dest=../../formiche-ditalia/src/lib/formiche-3d
mkdir -p "$dest"
esito=0
for f in gen pezzi generi anatomia studio; do
  if [ "$1" = "--controlla" ]; then cmp "js/$f.js" "$dest/$f.js" || esito=1
  else cp "js/$f.js" "$dest/$f.js"; fi
done
exit $esito
