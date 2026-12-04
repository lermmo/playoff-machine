# Playoff Machine Plus

Liam's NFL sandbox for him and his friends. Each person calls every remaining regular-season game (weeks 13 to 18 of the 2026 season), and the playoff field re-seeds live using real NFL tiebreakers. Then they play out the bracket, see which FanDuel futures their season says to bet, and save their season to a shared group board to compare with friends.

Live at https://playoff-machine-five.vercel.app. It's used mostly on phones, by friends who have never seen it before.

## Who it's for and what matters

- The users are casual NFL fans in a group chat, not bettors with spreadsheets. If a friend can't figure out a screen in 5 seconds, it's wrong.
- Mobile first. Design for a 390 px wide screen, and treat desktop as a bonus.
- The core loop:
  1. Pick games.
  2. Watch the field change.
  3. Play out the bracket.
  4. See bets.
  5. Save to the group.
  6. Compare.
- Everything else supports that loop.
- Copy style: short, confident, plain. No em dashes. No hedging. No filler.

## Architecture

There's no framework and no bundler, just plain JavaScript. The site deploys as one HTML file plus one serverless function.

```
src/template.html   page markup, CSS and main app script, with placeholders
src/engine.js       NFL standings and tiebreaker engine (window.NFL)
src/data.js         team names and colours, plus the FanDuel odds snapshot
src/league.js       group board: saving, comparing, commissioner tools, pick codes, bracket
src/shim.js         storage client: talks to /api/db (it implements a claude.use()-style API)
src/past.json       179 completed games, weeks 1 to 12, with scores
src/future.json     93 remaining games, weeks 13 to 18
build.py            puts src/ together into index.html
index.html          BUILD OUTPUT. Never edit by hand. Run `python3 build.py`.
api/db.js           Vercel function: group storage on Vercel Blob
api/odds.js         Vercel function: live FanDuel odds from The Odds API, cached in Blob
api/results.js      Vercel function: auto-logs real finals from ESPN into league/results
api/_finals.js      pure helpers for results.js (ESPN mapping, manual-wins merge)
vercel.json         daily cron that calls /api/results
tools/dev.mjs       local server with in-memory storage (same rules as api/db.js)
thumb.png           1200x630 link preview image
```

`build.py` swaps each `__ENGINE__`, `__PAST__`, `__FUT__`, `__DATA__` and `__LEAGUE__` placeholder in the template for the matching file. It also puts the shim in front of the first `<script>` and adds the og: meta tags. Always run it after editing anything in `src/`, and commit both `src/` and `index.html`.

### Run locally

```
python3 build.py && node tools/dev.mjs
```

- Open http://localhost:3000 to use it as a friend.
- Open http://localhost:3000/?key=dev to use it as the commissioner.
- Test in a 390x844 mobile viewport. Playwright is a good fit. Use separate browser contexts for different users, since each browser gets its own random user id in localStorage.

### Deploy

Pushing to `main` on GitHub (lermmo/playoff-machine) makes Vercel deploy automatically. The Vercel project is `playoff-machine` on team `nf-l`. Production is public, and preview builds sit behind Vercel login.

Environment variables:
- `BLOB_READ_WRITE_TOKEN`: set automatically by the connected Blob store `playoff-machine-group`.
- `COMMISH_KEY`: the commissioner secret word. Liam has it. Never commit it or print it.
- `ODDS_API_KEY`: The Odds API key (free tier, 500 credits a month). Never commit it or print it.

## Data model

