# IPL Weekend Auction

A local, multiplayer IPL mock auction. It runs on your laptop; friends join from their phones.

## Play
1. Double-click `start.bat`. Keep the window open.
2. Open http://localhost:3000 on this laptop and create (or resume) an auction.
3. Menu (or the lobby) → **Copy invite**. It has the public link and each team's PIN.
4. Friends open the link, press **Join this auction**, pick a team, enter the PIN and type their name.

`start-local-only.bat` runs without a public link.

Anyone with the link can also press **New auction** on the home page. They host the one they create (up to 5 an hour each);
only the laptop can list, import or delete auctions.

The laptop is always a host. On another device, tick "I am the host" and enter the Host PIN.

## Running a game
- **Choose who is auctioned:** Lobby → "Choose the players" (quick pick a number, then tick by hand).
- **Host controls:** Pause, Sell, Skip, Undo, More (jump to a set, finish).
- **See all sets:** tap the set name at the top of the player's photo. Skipped players can be brought back from there.
- **See every bid:** tap the price. Tap a team's purse to open its squad.
- **Team PINs** pop up when you start, and are always in the menu.
- **RTM:** the former team uses it or passes, the last bidder names one final amount, the former team matches or lets go.

## Stopping and resuming
Every bid and sale is saved immediately. Close the window whenever you like; after a restart
the auction comes back **paused** at the same player and bid. Press Resume.
The public link changes each restart, so send the new one (team PINs stay the same).

## Where data lives
- `data/auction.db` — all sessions
- `data/backups/<CODE>.json` — a readable copy, updated after each sale
- **Download Excel** in the menu — squads, purses, players, activity log. The same file can be
  restored with **Import Excel** on the home page.

## Players and photos
The default pool is the IPL 2026 squads, a few names from the old notebook, and 32 players registered for
the 2027 auction with their official base prices (`server/seed.js`). Changes to it apply to new auctions only.
Edit players, sets and base prices inside the app, or upload an Excel sheet (use **Template**).
Photos load from iplt20.com, so devices need internet; a player without one shows initials.
Base prices, overseas and capped flags were set by hand, so check the ones you care about.

## Look and feel
All styling is in `public/style.css`; franchise gradients are in `TONES` in `public/js/ui.js`.
The font (Archivo, open licence) ships in `public/fonts`.

## Versions
The code is in git. `v1-before-redesign` is the old look; `data/` (saved auctions and PINs) is never committed.

## Tests
`npm test`
