# Stacked Deck

A baseball draft game for iPhone browsers, with three modes: Classic, Rip Packs and GM Simulator.

Play: https://themileyfamily.github.io/stacked-deck/

## What's here

| Path | Contents |
| --- | --- |
| `index.html` | The page itself (44 KB): home screen, settings, rules sheets |
| `css/`, `fonts/` | Styles and self-hosted fonts |
| `js/shell.js` | Home screen, page changes, and loading each mode's files when it is opened |
| `js/fx.js`, `js/park.js`, `js/profile.js` | Sound, vibration and animation; the ballpark and player portraits; card binder, records, awards and the share image |
| `js/classic*.js` | Classic: data, engine (scoring) and screens |
| `js/pack*.js` | Rip Packs: data, engine (odds and ratings), pack art and screens |
| `js/cards-data.js` | Which card image goes with each player and decade, the franchise on it, and where the face is |
| `gm.js`, `gm-data.js` | GM Simulator code (0.3 MB) and player data (4 MB), built in the source repo |
| `cards/` | 958 card images (WebP, 848 x 1264), one per pack player-decade |
| `cards/t/` | The same 958 cards at 340 x 507 for lists, packs and portraits (28 KB each on average) |
| `sw.js` | Offline play and instant repeat visits on the hosted site |
| `.nojekyll`, `robots.txt` | Serve files as-is; ask search engines not to index the site |

There is no build step for Classic, Rip Packs or the home screen: edit the files here. The GM's sources, build scripts and tests are in the private repo `themileyfamily/stacked-deck-src`. The game also runs from a folder: open `index.html` in Chrome or Edge.

## Saves

Each player's saves stay in their own browser (localStorage and IndexedDB). The site has no server, login or tracking.

Drafts in progress (`sd.classic`, `sd.packs`), the binder, records and awards (`sd.prof`) and settings (`sd.set`) are in localStorage; GM leagues are in IndexedDB.

## Updating

1. Change the files (for the GM, copy a new `gm.js`, and `gm-data.js` if the data changed, from the source repo build).
2. Raise the version everywhere it appears in `index.html`: `SD_VER` and each `?v=`. Browsers keep versioned files until the number changes, so a release without a new number will not reach returning players.
3. Commit and push to `main`. GitHub Pages republishes in a minute or two.

A new card needs both sizes (`cards/` and `cards/t/`, same file name) and its entries in `js/cards-data.js`.

## Data sources

Lahman Baseball Database (CC BY-SA 3.0), Baseball-Reference WAR, Chadwick Baseball Bureau register (ODC-By), and MLB Stats API draft data (individual non-commercial use). Not affiliated with MLB or any team.
