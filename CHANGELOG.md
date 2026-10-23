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

### Added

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
