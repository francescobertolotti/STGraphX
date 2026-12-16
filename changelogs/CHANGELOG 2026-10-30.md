# Changelog

## 2026-10-21

- Added the initial NetLogo Web submodel integration: `.nlogo` and `.nlogox`
  models can be prepared through the bundled Tortoise runtime, with numeric
  scalar globals and numeric lists exposed as DSGraph outputs.
- Added the GPL-2.0-or-later distribution notice and the NetLogo Web/Tortoise
  attribution required by the bundled runtime.
- Documented the separate MPL notices for original STGraphX files and the GPL
  terms applicable to DSGraph distributions that include NetLogo Web.
- Fixed headless NetLogo Web execution for models with widgets (including
  `Virus.nlogox`) and added valid DSGraph aliases for globals containing
  NetLogo-only symbols such as `%` and `-`.
- NetLogo runtime state is cleared when the model is reset or the linked
  NetLogo file changes.
- NetLogo slider and switch widgets are now exposed as bindable submodel
  inputs, using their DSGraph-safe aliases.
- Opening an executed DSGraph submodel now carries the current node values
  into the submodel tab.
- Double-clicking a NetLogo submodel no longer attempts to open it as a
  DSGraph document.
- The legacy symbolic form `array([n,n], expression)` now creates a matrix,
  while explicit vector axes remain supported.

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

- Added multiple breakpoint conditions with individual enable/disable checkboxes, removal, and AND/OR evaluation modes. Conditions default to simultaneous AND evaluation; disabled conditions are ignored, and configurations persist with backward compatibility for single-breakpoint models and undo/redo.

- Fixed Scenario Manager to include parameters and inputs from nested DSGraph submodels using qualified instance names. Scenario values now survive reset and model reopening without modifying shared submodel files; existing root-model scenarios remain compatible.

- Fixed the NetLogo Virus regression test: the official model is now included under `tests/fixtures/netlogo/`, with original attribution and license, and all test files are resolved relative to the test location instead of the working directory.

- Changed `appendRow(matrix, row[, position])`: its optional `position` argument now places the row at the end (`0`, default) or at the beginning (`1`).
- Added keyboard control for a selected Slider widget: Arrow Up and Arrow Down change its value by one configured step.
- Changed Excel `readData` rectangular selections with one row or one column to return a one-dimensional array instead of an `n×1` or `1×m` matrix.
- Changed expanded Table widgets to render multiple vectors or matrices as indexed rows and separate variable columns; the corner header is now `Index`/`Indice`.
- Changed Excel `readData` ranges to pad cells outside the currently populated worksheet area with `0`, allowing a model to reserve future rows without changing its expression.
- Changed new Table widgets to display two decimal digits by default.
- Fixed Excel `readData` imports for Italian-formatted values: textual decimal-comma numbers such as `0,012` are converted to numbers, and blank spreadsheet cells now return `0`.
- Fixed XLS/XLSX `readData` worksheet, cell and range selections in the browser player: unevaluated parameters are no longer mistakenly converted into an external value of `0` before their expression runs.
- Fixed Decision model persistence on model import and runtime-template loading, so its configuration survives saving and reopening a model.
- Changed Decision model `choice` results to accept textual options: a numeric list returns the selected number, while a textual or mixed list returns the selected option's zero-based index.
- Changed the saved OpenAI API key field to remain visibly masked after saving during the current local-server session.
- Fixed Decision model execution for `choice` and `score`: requests now use the current Decisions API schema, score ranges are constrained to the API-supported 2–10 levels, and scores are mapped back to the configured numeric range.
- Fixed the Decision model double-click editor, including clicks on its central link port; duplicate mouse/pointer handling no longer creates a conflicting self-link attempt.
- Added the local, server-side Decisions API relay foundation for Decision Model nodes; it reads `OPENAI_API_KEY` only from ignored `.env.local` and never exposes it to the browser.
- Added Decision Model nodes with numeric placeholders, predicate/choice/score results, score ranges, and parallel Decisions API evaluation before each simulation step.
- Refined Decision model UX: hexagonal node, Insert placement and Alt+5 shortcut, dedicated double-click instructions/type/input editor, and API-key entry in Manage data links and secrets.
- Fixed Decision model choice validation and API-key save feedback, so valid numeric choices are no longer rejected before execution.
- Fixed Decision model validation so a configured node is not rejected as a missing algebraic behaviour.
- Fixed Decision model execution: widget refreshes no longer erase the numeric API result before dependent nodes can use it.
- Fixed live Decision model editing: instructions now update the executable configuration while typing, including when the simulation is started with a keyboard shortcut.
- Added the working `Alt+5` shortcut for inserting a Decision model node.
- Documented Decision model configuration, numeric result modes, placeholders and local-session secret handling.
- Added validation for the explicit, integer score range required by Decision model score results.
- Updated the Quick Start to use the renamed `Manage data links and secrets` command.
- Reserved the ignored local `.env.local` configuration file for development-only secrets.
- Fixed web-app `readData` loading for XLS/XLSX selections: worksheet and cell/range arguments now retain the parsed workbook instead of being treated as an already-selected matrix.

