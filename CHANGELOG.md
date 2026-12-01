# Changelog


Questo file registra tutte le modifiche che hanno effetto su codice, comportamento, documentazione, distribuzione o strumenti di sviluppo rispetto alla versione originaria di Luca Mari nella versione del 16 settembre. 

## Regola obbligatoria 

Per ogni modifica effettuata nel repository, aggiornare nella stessa modifica la
sezione `Unreleased` qui sotto. Inserire la voce nella categoria appropriata e
scriverla dal punto di vista di chi usa o mantiene il progetto. Non chiudere una
modifica senza questa registrazione; se una voce non e' applicabile, indicarne
esplicitamente il motivo nella revisione della modifica.

Le categorie da usare sono: `Added`, `Changed`, `Fixed`, `Removed`, `Security`.
Le versioni pubblicate mantengono le stesse categorie sotto un'intestazione con
versione e data nel formato `## [x.y.z] - AAAA-MM-GG`.

## Unreleased


### Added

- Il grafico X-Y supporta assi X e Y logaritmici indipendenti, anche nel player esportato.
- Gli slider possono essere disposti in orizzontale o verticale e rispondono alle quattro frecce direzionali.
- È possibile selezionare più widget con `Ctrl`/`⌘` + clic e trascinarli insieme.
- L'editor delle espressioni espone ora la costante `pi` nella guida e nell'autocompletamento.
- Le celle di testo accettano Markdown e formule LaTex delimitate da `$...$` o `$$...$$`.
- Il menu Help include un tutor socratico in sola lettura, con contesto del modello, della guida e del libro locale.
- AI Tutor ora è una finestra flottante ridimensionabile; le citazioni del libro sono cliccabili e le conversazioni possono essere azzerate o salvate in PDF.
- AI Tutor propone tre modelli OpenAI, risponde nella lingua della domanda, formatta LaTex e limita le risposte alla modellazione e ai sistemi dinamici.
- AI Tutor rende Markdown e formule nelle risposte, mostra le citazioni con il titolo della sezione e usa il riferimento STEL per le domande sulle formule.
- La guida delle funzioni documenta gli operatori `#` e `##`; `timeD` è disponibile come alias STEL esplicito di `dt`.
- AI Tutor permette di scegliere risposte brevi, medie o lunghe; la preferenza viene applicata direttamente alle istruzioni inviate al modello.
- I campi di configurazione di AI Tutor, inclusa la chiave API, sono compatti; i selettori del modello e della lunghezza della risposta sono affiancati e uniformi.

### Changed

- Le intestazioni della documentazione e il riferimento alla versione desktop indicano ora il 1 dicembre 2026.
- Added a Tools > Parameter fitting module that evolves up to ten numeric parameters to minimise the mismatch between a simulated time series and target data.
- Parameter fitting now applies the best values to the model and shows cancellable generation progress with an estimated remaining time.
- Parameter fitting retains its selections, ranges and results while its window is closed, and now provides contextual help for its controls.
- Algebraic nodes that use `readData(...)` can now be marked global and referenced by other nodes.
- `readData(...)` accepts numeric expressions and variables for Excel worksheet and cell/range coordinates, while keeping the file path literal for safe preloading.
- `readData(...)` può ora essere usato nelle espressioni di tutti i tipi di variabile, non solo nei parametri.
- Lo zoom della vista ora varia del 10% per comando; `Ctrl`/`⌘` + `+` e `Ctrl`/`⌘` + `-` restano disponibili mentre si modifica una formula.
- Il tema Minimalista è ora quello predefinito per le nuove installazioni; le preferenze Legacy già salvate restano rispettate.
- Il tasto `Tab` nella barra laterale passa ciclicamente alla proprietà successiva; `Shift` + `Tab` torna a quella precedente.
- Tutte le variabili di modello, non solo i parametri, possono essere rese globali.


### Fixed

- Prevented model reconstruction and formula editing from silently clearing `global` or `output` flags; `readData(...)` algebraic variables can remain global even when linked by an edge.
- Kept linked external-data file handles attached through undo/redo and workspace tab changes, while preventing delayed file restoration from an older model from affecting the active model.
- Added regression coverage for preservation of output flags and external-data metadata when a model is rebuilt.
- Gli errori di esecuzione sui nodi vengono rimossi non appena il modello viene modificato e sono ricalcolati alla successiva esecuzione.
- Il tutor socratico gestisce anche risposte HTTP non JSON e l'output strutturato della Responses API.
- Il filtro dell'ambito di AI Tutor riconosce le domande brevi nel contesto di un modello e la chat mostra un indicatore di generazione animato.
- AI Tutor risponde direttamente alle domande puntuali prima di proporre ulteriori verifiche o domande di approfondimento.
- Il filtro dell'ambito di AI Tutor è ora elastico: blocca soltanto richieste chiaramente estranee, senza rifiutare quesiti pertinenti formulati senza parole chiave tecniche.
- Il testo dei messaggi di AI Tutor può essere selezionato e copiato anche all'interno della finestra flottante, senza che `Ctrl`/`⌘` + `C` attivi la copia dei widget.


### Removed

_Nessuna rimozione per ora._

### Security

_Nessuna modifica di sicurezza per ora._
