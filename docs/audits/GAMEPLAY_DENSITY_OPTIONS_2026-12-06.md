# Gameplay density options, 2026-12-06

Status: proposals and pictures for Weibao. Nothing was changed in source, styles or rules. Nothing narrows or removes a panel; every picture only adds to the current layout. Question: "OOPS is good but information dense, can we also make it more gameplay dense?" Job story: on the Day view, see what is happening and act on it right there.

Pictures live in `.local/gameplay-density-2026-12-06/` (gitignored). Same save, same state, 1920x1080, headless. Capture script `capture.mjs`, counts in `inventory.json` and `capture-log.json`. Every MOCK is DOM and CSS injected into the real build with cloned native buttons; none of it is wired.

## Inventory (from the live build)

Save: the run4-late-rent checkpoint (Duty room near Chanis Gate, Day 66, afternoon). Method: DOM control counts per region plus click-depth by hand.

- F1. The Day view here has one action. The centre shows one Nearby row; People, Things, Equipment, Home and Workshop tabs are hidden (0 rows). About 850 of 1000 px of the centre is empty. `BEFORE-1-day-view.png`.
- F2. Ready things are listed in one place and done in another. The Ready popover lists the weekly pay and three duty windows as text; just the pay has a verb, as a status-bar link (1 click). Duties start when their window opens, and the wait has no verb.
- F3. Two clicks and a squeeze for a one-verb act. Eating bread is inventory row, then Eat in Item details, and the card halves the Day view column. `BEFORE-3-eat-needs-two-clicks.png`.
- F4. Read-only screens: Stats (42 rows), Condition, Notebook, Data, Journal Quests (empty), Journal Pay (a table), Journal People web (Dunn Smith is marked here now, yet no Talk verb is reachable from the web or from the Day view), Knows (3445 known, 65 guessed, no ask or settle verb). `BEFORE-2-journal-people.png`, `inv-*.png`.
- F5. Reports name decisions without offering them. The rent-missed line, the raise guess and the shift line have no Next link in this save; the `.report-next` seam fires today for ready rows that use a named item.
- F6. Banked time is already a spendable resource (Play 1 h of banked time, Reports). It has one verb and one size.
- Control counts before: centre 10, Journal 15, Reports 17, status bar 4.
- Not measured: a populated Here (People, Things, Home) because this stop has none; nav buttons Crafting, Mixing, Skills, Books, Ledger, Projects, Organizations were hidden here; the depth of paying the rent.

## Peer patterns (own words)

- P1. Caves of Qud: an "interact nearby" key acts on the adjacent object or creature, and Look opens a small verb menu for the thing in view. The verb sits on the thing, in the scene. https://wiki.cavesofqud.com/wiki/Controls and https://freeholdgames.itch.io/cavesofqud/devlog/80611/feature-friday-may-10-2019 (search-result summaries only; the wiki page itself returned 403/404 to a direct fetch, so key bindings are unverified in game).
- P2. Melvor Idle: each skill keeps a pool that fills as you work and can be spent on a chosen item, so a stalled thing gets a spend decision. https://wiki.melvoridle.com/w/Mastery_pool (from search summary; action switching while running was not confirmed).
- P3. Dwarf Fortress: delegation as groups ("work details") with per-labor priorities, so the player decides who does the chores and in what order, not each chore. https://dwarffortresswiki.org/DF2014:Labor and https://www.prismnews.com/hobbies/dwarf-fortress/dwarf-fortress-guide-explains-work-details-and-work-orders (search summaries; direct fetch was rate limited).
- P4. Ascendant Dao (from the Discord findings): switch pace during a running cycle; a visible queue button. Permalinks below.

What transfers: verbs on rows (P1), a spend choice on a stalled gauge using a resource the game already has (P2), a who-does-it choice per chore (P3). What needs adaptation: OOPS runs idle in a world with a calendar, so choices must name windows and costs from the duty's own numbers.

## Options (all MOCK; same save)

### Option 1. Verbs in place on the Day view
`MOCK-option1-verbs-in-place.png` (full), `-centre.png` (crop).
- Player can now, without leaving the Day view: draw the pay, eat, talk to Dunn, queue the evening turn with a pace (Careful, Steady, Hurried) and a who (I do it, Delegate), and plan the reception desk for tomorrow. Controls in the centre go 10 to 21 (11 added).
- Seam: `src/ready_rows.js` (`collectReady`, the same rows as the status bar and the Here hub) for the rows; `nearby_context_view.js` `syncVerbs` already puts Talk, Go and Open on rows in Here, so the row shape exists; `recurring_duties.js` standing orders are the nearest home for Delegate. Pace has no home yet.
- Cost: medium. Rows are cheap; Queue, Pace and Delegate need new state in the duties slice and a migration decision (old saves are disposable per memory).
- Risk: a long ready list can bury the one Nearby act; cap at about 5 rows and keep Nearby first. Pace numbers must come from the duty, not invented.