### Added

- `readData("...")` può ora leggere file CSV, XLS e XLSX; per i fogli Excel usa il primo foglio non vuoto, sia nell'editor sia nei runtime player e headless.
- `readData` per XLS e XLSX accetta ora foglio, singola cella o intervallo rettangolare con coordinate 1-based, ad esempio `readData("dati.xlsx", 2, 1, 1, 10, 3)`.
- Ripristinati gli operatori vettoriali `#` per anteporre, aggiungere o concatenare e `##` per rimuovere un numero di valori dall'inizio o dalla fine di un vettore.
- Aggiunto `@vettore` come scorciatoia per `size(vettore)`.
- Aggiunta `linearRegression(x, y)`, che restituisce `[pendenza, intercetta]` della regressione lineare ordinaria.
- Lo slider può essere trascinato anche dalle etichette e dalle aree libere del suo contenuto, senza richiedere l'accesso alla barra del titolo.
- L'istogramma consente ora di impostare colore e spessore del bordo di ogni bin; il bordo è bianco per impostazione predefinita.
- Il widget Rete consente nodi da `0.1` pixel e livelli di trasparenza indipendenti per nodi e link.
- Il widget Rete permette di regolare l'esponente della dimensione basata sui link entranti (`0.1`–`3`, predefinito `0.5` per una crescita con radice quadrata).
- I menu contestuali di Rete, Grafico X-Y, Grafico a barre e Istogramma consentono di scaricare l'immagine corrente in PNG a `300 DPI`.
- Aggiunto il layout Spring al widget Rete, con rilassamento deterministico a molle/repulsione per tenere vicini i nodi collegati.
- Aggiunto il widget Istogramma: raggruppa valori numerici scalari, vettoriali o matriciali, con colore, tooltip interattivi, numero di bin configurabile (predefinito `20`) e limiti X opzionali.
- Aggiunto il Gestore scenari in Tools: salva, modifica, duplica, applica e rimuove configurazioni di parametri (anche se collegati a widget) e input ambientali non collegati a widget.
- I grafici X-Y e a barre possono nascondere assi, tacche e valori; i limiti X/Y possono inoltre riferirsi dinamicamente a una variabile scalare o a un elemento di vettore, ad esempio `bordi[0]`.
- Aggiunto il widget di output Rete: visualizza una matrice di adiacenza quadrata non negativa come grafo diretto, con spessore dei link proporzionale al peso e controlli di zoom.
- Il widget Rete consente di scegliere quattro layout, dimensionare i nodi in base ai link entranti, personalizzare dimensioni e colori e mostrare o nascondere le etichette dei nodi.
- I layout del widget Rete sono ora Circolare, Kamada–Kawai, Sugiyama e Radiale; lo spessore base dei link può scendere fino a `0.02` pixel per le reti dense.
- I layout Kamada–Kawai e Radiale del widget Rete usano tutta l'area disponibile, ma richiamano i nodi eccezionalmente lontani per evitare dispersioni eccessive.
- Le reti Kamada–Kawai e Radiale riempiono ora il canvas lasciando un margine del 3,5%; il widget Rete è trascinabile anche dall'area di disegno.


### Changed

- Le proprietà di punti e linee dei grafici X-Y sono raccolte in popup compatti accessibili dagli ingranaggi; la visibilità resta controllabile direttamente con le rispettive spunte.
- Inserendo un riferimento a variabile nei limiti di un grafico, i parametri vengono valutati subito al tempo iniziale per aggiornare i confini prima dell'esecuzione.
- Le serie X-Y consentono punti fino a 0.1 pixel e opacità indipendente per linee e punti.


### Fixed

- Un titolo personalizzato di un grafico ora sostituisce il nome automatico della variabile, senza aggiungere il separatore `·`.


### Removed

_Nessuna rimozione per ora._

### Security

_Nessuna modifica di sicurezza per ora._