### Games
- **future.json** entries look like `{w, a, h, pa, ph, win, src, id}`:
  - `a` is the away team and `h` the home team.
  - `pa` and `ph` are ESPN FPI win percentages.
  - `win` is Liam's own pick from his ESPN Playoff Machine recording.
  - `src` is `"you"` (Liam's pick), `"fpi"` (FPI favourite) or `"unk"`.
  - The id format is `g{week}-{away}-{home}`.
- **Picks:** `S.p` maps a game id to a team abbreviation, `"T"` for a tie, or nothing for uncalled.
- **Ties** count as half a win everywhere.

### Engine (engine.js)
- It's validated: with Liam's picks it reproduces ESPN's seeds exactly. Treat it as correct, and don't refactor it casually.
- `NFL.standings(games)` returns:
  - `S`: per-team records.
  - `seeds`: `{AFC, NFC, AFC_rest, NFC_rest}`.
  - `divOrder`.
  - `notes`: the explanation for each tiebreak.
- Division tiebreak order:
  1. head-to-head
  2. division record
  3. common games
  4. conference record
  5. strength of victory
  6. strength of schedule
  7. point differential, standing in for the coin flip
- Wild-card tiebreaks: reduce to the best club per division first, then head-to-head sweep, conference record, common games (minimum 4), strength of victory, strength of schedule.
- Whenever a club is eliminated, the remaining clubs restart from step 1.

### Auto finals (api/results.js)
- Pulls ESPN's free public scoreboard (`site.api.espn.com`, no key, no Odds API credits) for weeks 13 to 18 and adds completed games to `league/results` as the winner or `"T"`. Only ids in `future.json` count. ESPN abbreviations that differ go through `ALIAS` in `api/_finals.js`.
- Triggers: the page calls `/api/results` on load and every 10 minutes while visible, and a daily Vercel cron (`vercel.json`) calls it too. It syncs with ESPN at most every 10 minutes (`pm-results/sync.json` holds `{at, applied}`).
- Manual always wins: an id already in `r`, or one auto-applied before, is never written again. If Liam clears or changes a result in commissioner tools, it sticks.
- Health check: `/api/results?check=12` parses a played week (1 to 12) against `past.json` and writes nothing.
- Failures return `{ok:false}` with status 200 and change nothing. Clients get new finals through the normal 12 second poll.

### Odds (data.js)
- These come from a FanDuel snapshot taken Dec 2, 2026 (Ontario). Don't invent or hand-edit them.
- **Live layer:** `/api/odds` pulls FanDuel (US) prices from The Odds API: Super Bowl, AFC/NFC and division winner futures, plus game moneylines and spreads. It caches in Blob at `pm-odds/live.json` and spreads the remaining monthly credits over the rest of the month (refresh at most hourly). On load the page fetches it and overwrites `CONF.AFC/NFC/SB` and `DFIN[t][0]`, shows the moneyline under each team on game cards, and the header says "Live FanDuel lines, X ago. Other odds Dec 2.". If it fails, everything falls back to the snapshot silently. As of Dec 3 The Odds API only offers the Super Bowl winner future for the NFL, so conference, division, seed, make/miss and win-total prices stay on the snapshot. The function picks up conference and division markets automatically if they appear. Each refresh costs 1 credit per outright market plus 2 for game lines.
- `SEEDM`: price for each team to finish as seed 1 to 7.
- `DFIN`: division finish, 1st to 4th.
- `MM`: make or miss the playoffs.
- `WT`: regular-season win ladders.
- Conference odds sit in league.js as `CONF`.
- Liam added Carolina to win the NFC South at -550 by hand.

### Bet analysis
For every priced outcome your season produces (like "BUF #1 seed +X"):
- **Breakers** are the games that would kill that outcome if flipped. For an uncalled game, either result counts.
- **Score** = profit ÷ (1 + breakers).
- **Tiers:**
  - Core: plus money, 0 to 2 breakers.
  - Swing: 3 to 6 breakers.
  - Long shot: 7 or more breakers.
  - Banker: minus money, 2 or fewer breakers.
  - Thin: everything else.
- The bet map plots each outcome by payout against breakers.

### Bracket and pick codes
- `S.br` is a 13-character string of 0s and 1s.
  - A '1' means the lower seed wins. For the Super Bowl, a '1' means the NFC team wins.
  - Order: AFC wild cards 2v7, 3v6, 4v5; the two divisional games (reseeded); conference final; the same for the NFC; then the Super Bowl at index 12.
- A pick code is `PM1.` + 31 base64 characters (2 bits per game across 93 games) + `.` + 3 characters for the bracket. Codes must keep working: friends share them, and old codes have to decode.

### Group storage (api/db.js and shim.js)
- Docs:
  - `seasons/<uid>`: `{nick, p, br, at, code?}`
  - `league/results`: `{r}` holds real finals the commissioner logged. These lock games and drive scoring.
  - `league/meta`: `{ownerId}`
- Write rules:
  - Anyone can write their own `seasons/<uid>`.
  - Only the commissioner can write `league/*`, delete, or add seasons from codes. Code seasons use `seasons/c-<slug>`.
- The shim keeps the exact `claude.use("db")` / `claude.use("user")` interface the app was first built on (doc/collection/onSnapshot/set/delete, plus id/isOwner/can). It polls every 12 seconds.
- The user id is random per browser (`pm-uid`). With a valid key the commissioner becomes `owner` on every device.

### Local state
- localStorage `pm-plus` holds `{p, wk, conf, bconf, tier, br, brt, nick, ltab, step, bv}`. `brt` marks which of the 13 bracket games the user has actually tapped (old saves with a non-default `br` load as fully tapped). `bv` means the Bets step was visited with picks (it gets a check). Older saves without these keys load fine.
- `pm-intro` hides the welcome screen. It shows until the user starts, as long as they have no picks (survives a reload).
- `pm-seen` holds `{r, core}`: the real results this browser has already been shown, and a snapshot of its best bets at that moment. It drives the "since last time" card. It is only written after `league/results` has loaded (`RLOADED`), so the card never repeats.
- `pm-coach` hides the yellow "How it works" card on Picks. After "Start from the favorites" the card also says every game was filled with the favorite.

## Page today

Four steps, one job per screen. The URL hash tracks the step (`#picks`, `#bracket`, `#bets`, `#group`; old `#league` maps to group), so the phone back button works.

- **Header:** title, the "FanDuel odds, Dec 2. Not live." line, and a sticky stepper: 1 Picks (n/93), 2 Bracket (champ), 3 Bets (best count), 4 Group (saved or not). Done steps get a check.
- **Since last time card** (`#since`, top of every step): appears when real finals arrive that this browser hasn't shown yet, for anyone with picks. Lists the finals (newest first, up to 3) with "You called it" or "You had the X", your record on them, then what they did to your season. It compares your picks with only the previously seen results against the current results: field moves (or "Your playoff field held"), a champ change if the Super Bowl is picked, and best bets that are gone, fell off, or joined. "Got it" clears it. Real finals already override picks everywhere (`games()` puts `RESULTS` over `S.p`); stored picks are never overwritten, so the leaderboard can score them.
- **Bottom bar:** one status line and one big button that changes by step: Next week, Next: Bracket, Next: Bets, Next: Group, then Save / Update / Share my season.
- **Welcome** (first visit only): one line pitch, today's field as chips, Start picking / Start from the favorites.
- **1 Picks:**
  - sticky week bar plus the 14-chip field strip. Tap the strip to open the full field sheet (`#field`): seed plates with prices, division standings, how the ties broke.
  - the ⋯ menu holds Undo, favorites or clear for this week, favorites for every game, Copy Liam's picks, Clear everything.
  - game cards: away / tie / home, records, a FAVORED tag on the FPI favorite, a yellow "⚡ If the X win: ..." line on games that decide a spot, and an agree line after you pick (names friends when 3 or fewer have picked, otherwise "k of n friends agree"). Finals collapse to one row.
  - toasts with Undo say what changed in the field.
- **2 Bracket:** your Super Bowl champ banner with conference prices, AFC/NFC toggle, tap-to-advance rounds, then the Super Bowl.
- **3 Bets:** "Your season says bet these". Best bets (Core) listed first, one per team and at most 5; the rest sit in a collapsed "More best bets"; Needs some luck (Swing), Long shots, and Safe but small (Banker) are collapsed. Each bet leads with its American odds and "n games can sink it" with those games. The chart is behind "Show chart" (open by default on desktop). "How we pick these" explains the math in two lines.
- **4 Group:**
  - commissioner tools card at the top, owner only, collapsed (log finals, add a friend by code, remove seasons).
  - Save card, which becomes the "You're on the board" card after saving: rank once finals exist, your champ, the friend most like you, teams only you have in (or your boldest call), Compare and Share buttons.
  - tabs: Leaderboard (with Spice: Mild / Spicy / Wild from boldness plus underdog picks ÷ 10, thresholds 3.5 and 7), Group picks (champs plus who makes the playoffs vs FanDuel), Compare (you vs one friend: teams only one of you has, 7-row seed tables, where you split).
  - Pick codes, collapsed at the bottom.
- **Share links:** `/?code=PM1...&from=Name` shows "Name sent you their season" with Load it / No thanks. The params are stripped from the URL.

## UX notes

Odds are shown as American odds (+450, -140) everywhere: game cards, field sheet, bracket, bets. Liam asked for this over "$10 pays $X". The Bets summary line still totals what $10 on each best bet returns.


The Dec 2026 redesign answered a first-time phone test: one long scroll, too much text, betting jargon, long shots topping the bets list, a long Compare, and no "done" moment after saving. Keep new work inside that shape: one job per step, one primary button, plain fan words.

## Things that must not break

- Engine correctness, and the seeds matching ESPN when Liam's picks are loaded.
- Pick code format and decoding.
- Storage doc paths and write rules. Existing saved seasons must still load.
- The commissioner flow: `?key=` sets the key, which is stripped from the URL, and owner tools appear.
- Logged finals lock those games for everyone, and the leaderboard scores them.
- No horizontal scroll at 390 px. No console errors.
- The 93-game set and the odds snapshot. Don't invent odds; live prices only come through `/api/odds`.
