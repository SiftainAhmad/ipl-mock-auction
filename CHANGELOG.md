# Changelog

Every release of the auction app: what changed for players, and which issue and pull request it came from.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/): a new feature raises the middle number, a bug fix the last one.

Each version has a git tag (`v1.8.0`) and a [GitHub Release](https://github.com/SiftainAhmad/ipl-mock-auction/releases).

## [1.27.0] - 2026-12-28

### Added
- **See who's here during the auction.** The top of the screen shows how many teams are live (*3/4 live*), and every team in the strip has a dot: **green** when the auction is on their screen, **amber** when the app is in the background or the phone's screen is off, **hollow** when they are not connected. Tap the count for *Who's here*: each team, the people on it and whether the host is there. Everyone in the room sees it, in the lobby, the auction and the accelerated rounds. ([#81](https://github.com/SiftainAhmad/ipl-mock-auction/issues/81), [PR #82](https://github.com/SiftainAhmad/ipl-mock-auction/pull/82))
- **Drop alerts for the host, off by default.** Turned on from the Host panel, *Who's here* or Rules, the host is told "MI went offline" when a team has had no device connected for 10 seconds, and "MI is back" when it returns. A refresh or a short network blip says nothing, and a team that is only *away* never triggers an alert. Other teams never see these.

## [1.26.0] - 2026-12-28

### Added
- **See your Right To Match chances coming.** When a player last with your franchise is on the block, your team sees a green **RTM** tag next to their role, and in the live bid bar on the other tabs. Upcoming players you could take back are tagged in the *Players* list and the accelerated-round list too. The tag turns grey with the reason when RTM would not be offered right now: *you lead*, *no cards left*, *over budget*, *squad full* or *overseas full*. Only your team sees your tags. The tag uses the same check as the hammer, so green always means the *Use RTM?* offer will come if another team wins. ([#79](https://github.com/SiftainAhmad/ipl-mock-auction/issues/79), [PR #80](https://github.com/SiftainAhmad/ipl-mock-auction/pull/80))

## [1.25.1] - 2026-12-26

### Fixed
- **The stats line no longer wraps on phones.** Longer numbers (Axar Patel's `2,089 runs · 139 wkts`) and larger phone text pushed the last item onto a second line. Phones now get short labels (`2,089 R · SR 133.7 · 139 W · Eco 7.43`, `282 M · 9,336 R · Avg 40.4 · SR 134.8`), and the line scales with the screen, so it stays on one line down to 125% text on a 360px phone. Laptops keep the full words. ([#76](https://github.com/SiftainAhmad/ipl-mock-auction/issues/76), [PR #77](https://github.com/SiftainAhmad/ipl-mock-auction/pull/77))

### Changed
- **Colour-coded source badge:** **IPL** is blue, **T20I** green, **T20** orange, so you can see at a glance where the numbers come from.
- **IPL 2026 in the profile is quieter:** the same one-line strip as the auction, with a gold *IPL 2026* badge, in place of the big dark card.
- **The live bid sits at the top of a player's profile,** as on Squads, Players and Trades, and stays there while you scroll.

## [1.25.0] - 2026-12-26

### Added
- **Bid from a player's profile.** While a player is on the block, every player profile (opened from the auction, *Squads*, *Players* or the set list) has the live bid pinned at its foot: the player, the leading team and price, the seconds left and **Bid** (or *You lead*, *Paused*, *RTM*). The profile stays open when a player sells and the bar moves on to the next one; tapping the player in the bar takes you to the auction. ([#74](https://github.com/SiftainAhmad/ipl-mock-auction/issues/74), [PR #75](https://github.com/SiftainAhmad/ipl-mock-auction/pull/75))
- **IPL 2026 season card.** A player's profile now leads with their latest IPL season: four big numbers chosen by role (runs, average, strike rate and highest for batters and keepers; wickets, economy, average and best for bowlers; runs, strike rate, wickets and economy for all-rounders) with matches played. A player with a record who did not play says *Did not play IPL 2026*. The career table follows under a *Career* heading.

### Changed
- **Stats while bidding stand out.** The career line under the player on the block sits on a band of the stage's colour, with a › showing it opens the full profile.
- **All-rounders fit on one line.** Their line leaves out matches and shows runs, strike rate, wickets and economy, four items like every other role. Matches are still in the profile.

## [1.24.0] - 2026-12-26

### Added
- **Past auctions.** The home page's *Your auctions* now lists only the rooms in play: ones you host or play in that are not finished, have at least one team joined (or that you host and used in the last week), and that you have not hidden. Each is one slim row with your role (**Host**, or your team), the stage, how many teams have joined, **Open** and **Hide**. Finished, hidden and empty rooms move to a new *Past auctions* page, linked from home with a count, where a hidden room can be put back with **Show on home**. Hiding only affects your own device. ([#72](https://github.com/SiftainAhmad/ipl-mock-auction/issues/72), [PR #73](https://github.com/SiftainAhmad/ipl-mock-auction/pull/73))
- Rooms you created as host, without joining a team, now appear under *Your auctions* too.

### Changed
- **Admin list:** finished auctions sit under a folded *Past auctions (N)* section, below the live and setting-up ones.
- **Walkthrough video:** Royal Challengers Bengaluru now top the sample AI ranking at the end, seen on Aman's RCB phone. The rest of the video is unchanged.
- A room's public summary now includes how many teams have joined (a count, no names). A device signed in to that room also gets its own role.

## [1.23.0] - 2026-12-26

### Changed
- **The walkthrough is the first thing you see on the home page.** On laptops and tablets the 10 team logos sit on the left as near-square tiles, 5 per row in 2 rows, with the video beside them at the same height. On phones held upright a compact strip of square logo tiles sits over the full-width upright video. ([#70](https://github.com/SiftainAhmad/ipl-mock-auction/issues/70), [PR #71](https://github.com/SiftainAhmad/ipl-mock-auction/pull/71))
- **A tighter intro on phones:** the "Auction Room" title fits on one line, and the friend-groups note is one short line, so Join and New auction are closer to the top.

## [1.22.0] - 2026-12-26

### Added
- **Ready-made player lists.** When you create an auction, and again under *Players*, *Choose players*, pick **Top players** (the default: the marquees, the first four sets of every role, plus Batters 5 and Bowlers 5–6, 159 players, about 1.5 hours), **All players** (294, about 2.5 hours) or **Choose myself**. With Top players everyone else is a **reserve**: teams can still bring them back in the accelerated rounds, where they come after every unsold and skipped player. ([#68](https://github.com/SiftainAhmad/ipl-mock-auction/issues/68), [PR #69](https://github.com/SiftainAhmad/ipl-mock-auction/pull/69))
- **Player stats.** While a player is up for bidding, one line under their name shows their career: IPL numbers once they have played 5 IPL games, otherwise T20 internationals, otherwise all T20s. Tap it, or any player in *Squads*, *Players* or the set list, for IPL, T20I and all-T20 numbers side by side plus their IPL 2026 season. Numbers come from [Cricsheet](https://cricsheet.org) open data to the end of IPL 2026; the AI ranking does not use them.
- **Search any player** from the set list on the bidding screen, with where they are: to come in which set, sold to whom, or a reserve.
- **Set editor** for the maintainers: `tools/set-editor.html` moves players between sets and fixes roles; `scripts/apply-sets.mjs` checks and applies its export.

### Changed
- **The player pool follows the IPL 2027 squads** after the December 2026 auction: every retained, traded and bought player with their 2027 team (which decides RTM), plus well-known players who went unsold, with no team. Players who retired, withdrew or did not register are left out. The pool is now 294 players in 40 sets.
- **Smaller sets:** at most 10 players in Marquee 1 and 2, 5 in each Wicketkeepers set and 8 in every other set.
- Existing auctions keep their own players.

## [1.21.1] - 2026-12-26

### Fixed
- **Player list:** eight players who left before the 16 Dec 2026 auction are removed, so the default pool is now 274.
  - Retired from the IPL: Marco Jansen, Mitchell Marsh and Liam Livingstone.
  - Withdrawn from the auction list: Jake Fraser-McGurk, Kusal Mendis, Michael Bracewell, David Wiese and Daryl Mitchell.
  - Avesh Khan and Tushar Deshpande stay in the pool: CSK bought them at that auction.
  - ([#66](https://github.com/SiftainAhmad/ipl-mock-auction/issues/66), [PR #67](https://github.com/SiftainAhmad/ipl-mock-auction/pull/67))

## [1.21.0] - 2026-12-26

### Added
- **A private host link.** *Copy my host link* (in the host's invite section) gives a link that opens your auction as host on any phone or laptop, even if you've forgotten the host PIN. The secret never reaches the server and is removed from the address bar once used. Keep it to yourself: anyone with it becomes host. ([#64](https://github.com/SiftainAhmad/ipl-mock-auction/issues/64), [PR #65](https://github.com/SiftainAhmad/ipl-mock-auction/pull/65))
- **Forgot your team PIN?** The join screen now says the host can see every team's PIN under *Team PINs*.

### Fixed
- A saved host PIN that no longer works is forgotten, so *I am hosting this auction* appears again.

## [1.20.1] - 2026-12-26

### Changed
- **Auction Room has its own logo.** A gavel mark replaces the TATA IPL logo in the header. The home page and TV view show the "Auction Room" wordmark, and the favicon and phone home-screen icons use the gavel. No IPL logo is loaded from a third-party site any more. ([#62](https://github.com/SiftainAhmad/ipl-mock-auction/issues/62), [PR #63](https://github.com/SiftainAhmad/ipl-mock-auction/pull/63))

### Fixed
- A test of the v1.20.0 "no early sale" rule failed now and then, depending on which player the random draw put up first.

## [1.20.0] - 2026-12-26

### Security
- **The home page no longer shows other people's rooms.** It lists only the rooms this browser has joined, below the main buttons, so nothing jumps as it loads. The `/api/current` endpoint is gone. ([#60](https://github.com/SiftainAhmad/ipl-mock-auction/issues/60), [PR #61](https://github.com/SiftainAhmad/ipl-mock-auction/pull/61))
- **The Excel export keeps the sign-in token out of the URL.** It's sent in a header, and links with `?token=` are refused.

### Changed
- **Sell now is gone.** Once a bid is in, only the clock sells the player, and the server enforces it. The host can still mark an unbid player unsold, end an RTM step, pause and re-auction.

## [1.19.2] - 2026-12-26

### Changed
- **Walkthrough:** it plays once by itself on the home page and How to play, then rests on its end card with a ▶ mark. Tap it to play again. ([#58](https://github.com/SiftainAhmad/ipl-mock-auction/issues/58), [PR #59](https://github.com/SiftainAhmad/ipl-mock-auction/pull/59))

## [1.19.1] - 2026-12-26

### Fixed
- **Walkthrough:** tap the video to pause it and tap again to play, with a ▶ mark while paused. A paused video stays paused when scrolled back into view. ([#56](https://github.com/SiftainAhmad/ipl-mock-auction/issues/56), [PR #57](https://github.com/SiftainAhmad/ipl-mock-auction/pull/57))
- **Team PINs:** the list no longer pops up over the first player and the Bid button when bidding starts. It opens by itself only when the retention window opens.
- **New auction:** it can't be created with no teams. The button stays disabled until 2 franchises are picked, and shows how many are picked.
- **Playing 12:** a squad with no wicketkeeper shows "No keeper in squad" as a warning, not a green "Keeper ✗".
- **How to play:** the game length is now realistic: about 2–3 hours for all 282 players, or about an hour with sets unticked.

## [1.19.0] - 2026-12-25

### Added
- **A new 46-second walkthrough with sound, in two shapes.** ([#54](https://github.com/SiftainAhmad/ipl-mock-auction/issues/54), [PR #55](https://github.com/SiftainAhmad/ipl-mock-auction/pull/55))
  - It's recorded from real phones in a demo auction, scene by scene:
    - the host's Rules
    - a Jasprit Bumrah war won back by MI with Right to Match at ₹24.75 Cr
    - Virat Kohli to RCB for ₹23 Cr
    - MI trade Hardik Pandya for Ruturaj Gaikwad and Shivam Dube
    - MI pick their Playing 12 and captain
    - the AI ranking crowns the winner.
  - 1920×1080 for wide screens and 1080×1350 for phones held upright. Each visitor downloads only the one that fits.
  - Sound: the app's own effects plus a light synthesised beat. It starts muted and has a *Sound on* button.
- **Host settings on How to play:** every rule with its default, and a step-by-step Right to Match example.
- **Hints on the Rules screen:** one line per group, with a link to that guide section.

### Changed
- **Faster default timers for new auctions:** 12 s for the first bid (was 20), 10 s after each bid (was 15), 10 s for RTM (was 20) and a 4 s break between players (was 6). Auctions that already exist keep their settings.
- **Loading:** the video now loads as soon as the home page or How to play has finished loading, instead of when it's scrolled to. It never loads inside an auction room.

## [1.18.0] - 2026-12-25

### Added
- **A 21-second walkthrough on the home page.**
  - Recorded from a real auction on three phones: a live bidding war, the SOLD screen, and the AI ranking ending on the 🏆 Winner with confetti.
  - It downloads only when scrolled into view and pauses off-screen.
  - With *reduce motion* turned on it shows play controls instead of autoplaying.
  - ([#52](https://github.com/SiftainAhmad/ipl-mock-auction/issues/52), [PR #53](https://github.com/SiftainAhmad/ipl-mock-auction/pull/53))
- **Structured data:** schema.org `VideoObject` on the How to play page, so search engines can list the video.

### Changed
- **How to play:** the page uses the same video (1.46 MB MP4) in place of the 35-second still-image WebP.

## [1.17.1] - 2026-12-25

### Fixed
- **The app failed to start ("disk I/O error") once saved auctions outgrew SQLite's in-memory sort buffer.**
  - The container's filesystem is read-only, so SQLite's temporary sort file could not be written.
  - Sorts now stay in memory.
  - ([#50](https://github.com/SiftainAhmad/ipl-mock-auction/issues/50), [PR #51](https://github.com/SiftainAhmad/ipl-mock-auction/pull/51))

## [1.17.0] - 2026-12-25

### Added
- **A 35-second walkthrough on the How to play page.**
  - Captioned and looping, recorded from a real auction.
  - It runs from creating a room to the AI ranking that crowns the winner.
  - ([#48](https://github.com/SiftainAhmad/ipl-mock-auction/issues/48), [PR #49](https://github.com/SiftainAhmad/ipl-mock-auction/pull/49))

## [1.16.1] - 2026-12-25

### Fixed
- **The player's name and photo vanished on the auction stage in a short browser window** (under about 600 px tall). ([#45](https://github.com/SiftainAhmad/ipl-mock-auction/issues/45), [PR #46](https://github.com/SiftainAhmad/ipl-mock-auction/pull/46))

## [1.16.0] - 2026-12-25

### Added
- **The home page explains the whole game.**
  - It runs from bidding live to the AI ranking that crowns the winner.
  - It says up front that it's made for friend groups, with no matchmaking with strangers.
  - ([#43](https://github.com/SiftainAhmad/ipl-mock-auction/issues/43), [PR #44](https://github.com/SiftainAhmad/ipl-mock-auction/pull/44))
- **Share on WhatsApp** for the invite, which now also links to the How to play guide.
- **Add to home screen:** a web app manifest and icons, so phones can install Auction Room like an app.
- **Winner banner on the results page:** 🏆 Winner, with "Made with Auction Room · auction.siftainahmad.com", so shared screenshots carry the link.

## [1.15.0] - 2026-12-25

### Added
- **How to play guide** at `/how-to-play/`.
  - Every step from creating a room to the AI ranking that crowns the winner, plus an FAQ.
  - Readable without JavaScript, with schema.org HowTo and FAQ data for search engines and AI assistants.
  - Linked from the home page and the room menu.
  - ([#41](https://github.com/SiftainAhmad/ipl-mock-auction/issues/41), [PR #42](https://github.com/SiftainAhmad/ipl-mock-auction/pull/42))

### Changed
- The bid-speed test checks the median (under 50 ms) and the slowest 5% (under 250 ms), so a busy machine no longer fails it at random.

## [1.14.0] - 2026-12-25

### Added
- **Search engines and AI assistants can find and describe the site.**
  - The home page has a real title, description and canonical URL, plus a plain-text summary readable without JavaScript.
  - Structured data (schema.org) describes it as a web game.
  - `robots.txt`, `sitemap.xml` and an `llms.txt` summary for AI assistants.
  - ([#39](https://github.com/SiftainAhmad/ipl-mock-auction/issues/39), [PR #40](https://github.com/SiftainAhmad/ipl-mock-auction/pull/40))
- **Link previews:** a 1200×630 image, title and description when the link is shared on WhatsApp, Instagram, X or LinkedIn.

### Changed
- Only the API, the live socket and the health check are marked `noindex` now. Auction rooms stay unlisted, because they live behind a `#room` link.

## [1.13.1] - 2026-12-25

### Fixed
- **Captain choice no longer crowds player names on phones.**
  - One *Captain* picker above the batting order replaces the C button in every row.
  - The captain gets a gold C badge on their photo.
  - ([#37](https://github.com/SiftainAhmad/ipl-mock-auction/issues/37), [PR #38](https://github.com/SiftainAhmad/ipl-mock-auction/pull/38))

## [1.13.0] - 2026-12-23

### Added
- **Team votes to finish the auction or start the accelerated rounds early.**
  - **Proposing:** the host proposes from the Host panel or the menu, on any tab.
  - **Voting:** every team that has joined gets Agree / Disagree, and one "no" cancels it. After 2 minutes without an answer the host may go ahead.
  - **When it happens:** once no bid is in progress.
  - **Early accelerated rounds:** players from the sets still to come join the pick list.
  - ([#33](https://github.com/SiftainAhmad/ipl-mock-auction/issues/33), [PR #36](https://github.com/SiftainAhmad/ipl-mock-auction/pull/36))

### Removed
- The host's direct *Finish* button; finishing is now a team vote.

## [1.12.0] - 2026-12-23

### Changed
- **Players tab during the auction.**
  - The count shows only this auction's players.
  - The list opens on the current set: the player on the block first, then who is still to come (in list order, so the draw stays a surprise), then the players already done, greyed.
  - ([#32](https://github.com/SiftainAhmad/ipl-mock-auction/issues/32), [PR #35](https://github.com/SiftainAhmad/ipl-mock-auction/pull/35))

## [1.11.0] - 2026-12-23

### Changed
- **My 12 has twelve fixed batting slots**, shown from the start.
  - Tap a player's number to choose a new position from a 1–12 grid, or tap a bench player to place them.
  - Whoever is in the way moves down to the next empty slot.
  - A new pick no longer lands at position 1 by default.
  - ([#31](https://github.com/SiftainAhmad/ipl-mock-auction/issues/31), [PR #34](https://github.com/SiftainAhmad/ipl-mock-auction/pull/34))

## [1.10.0] - 2026-12-22

### Removed
- **Cancel this sale** in the Squads list. Mistakes are fixed only with Re-auction (the current or the previous player); older sales stand, so an auction always moves forward.
  ([#29](https://github.com/SiftainAhmad/ipl-mock-auction/issues/29), [PR #30](https://github.com/SiftainAhmad/ipl-mock-auction/pull/30))

## [1.9.0] - 2026-12-22

### Added
- **Anonymous usage analytics, collected first-party.**
  - Visits record the page, referring site, campaign tags, time zone, language, screen and browser.
  - Auctions created and joins are recorded, along with every action and how long each phone stays connected.
  - Each browser gets a random device id, with no names or accounts behind it.
  - Only a shortened IP address is stored, never the full one, and nothing is sent to third parties.
  - Do Not Track and Global Privacy Control are respected, and records are deleted after about 13 months.
  - The admin can download everything as CSV, and a new Privacy page explains what is recorded.
  - ([#27](https://github.com/SiftainAhmad/ipl-mock-auction/issues/27), [PR #28](https://github.com/SiftainAhmad/ipl-mock-auction/pull/28))

## [1.8.0] - 2026-12-22

### Added
- **Private Playing 12 from the first purchase.** A *My 12* tab during the auction lets each team draft its side as it buys.
  Only that team can see it, host included. All 12s are revealed together once every team has locked.
  ([#16](https://github.com/SiftainAhmad/ipl-mock-auction/issues/16), [PR #25](https://github.com/SiftainAhmad/ipl-mock-auction/pull/25))

### Security
- The Excel export no longer carries another team's Playing 12 draft or accelerated-round picks, in anyone's copy.

## [1.7.0] - 2026-12-22

### Added
- **Accelerated rounds picked by every team.**
  - After the main sets, each team ticks the unsold and skipped players it wants, and the round brings back everyone picked.
  - The list and the order follow the sets, Marquee 1 first.
  - Rounds are unlimited.
  - Prices fall automatically: full base, then 75%, then 50%, rounded, never under ₹20 L.

  ([#15](https://github.com/SiftainAhmad/ipl-mock-auction/issues/15), [PR #24](https://github.com/SiftainAhmad/ipl-mock-auction/pull/24))

### Removed
- The host's free-form discount, the per-player return limit and the single-player *Bring back* button.

## [1.6.0] - 2026-12-22

### Added
- **Live bid bar on every tab.**
  - Squads, Players, Trades and Rules show the player on the block, the price, the time left and a *Bid* button.
  - ([#14](https://github.com/SiftainAhmad/ipl-mock-auction/issues/14), [PR #23](https://github.com/SiftainAhmad/ipl-mock-auction/pull/23))

## [1.5.0] - 2026-12-22

### Changed
- **The host sees the same screen as every team.**
  - A slim strip below it has *Pause*, *Next*, *Re-auction* and *Host*.
  - Everything else is in the *Host* panel, and the Rules tab is hidden while the auction runs.
  - ([#12](https://github.com/SiftainAhmad/ipl-mock-auction/issues/12), [PR #22](https://github.com/SiftainAhmad/ipl-mock-auction/pull/22))

## [1.4.0] - 2026-12-22

### Added
- **Re-auction** replaces *Undo*.
  - It restarts the current player from base, or brings back the previous one with the money and RTM card returned. Both pause first.
  - ([#13](https://github.com/SiftainAhmad/ipl-mock-auction/issues/13), [PR #21](https://github.com/SiftainAhmad/ipl-mock-auction/pull/21))

## [1.3.0] - 2026-12-22

### Changed
- **Sets run in a fixed order:** Marquee 1, Marquee 2, then Batters, Bowlers, All-rounders, Wicketkeepers for each tier.
  - The host can no longer jump between sets or reorder them.
  - ([#11](https://github.com/SiftainAhmad/ipl-mock-auction/issues/11), [PR #20](https://github.com/SiftainAhmad/ipl-mock-auction/pull/20))

## [1.2.1] - 2026-12-22

### Fixed
- **Whole sets were skipped**: players had been moved out of Marquee 2 and Batters 1 mid-auction by a host dropdown.
  - Players and sets are now locked once the auction starts.
  - ([#10](https://github.com/SiftainAhmad/ipl-mock-auction/issues/10), [PR #19](https://github.com/SiftainAhmad/ipl-mock-auction/pull/19))

## [1.2.0] - 2026-12-22

### Fixed
- **"Reconnecting…" after locking a phone, and Bid taps that did nothing.**
  - The app reconnects as soon as the page is shown again, and spots dead connections in seconds.
  - A refused tap refreshes that screen.
  - The server confirms and delivers a bid in under 50 ms.
  - ([#9](https://github.com/SiftainAhmad/ipl-mock-auction/issues/9), [PR #18](https://github.com/SiftainAhmad/ipl-mock-auction/pull/18))

## [1.1.0] - 2026-12-19

### Added
- **Deployment:**
  - Production config, admin sign-in, security headers, health check and graceful shutdown. ([PR #1](https://github.com/SiftainAhmad/ipl-mock-auction/pull/1))
  - Docker image behind Caddy for automatic HTTPS ([PR #2](https://github.com/SiftainAhmad/ipl-mock-auction/pull/2)), and a setup script for a fresh Ubuntu server ([PR #3](https://github.com/SiftainAhmad/ipl-mock-auction/pull/3)).
  - Live on AWS Lightsail at auction.siftainahmad.com.
- **Playing 12 and AI ranking:**
  - Each team locks 12 players and a captain.
  - ChatGPT, Claude and Gemini score every side by part, and the average is published to everyone at once. ([PR #4](https://github.com/SiftainAhmad/ipl-mock-auction/pull/4))
- **Trades** of players and cash during the auction, approved by both teams and the host. ([PR #5](https://github.com/SiftainAhmad/ipl-mock-auction/pull/5))
- **Setup:** a pool picker with whole sets ticked, and two wicketkeepers required in every squad. ([PR #5](https://github.com/SiftainAhmad/ipl-mock-auction/pull/5))

### Changed
- Player roles and sets corrected for IPL 2027. Marquee 1 holds batters and all-rounders, and Marquee 2 holds keepers and bowlers.
- Footer redesigned with a feedback form ([PR #6](https://github.com/SiftainAhmad/ipl-mock-auction/pull/6), [PR #7](https://github.com/SiftainAhmad/ipl-mock-auction/pull/7)), and the app renamed **Auction Room** ([PR #8](https://github.com/SiftainAhmad/ipl-mock-auction/pull/8)).

## [1.0.0] - 2026-12-12

### Added
- The first complete game:
  - Live bidding against a server clock, retentions, Right to Match, and purse and squad limits.
  - An accelerated round, a TV view, Excel export and import, and the IPL 2027 player pool.

[1.27.0]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.26.0...v1.27.0
[1.26.0]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.25.1...v1.26.0
[1.25.1]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.25.0...v1.25.1
[1.25.0]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.24.0...v1.25.0
[1.24.0]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.23.0...v1.24.0
[1.23.0]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.22.0...v1.23.0
[1.22.0]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.21.1...v1.22.0
[1.21.1]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.21.0...v1.21.1
[1.21.0]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.20.1...v1.21.0
[1.20.1]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.20.0...v1.20.1
[1.20.0]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.19.2...v1.20.0
[1.19.2]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.19.1...v1.19.2
[1.19.1]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.19.0...v1.19.1
[1.19.0]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.18.0...v1.19.0
[1.18.0]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.17.1...v1.18.0
[1.17.1]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.17.0...v1.17.1
[1.17.0]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.16.1...v1.17.0
[1.16.1]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.16.0...v1.16.1
[1.16.0]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.15.0...v1.16.0
[1.15.0]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.14.0...v1.15.0
[1.14.0]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.13.1...v1.14.0
[1.13.1]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.13.0...v1.13.1
[1.13.0]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.12.0...v1.13.0
[1.12.0]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.11.0...v1.12.0
[1.11.0]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.10.0...v1.11.0
[1.10.0]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.9.0...v1.10.0
[1.9.0]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.8.0...v1.9.0
[1.8.0]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.7.0...v1.8.0
[1.7.0]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.6.0...v1.7.0
[1.6.0]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.5.0...v1.6.0
[1.5.0]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.2.1...v1.3.0
[1.2.1]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/SiftainAhmad/ipl-mock-auction/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/SiftainAhmad/ipl-mock-auction/releases/tag/v1.0.0
