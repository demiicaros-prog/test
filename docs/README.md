# Hordakapu

Böngészős 3D zombis túlélő lövöldözős játék. Azt adja, amit a mobilos hirdetések ígérnek: kapuk, növekvő csapat, horda, főellenség. Nincs benne vásárlás, reklám vagy regisztráció.

Online: https://demiicaros-prog.github.io/test/ (GitHub Pages, a `docs` mappából).

Helyben: nyisd meg az `index.html` fájlt böngészőben. Internet nem kell hozzá, a Three.js 0.160.0 és a betűtípusok a `lib` mappában vannak.

Telefonon a böngésző "Hozzáadás a főképernyőhöz" menüpontjával saját ikont kap, és az első megnyitás után net nélkül is indul (`sw.js`). Új fájlt a `sw.js` listájába is fel kell venni.

| Fájl | Mi van benne |
|---|---|
| `sim.js` | Játéklogika és minden hangolható érték (fegyverek, zombik, fejlesztések, pályák) |
| `models.js` | A 3D modellek, kódból építve |
| `view.js` | Megjelenítés, helyszínek, effektek, kamera |
| `audio.js` | Hangok és zene, szintetizálva |
| `main.js` | Felület, mentés, irányítás, főciklus |
| `test/kampany.js` | Egyensúlyteszt: `node test/kampany.js 30` |
| `test/palyak.js` | Pályaelrendezés-kereső adott nehézséghez: `node test/palyak.js 5 12` |

A haladás a böngésző helyi tárolójában van, eszközök között nem szinkronizál.

## Tartalom

- A csapat létszáma a szám a katonák lábánál. Minden megkezdett 10 főt egy katona jelöl, legfeljebb tízen vannak.
- Bázis négy épülettel (`BASE`), minden fejlesztés ezekben van (`UPS`, `b` az épület, `g` a menüpont). A régi mentést a `convert` alakítja át.
- Hat hős öt szinttel (`HEROES`), a képességük magától indul (`ability`).
- Öt különleges katona (`UNITS`, `units`), a hős mögött sorban jelennek meg, 10 főnként eggyel több.
- Öt gránátfajta (`NADES`, `burst`), egyszerre egy van kiválasztva.
- Lassítás (`slowOn`): pályánként egy keret, részletekben is elhasználható.
- Befagyott fegyverpár: a kettő közül csak az egyik szerezhető meg (`offer`, `crack`).
- Idézés (`SUMMONS`, `summon`, `ally`): minden legyőzött főellenség egy darabot ejt, 10 darabtól idézhető. A töltés (`SNEED` pont, `PTS` zombinként) pályák között megmarad.
- Katapult a `CATA`. pályától, pajzzsal hárítható (`guard`, `GUARD`, `PARRY`), tökéletes időzítéssel a kő visszarepül.
- Bemutató a pálya előtt (`TUT` a `main.js`-ben): mindig csak az új dolgok, kikapcsolható.
- A sima zombi egyenesen jön, és minden hordában van rés (`GAPW`). Csak a `CHASE` tábla zombijai követik a csapatot, `LUNGE` méteren belül már ők sem fordulnak.
- Hátrahagyott pénz (`save.grave`, `G.pile`, `loot`): halálkor vagy kilépéskor az összes pénz a pályán marad, a bázison lévő is (`risk`), felvéve robbannak és `INV` mp sebezhetetlenséget adnak. A végtelen módban minden főellenség után biztonságba kerül a pénz (`G.safe`).
- Mentőhelikopter (`rescue`): ritka zsákmány (`REMOTE`), `RESCUE` mp múlva kiviszi a csapatot az érmékkel.
- Zsákbamacska (`BAGS`, `unbag`, `save.bags`): csak a végtelen módban, `BAGM` méterenként és főellenség után. Fejlesztés, érme vagy távirányító; a bontatlan zsák halálkor is megmarad.
- Tüskék (`stab`, `G.armor`, `BARB`): a régi páncél helyett. Felnyársalja, aki nekimegy, kopik, majd széttörik.
- Mentési kód (`toCode`, `fromCode`): a Beállításokban; új mentési mezőt a `fromCode`-ban is fel kell venni, ha nem szám vagy igaz/hamis.
- A főellenség legalább `last` másodpercnyi tűzerőt kibír, a csapat erejéhez igazodva.
- Napi kihívás: a helyi dátumból számolt pálya és szabály (`daily`, `MODS`).
- Képek: a menü minden fejlesztése a játék 3D modelljeiből kap képet (`Models.ICON`, `Models.NADES`, `View.icon`), nincs külön képfájl.