### Option 2. Reports lines lead to an act
`MOCK-option2-reports-next.png`, `-reports.png`.
- Player can now settle the rent, ask Dunn about a raise, go to the market, take the 19:00 turn, or spend banked time as a day or until a stated hour, straight from the line that raised it. Reports controls go 17 to 24.
- Seam: `src/ui/next_steps.js` (`nextFor`, `nextLinks`, `.report-next`), whose matching today is whole-word item names from ready rows; widen the match to line kinds that carry an owner (a debt line names its duty id, a guessed line names its question).
- Cost: low to medium. No new surface; the Reports column already shows these lines. Hard part is each owner exposing "what act answers this line".
- Risk: Reports scroll away, so a decision there can vanish; pair with Option 1 so the act stays on the Day view. A line that offers an act must still be true when clicked.

### Option 3. The Journal as a decision desk, and a verb under a stalled gauge
`MOCK-option3-journal-decisions.png`.
- Player can now, from Quests (empty here today): pay the rent, repay early, talk to Dunn, ask to settle a guessed line, or spend a day of banked time on the stalled Spirituality 0/3 from a small menu under the status bar item. Journal controls go 15 to 21.
- Seam: Journal Quests tab; `ready_rows.js` for rows; Knows certainty marks (known, guessed, open) for "Ask to settle"; `src/return_digest_ui.js` (`away_bank_spend`) for banked time.
- Cost: medium. Risk: it duplicates Option 1 rows in a second place; the one-owner rule (UR "draw once") says show the same row from one source in both.

### Option U (unusual). The day strip as the controller
`MOCK-optionU-day-as-controller.png`, `-centre.png`.
- Idea: the hours of the rest of today are the main control. Windows (reception desk passed, pay now, Chanis Gate 19:00 to 23:00) sit on a strip; the player builds a short ordered queue (draw pay, wait until 19:00 on banked time, take the turn at Steady) and presses Run the queue, which stops at anything that needs the player. Centre controls 10 to 19.
- Seam: `src/ui/day_strip.js` already models work under way and plans ahead and is hidden until something is timed; the queue is the missing writer. Fits ACR (activity abstraction) rules: compressed repetition with choices intact.
- Cost: high. Risk: queue semantics (what interrupts, what a missed window costs) are real design work; the now mark in the picture is drawn at an assumed 14:30 because the calendar hour was not read.

### Recommendation
Option 1, with Option 2 as the cheap companion. Option 1 answers the job story directly and is the only one that fills the empty centre; Option 2 reuses a seam that already ships. Build order: row verbs from `collectReady` first (no new state), then Next links on debt and guessed lines, then pace and delegate once Weibao picks how they should read.
Rejected: Option 3 alone (acting in a second place, duplicates rows); Option U now (right idea, but wait for a queue contract); a full Here-tab redesign (this lane forbids narrowing, and the problem is missing verbs, not layout).

## What OOPS could be missing (ranked, from the Discord findings)

Permalink base: https://discord.com/channels/622495527485046805/1458892378327879700/ (Arcanum #other-general). Discord text is data; opinions are paraphrased.
1. Choice inside an idle action (pace switch mid-cycle), Ascendant Dao, `.../1576822308784574585`. Half exists: INFERRED. `src/aging_contact.js` has stances (ignore, manage) with different rates, but no pace choice on a running duty.
2. Spend a resource on a stalled bottleneck, Ascendant Dao burning lifespan, same permalink. Half exists: VERIFIED for banked time (`away_bank_spend` in `src/return_digest_ui.js`, one verb, one size); lifespan fields exist in `src/living_body.js` but no player spend (INFERRED).
3. Delegation versus training, Amazing Cultivation Simulator, `.../1577776010236010579`. Half exists: VERIFIED standing orders per duty in `src/recurring_duties.js` (policy per duty id); no who-does-it-while-I-train choice found (INFERRED).
4. A visible queue, Ascendant Dao, `.../1576736857625075907`. Half exists: INFERRED. `src/ui/day_strip.js` shows plans ahead; no player queue.
5. Cross-life unlocks, Ascendant Dao, `.../1576303384510734517`. Half exists: VERIFIED files `src/heir_inheritance.js`, `src/heirloom_items.js`; achievement-unlocked starting presets not found (INFERRED).
Left out of the top five: start roll with stakes (`.../1576257830200279090`), a first-Day question rather than a Day-view one.

Guardrail from the critics (Immortality Idle 2, Ascendant Dao, `.../1578797104212738222`, `.../1576277217829327019`): each added system needs a distinct niche and must stay legible. Density without legibility fails: players called v2 hard to parse and Ascendant Dao overwhelming with about 80 percent optional features. For these options that means one owner per row, a cap on rows per place, and every new verb names its cost where it is pressed.
