# IPL Weekend Auction

A local, multiplayer IPL mock auction. It runs on your laptop; friends join from their phones.

## Play
1. Double-click `start.bat`. Keep the window open.
2. Open http://localhost:3000 on this laptop and create (or resume) an auction.
3. Menu (or the lobby) → **Copy invite**. It has the public link and each team's PIN.
4. Friends open the link, press **Join this auction**, pick a team, enter the PIN and type their name.

`start-local-only.bat` runs without a public link.
`start-ngrok.bat` gives a fast public link through ngrok (free account; set the token once with `ngrok config add-authtoken`). Friends see an ngrok notice the first time: tap **Visit Site**.
`start-backup.bat` gives a public link through localhost.run (no account) when Cloudflare will not: it is slower (2–3 s per action), so raise the bid timer.

Anyone with the link can also press **New auction** on the home page. They host the one they create (up to 5 an hour each);
only the laptop can list, import or delete auctions.

The laptop is always a host. On another device, tick "I am the host" and enter the Host PIN.

## Running a game
- **Choose who is auctioned:** Lobby → "Choose the players" (quick pick a number, then tick by hand).
- **Host controls:** Pause, Sell, Skip, Undo, More (jump to a set, finish).
- **See all sets:** tap the set name at the top of the player's photo. Skipped players can be brought back from there.
- **Move a player to another set:** tap **Move** beside the player in the sets list, or the set name in the Players tab.
  It works before and during the auction, for anyone who is not on the block or already sold.
- **See every bid:** tap the price. Tap a team's purse to open its squad.
- **Team PINs** pop up when you start, and are always in the menu.
- **RTM:** the former team uses it or passes, the last bidder names one final amount, the former team matches or lets go.

## After the auction: playing XI and AI ranking
- When the host finishes, every team gets **Pick your playing XI** on the Results tab: 11 players, at least one keeper,
  at most 4 overseas, a batting order and a captain. Lock it when done (unlock to change, until the ranking starts).
  The host can pick for an absent friend with the team tabs above the picker.
- The host presses **Rank with ChatGPT (free)**. XIs become final; teams that did not lock get a valid XI picked for them and lose 3 points.
  1. **Copy prompt and open ChatGPT**: paste it into a new chat and send it (turn on web search if you have it).
  2. Copy the JSON code block from ChatGPT's answer and paste it into the app, then **Use this ranking**.
     If a team is missing, the app names it: ask ChatGPT to include every team and paste again.
  **Cancel and reopen XIs** goes back to picking. The automatic OpenAI API button needs a key with credits (below).
- The host reveals the ranking from last place to first (also on the TV view). Everyone can open each team's reasons.
- The public rules page is at `#/ranking` (linked from the home page and the XI picker).

The automatic option needs an OpenAI key with credits in `auction-app/.env` (never committed):

```
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-6.2-sol   # optional, this is the default
```

To rehearse without spending credits, start with `JUDGE_MOCK=1` set: scores then come from prices, not from the AI.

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
The default pool is 282 IPL 2027 players in 21 sets of at most 15 (`server/players.js`): everyone kept by a
franchise, plus known names from the official auction list with their official base prices. Changes to that file
apply to new auctions only.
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
