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


### Changed

- Added a Tools > Parameter fitting module that evolves up to ten numeric parameters to minimise the mismatch between a simulated time series and target data.
- Parameter fitting now applies the best values to the model and shows cancellable generation progress with an estimated remaining time.
- Parameter fitting retains its selections, ranges and results while its window is closed, and now provides contextual help for its controls.
- Algebraic nodes that use `readData(...)` can now be marked global and referenced by other nodes.
- `readData(...)` accepts numeric expressions and variables for Excel worksheet and cell/range coordinates, while keeping the file path literal for safe preloading.
- `readData(...)` può ora essere usato nelle espressioni di tutti i tipi di variabile, non solo nei parametri.


### Fixed

- Prevented model reconstruction and formula editing from silently clearing `global` or `output` flags; `readData(...)` algebraic variables can remain global even when linked by an edge.
- Kept linked external-data file handles attached through undo/redo and workspace tab changes, while preventing delayed file restoration from an older model from affecting the active model.
- Added regression coverage for preservation of output flags and external-data metadata when a model is rebuilt.


### Removed

_Nessuna rimozione per ora._

### Security

_Nessuna modifica di sicurezza per ora._
