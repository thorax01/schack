# Schack

Schack mot datorn i webbläsaren, med ett 3D-bräde i trä sett snett ovanifrån.
Byggt för mobilen (Android) i stående läge, men fungerar också på datorn.

Installera på Android: öppna `https://thorax01.github.io/schack/` i Chrome och
välj *Lägg till på startskärmen*. Spelet fungerar sedan utan uppkoppling.

## Spela

- **Nytt parti:** välj om du spelar vit, svart eller slump, och hur svår datorn ska vara
  (Nybörjare, Lätt, Medel, Svår).
- **Rockad:** tryck på kungen. Går rockad syns gula ringar på tornet och på kungens målruta –
  tryck på tornet (eller ringen). Går den inte står det varför högst upp. Menyn har en sida
  med alla schackregler, där rockaden förklaras steg för steg.
- **Flytta:** tryck på en egen pjäs. Prickar visar vart den kan gå, ringar vad den kan
  slå. Tryck sedan på rutan. Vid bondeförvandling väljer du pjäs.
- **Ångra ↶** tar tillbaka ditt senaste drag och datorns svar.
- **Tips 💡** visar ett bra drag (blått).
- **Paus ❚❚:** partiet är sparat. Stäng appen och välj *Fortsätt parti* i menyn senare.
  Partiet sparas också automatiskt efter varje drag och när appen göms.
- Ovanför brädet syns slagna pjäser och vem som leder i material; draglistan längst
  ner använder svenska bokstäver (K, D, T, L, S).
- **Vy** under Inställningar: *3D*, *Brant* eller *Ovanifrån*.
- Dator: Esc pausar, Ctrl+Z ångrar.

Alla regler gäller: rockad, en passant, bondeförvandling, schack matt, patt, och remi
vid trefaldig upprepning, 50-dragsregeln eller för lite material.

## Hur det fungerar

| Fil | Innehåll |
| --- | --- |
| `index.html` | Sidan, menyer, HUD och stil |
| `js/spel.js` | Huvudfilen: 3D-scenen, brädet, kamera, välja/flytta, sparade partier, menyer |
| `js/schack.js` | Reglerna: draggenerering, schack, matt, remi och dragnotation |
| `js/ai.js` | Datorn (körs i en Web Worker så att spelet inte fryser) |
| `js/pjaser.js` | Pjäsernas 3D-former, ritade med kod (svarvade profiler) |
| `js/ljud.js` | Ljud med Web Audio |
| `lib/three/` | Three.js r170 (`three@0.170.0`, MIT) |
| `sw.js`, `manifest.webmanifest` | Gör spelet installerbart och spelbart utan nät |
| `scripts/ikoner.py` | Ritar ikonerna (`python scripts/ikoner.py`, kräver Pillow) |

Draggeneratorn är kontrollerad med "perft" (antal möjliga dragföljder till ett visst
djup) mot kända facit för startställningen och flera knepiga testställningar
(rockad, en passant, bondeförvandling, schack).

Datorn söker med alfa-beta och iterativ fördjupning, med slagsökning på slutet och en
värdering av material och var pjäserna står. Nivåerna skiljer sig i hur djupt den
tänker och hur mycket slump den lägger till:

| Nivå | Djup | Tid |
| --- | --- | --- |
| Nybörjare | 1 drag, mycket slump | – |
| Lätt | 2 drag, lite slump | – |
| Medel | 3 drag | upp till 1,5 s |
| Svår | upp till 6 drag | upp till 2,5 s |

## Köra lokalt

```
python -m http.server 8791
```

Öppna sedan http://localhost:8791.
