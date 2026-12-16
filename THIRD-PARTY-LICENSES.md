# DSGraph Third-Party Licenses

Luca Mari, versione 20 luglio 2026

Copyright (c) 2026 Luca Mari

Modifications and additional features Copyright (c) 2026 Francesco Bertolotti.

## Scopo

Questo file riassume, in forma sintetica, le principali dipendenze terze parti usate da STGraphX e le rispettive licenze, sulla base del controllo locale di `package.json` e `package-lock.json`.

Non sostituisce i testi di licenza originali dei singoli pacchetti.

## Dipendenze dirette dichiarate

| Pacchetto | Versione | Uso principale | Licenza |
| --- | --- | --- | --- |
| `electron` | `^35.0.0` | shell desktop | `MIT` |
| `electron-builder` | `^24.13.3` | packaging desktop | `MIT` |
| `terser` | `^5.49.0` | minificazione bundle player | `BSD-2-Clause` |
| `xlsx` (SheetJS) | `^0.18.5` | lettura locale di file XLS e XLSX | `Apache-2.0` |

## Quadro sintetico delle dipendenze transitive

Dal controllo locale delle dipendenze transitive attualmente installate emerge una prevalenza di licenze permissive, in particolare:

- `MIT`
- `ISC`
- `BSD-2-Clause`
- `BSD-3-Clause`
- `Apache-2.0`

Sono presenti anche alcuni casi isolati con licenze diverse ma comunque permissive o non copyleft forte, tra cui:

- `Python-2.0`
- `BlueOak-1.0.0`

## Nota pratica

Per la redistribuzione di STGraphX:

- includi sempre il file `LICENSE` del progetto;
- conserva i riferimenti alle licenze dei pacchetti terzi secondo quanto richiesto dai rispettivi ecosistemi e artefatti di distribuzione;
- se in futuro il set di dipendenze cambia in modo significativo, aggiorna questo file.
# NetLogo Web / Tortoise

DSGraph includes the NetLogo Web Tortoise engine and compiler in
`vendor/netlogo-web/`. These files are Copyright (C) 1999–2013 Uri Wilensky
and are licensed under GNU GPL version 2 or (at your option) any later version.
Their source is available from <https://github.com/NetLogo/Tortoise>.

# SheetJS

DSGraph bundles SheetJS `xlsx` in `vendor/xlsx/` to read XLS and XLSX files.
It is Copyright (C) 2013-present SheetJS and distributed under the Apache
License, Version 2.0. Its complete license text is included in
`vendor/xlsx/LICENSE`.

# NetLogo Virus test fixture

`tests/fixtures/netlogo/Virus.nlogox` is the unmodified Virus model from the
[official NetLogo Models Library](https://github.com/NetLogo/models/blob/main/Sample%20Models/Biology/Virus.nlogox),
Copyright 1998 Uri Wilensky, licensed under
[CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/).
Its original notices are preserved in the file. It is included only for
development tests and is excluded from application packages.
