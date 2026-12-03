# SP Finance · app v1.0

Web app (PWA) per iPhone affiancata al file `SP_FINANCE_.xlsm`.
Excel resta il riferimento: l'app registra i movimenti in mobilità e consulta i dati dello snapshot esportato da Excel.

## Cosa fa
- **Riepilogo**: ricavi, costi e risultato del mese contro budget, budget costi, patrimonio netto, fondo emergenza.
- **Movimenti**: elenco unico Excel + app con ID, stato e filtri (ricerca, conto, conto 2, pagamento, importo).
- **Nuovo movimento**: 8 preferiti, conto e conto 2 dal piano dei conti, A/S, Auto A/S, note. ID automatico `anno + 5001…9999`.
- **Conto economico**: struttura di ECO L.3, mese o progressivo, confronto con budget o mese precedente, dettaglio Conto → Conto 2 → movimenti.
- **Altro**: Patrimonio, Valuta acquisto (stesse formule del foglio), Sincronizza, Conti e preferiti, Backup.

## Ciclo con Excel
1. App → **Crea file Excel** (`SP_movimenti_….xlsx`).
2. Excel → macro **ImportaMovimentiApp** → salva.
3. Excel → macro **EsportaSnapshot** (`SP_snapshot_….json`).
4. App → **Importa snapshot**: i movimenti passano a "In Excel".

## Stati dei movimenti
| Stato | Significato |
|---|---|
| DA ESPORTARE | inserito nell'app, modificabile ed eliminabile |
| ESPORTATO | già nel file per Excel, in attesa dello snapshot |
| IN EXCEL | nato nell'app e confermato dallo snapshot |
| EXCEL | nato in Excel (sola lettura) |

## Dati e riservatezza
I dati restano solo nell'iPhone (memoria dell'app). Il repository contiene solo il codice.
**Non caricare mai** su GitHub snapshot, backup o file esportati: il file `.gitignore` li esclude.

## Aggiornare l'app
Sostituisci i file modificati nel repository e cambia `VERSIONE` in `sw.js`. Alla successiva apertura l'iPhone scarica la nuova versione (a volte serve chiudere e riaprire l'app due volte).

Libreria inclusa: SheetJS Community Edition 0.18.5 (`lib/`, licenza Apache 2.0).
