# IPL Mock Auction

A real-time, multiplayer cricket auction game in the style of the IPL mega auction. Friends join from their phones, bid
against a live timer, use Right-to-Match cards and build squads under a purse, while one screen plays the auctioneer.

It began as a game for my friends' weekend auction and is also my end-to-end practice project for shipping software:
real-time systems, security, containers, CI/CD, cloud hosting, DNS/HTTPS and monitoring.

> **Live:** [auction.siftainahmad.com](https://auction.siftainahmad.com) &nbsp;·&nbsp; **Stack:** Node.js 22, Express 5, Socket.IO, SQLite, Preact (htm), Docker, Caddy, AWS Lightsail, GitHub Actions
> &nbsp;·&nbsp; **History:** [CHANGELOG](CHANGELOG.md) and [Releases](https://github.com/SiftainAhmad/ipl-mock-auction/releases)

<!-- Screenshots: docs/screenshots/home.png, docs/screenshots/live.png, docs/screenshots/phone.png -->

## Engineering highlights

- **Real-time under bad networks.** One authoritative server pushes state over WebSockets. Clients check in the moment a phone wakes,
  dead connections are spotted in about 9 s by a short heartbeat, and a refused tap refreshes that screen.
  A test holds the server's share of a bid's delay to under 50 ms.
  ([how the bug was found and fixed](https://github.com/SiftainAhmad/ipl-mock-auction/pull/18))
- **Rules as pure functions.** All auction rules live in plain functions that run on a copy of the state, and only a fully
  successful change is saved. 90 automated tests cover rules, sockets, privacy, restart recovery and security; one plays all
  294 players through and checks that each comes up exactly once, in set order.
- **Privacy by construction.** Each connection gets its own view of the state. Teams never receive another team's PIN,
  Playing 12 draft or accelerated-round picks, and neither does the host, not even inside the Excel export.
- **Evidence-driven fixes.** A bug report ("Marquee 2 was skipped") was traced in the production database to players
  moved mid-auction, and fixed at the cause ([PR #19](https://github.com/SiftainAhmad/ipl-mock-auction/pull/19)).
- **Shipping discipline.** Each change has an issue, a pull request with Problem / What changed / How it was tested, green CI
  (lint, format, tests, secret scan), a version tag and a changelog entry. Deploys take a verified database backup and keep a
  rollback image.

## Features

- **Live bidding** from any phone: tap to raise, a server-side countdown that sells to the highest bidder when it runs out.
- **Real auction rules:** sets (marquee, batters, bowlers…), purse and squad limits, overseas caps, retentions,
  Right-to-Match with a final raise. Sets run in a fixed order (Marquee 1, Marquee 2, then batters, bowlers, all-rounders and keepers by tier).
- **Accelerated rounds:** after the sets, every team privately ticks the unsold players it wants back. Rounds repeat as often as needed,
  with prices falling automatically (full base, 75%, then 50%).
- **Playing 12 and AI ranking:** each team drafts a private Playing 12 from its first purchase and locks it, with a captain, after the auction.
  All 12s are revealed together once every team has locked; ChatGPT, Claude and Gemini score every side by
  phase, naming the players behind each score, and the host publishes the average. Weights, penalties and ties are worked out in code, not by a model.
- **Trades:** mid-auction deals of players, cash or both. Two teams agree, the host approves, and squads and purses update between players.
- **Roles:** the host plays on the same screen as everyone, with a slim strip (pause, next, Re-auction) and a Host panel.
  There are also team owners and co-owners with PINs, and a read-only TV view.
- **Live bid bar** on every tab, so teams can check squads or upcoming players without missing a bid.
- **Crash-safe:** every action is saved in one SQLite transaction. After a restart the auction resumes, paused, at the same bid.
- **Excel in and out:** export squads, purses and the full log; the same file restores an auction. Player lists can be imported too.
- **Phone first** design that also works on laptops and TVs.

## Architecture

```mermaid
flowchart LR
  subgraph Clients
    P1[Phone: team owner]
    P2[Phone: host]
    TV[TV view]
  end
  P1 & P2 & TV -- "HTTPS + WebSocket" --> C[Caddy<br/>reverse proxy, TLS]
  C -- "HTTP :3000" --> N[Node.js app<br/>Express + Socket.IO]
  N --> G[Auction engine<br/>pure functions]
  N --> D[(SQLite<br/>WAL mode)]
  N --> B[JSON backups]
```

- **One authoritative server.** Clients send *intents* (`bid`, `hammer`, `rtm.match`…); the server validates them with the
  rules engine and broadcasts the new state to everyone in the room. Clients never decide outcomes, so nobody can cheat by editing the page.
- **All-or-nothing actions.** Each action runs on a copy of the auction (`structuredClone`); only a fully successful change is
  saved and broadcast. A rule error never leaves half an update behind.
- **Per-viewer state.** Each socket receives its own view: PINs only go to the host, and each team sees why it cannot bid.
- **Server time is the clock.** The bid timer runs on the server; clients correct for their own clock offset.

| Folder | What lives there |
|---|---|
| `server/engine.js` | Auction rules as plain functions (easy to unit test) |
| `server/index.js` | HTTP API, WebSocket handlers, permissions, rate limits |
| `server/xi.js`, `server/judge.js` | Playing 12 rules, and the AI ranking of finished squads |
| `server/trades.js` | Trades between teams: offers, approval, purse changes |
| `server/store.js` | SQLite persistence and backups |
| `server/config.js`, `server/auth.js` | Environment config, admin tokens, constant-time checks, rate limiter |
| `server/excel.js` | Excel export and import |
| `server/analytics.js` | Anonymous usage analytics: what is recorded, IP shortening, CSV export |
| `public/` | The web app (Preact + htm, no build step) |
| `test/` | Node's built-in test runner: rules, API, sockets, restart recovery, security |

## Design decisions and trade-offs

| Decision | Why | Trade-off |
|---|---|---|
| SQLite (built into Node) instead of Postgres | One file, no extra server, transactions and WAL for crash safety; ideal for one instance | Cannot scale out to several app servers |
| WebSockets (Socket.IO) instead of polling | Bids must reach everyone in well under a second; automatic reconnects on flaky mobile networks | Stateful connections need sticky sessions if ever scaled out |
| Whole-state broadcast per change | Simple and always consistent; a reconnecting phone just gets the latest state | More bandwidth than sending diffs (small at this scale) |
| No frontend build step | Fewer tools, instant start, easy to read | No TypeScript or tree-shaking |
| Signed admin tokens (HMAC) instead of a user table | Nothing to store; rotating `ADMIN_KEY` revokes all admin sessions | Single admin role only |

## Security

No secrets live in the code. Admin access uses a signed, expiring token; PINs are checked in constant time and rate-limited per IP;
the visitor IP is only trusted from a known proxy; Helmet sets a strict Content Security Policy. See [SECURITY.md](SECURITY.md).

## Run it locally

Requires **Node.js 22.13+**.

```bash
npm install
npm start          # http://localhost:3000, the laptop is the admin
npm run share      # also opens a public Cloudflare link (needs cloudflared)
```

On Windows you can double-click `start.bat` (with a public link) or `start-local-only.bat`. If Cloudflare is down,
`start-ngrok.bat` (free account, set the token once with `ngrok config add-authtoken`) and `start-backup.bat` (localhost.run, slower) also give a public link.

### Run it like production, with Docker

Put `DOMAIN=auction.localhost` and an `ADMIN_KEY` (32+ random characters) in `.env`, then:

```bash
docker compose up -d --build --wait    # app + Caddy, at https://auction.localhost
docker compose logs -f app
docker compose down                    # stops it; saved auctions stay in a volume
```

On `localhost` names Caddy signs the certificate itself, so the browser shows a warning. With a real domain it gets a trusted one.

### Extra sites on the same server

Caddy also loads every `*.caddy` file from the folder in `SITES_DIR` (default `deploy/sites`, which is empty). My portfolio
is served this way, as static files, so its visitors never reach the Node process that runs the auctions.

### Playing a game

1. Open http://localhost:3000 and create (or resume) an auction.
2. Menu (or the lobby) → **Copy invite**: the link plus each team's PIN.
3. Friends open the link, press **Join this auction**, pick a team, enter the PIN and their name.

Anyone with the link can also create their own auction and host it (rate-limited). On another device, the host ticks
"I am hosting this auction" and enters the Host PIN. Every bid is saved immediately; after a restart the auction comes back
paused at the same player and bid.

### Ranking the squads

1. From its first purchase, each team drafts 12 players (a keeper, at most 4 overseas) and a captain in its private **My 12** tab.
   After the auction it locks them. When every team has locked, all 12s are shown to everyone.
   Teams that did not lock get a valid side picked for them and lose 3 points.
2. The host presses **Start the AI ranking**, gives the copied prompt to ChatGPT, Claude and Gemini (free accounts are enough), and pastes each answer back.
   One answer is enough to publish; the result says which AIs were used.
3. **Publish** shows every team the full ranking at once: the average, each AI's scores and reasons, and the players behind them.
   The rules are public at `#/ranking`.

### Configuration

All settings are environment variables; see [`.env.example`](.env.example). None are needed on a laptop.

| Variable | Purpose |
|---|---|
| `NODE_ENV` | `production` turns on HSTS, disables laptop-admin, and requires the two below |
| `ADMIN_KEY` | Secret used to sign admin sign-ins (32+ random characters) |
| `PUBLIC_URL` | The `https://` address used in invites |
| `TRUST_PROXY` | Number of reverse proxies in front (Caddy = `1`) |
| `IDLE_DAYS` | Remove auctions untouched for this many days (`0` = never) |
| `MAX_SESSIONS`, `PORT`, `DATA_DIR` | Limits and paths |

## Updating the player list and stats

The default players live in `server/players.js`. To rearrange sets or fix roles without editing it by hand:

```bash
node scripts/make-set-editor.mjs                   # builds tools/set-editor.html from the current list
# open tools/set-editor.html, move players, press Export
node scripts/apply-sets.mjs ~/Downloads/auction-sets.json   # checks set limits, then rewrites players.js
```

Career stats come from [Cricsheet](https://cricsheet.org/downloads/) (ODC-BY). Download `all_male_json.zip` and
`register/people.csv`, then run `python scripts/make-stats.py all_male_json.zip people.csv`. It writes
`public/data/player-stats.json` and lists any name it could not match; pin those in `scripts/stats-names.json`.

## Quality

```bash
npm run check      # ESLint + Prettier + all tests
```

`npm run load` runs 10 auctions with 20 phones each against a temporary server and reports how long a bid takes to reach everyone.

90 tests cover the auction rules, Right To Match, who is live and the host's drop alerts, which stats each role shows, set order, re-auction, accelerated rounds, Playing 12 privacy and ranking, trades, Excel round-trips, the HTTP API, live sockets and reconnects, bid latency, restart recovery, admin tokens, proxy-aware rate limits and idle cleanup.

## Roadmap

- [x] Production-ready config, admin sign-in, security headers, health check, graceful shutdown
- [x] Docker image and Caddy (automatic HTTPS)
- [x] Deploy to AWS Lightsail with a custom subdomain
- [x] CI with GitHub Actions: lint, format, tests and secret scanning on every pull request
- [ ] Continuous deployment on merge
- [ ] Monitoring: uptime alerts, server metrics, structured logs
- [x] Privacy-first usage analytics: anonymous, first-party collection with a CSV export
- [ ] Analytics dashboard on the admin page

## Disclaimer

This is an unofficial, non-commercial fan project made for playing with friends. It is not affiliated with, endorsed by or
connected to the Indian Premier League, the BCCI or any franchise. Team names, logos and player images belong to their
respective owners. If you hold rights to any of this material and would like it removed, please
[contact me on GitHub](https://github.com/SiftainAhmad) and I will take it down promptly.

## License

© 2026 Siftain Ahmad. All rights reserved. The code is public to read; see [LICENSE](LICENSE).
