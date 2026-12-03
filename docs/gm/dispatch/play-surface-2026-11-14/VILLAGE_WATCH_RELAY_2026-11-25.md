# Village watch and parcel relay

Preflight, AD36 / AD38 / AD43 / AR11–AR16 / UR70–UR75. Requested: exercise the native Village watch and complete relay, including actual route prerequisites, standing and courier admission, ordinary handoffs, return feedback and persistence. Scope: `src/absorb_c2/local_life.js`, its focused test and native proof tooling. Runtime ownership stays with the transactional Local life dispatcher. UI target: 1920×1080 desktop; mobile deferred. Existing player voice sample: “The parcel waits while you travel or rest; nothing is lost.”

F1: Standing or the courier pamphlet opens the relay offer. The Eastern mill route separately requires clearing the Cave room and reporting to the elder. Field and cave completion also award standing, so a later courier-assisted run may satisfy both admission routes. The proof keeps the genuinely earned zero-standing courier branch separate from the standing branch.

F2: Returning with a receipt after standing admission omitted the craftsman reminder because the arrival text tested for a read pamphlet. A reproduced source regression failed, then passed after the reminder followed the actual receipt stage. This is one condition change; pay, time, standing, contact chances and route prerequisites retain their existing authored values.

F4: The full browser walk reproduced another blocker: leaving the millers' native conversation rebuilt the action box without restoring Local life, so its relay handoff disappeared while the clock was paused. The coordinator approved the narrow `end_dialogue` hunk. It now invokes the existing display-only panel refresh after the native action box is rebuilt. The native headless regression failed before the fix with zero Local life panels, then passed: current visible topic → Back restores exactly one panel and chip without spending a minute. A second open/back produces no duplicate panel or watch reward. The full browser route now returns from both NPC conversations and completes the relay.

F3: Watch is already a bounded native assignment ending at 20:00. World time continues normally after it ends. Leaving watch stops it early and forfeits the unpaid 12 coins, three Perception XP and two Village standing, while served Persistence XP remains. The proof exercises that existing bound and explicit Stop rather than adding another time-running owner.

Native preparation: a fresh hero completed the 08:00–20:00 and next-day 07:00–20:00 watches, earning 24 coins, four standing, six Perception XP and 150 Persistence XP in 1,500 watched minutes. That took about 52 seconds of headless dev stepping after boot. No pamphlet was read. The same native journey then obtained the elder's starting hammer, equipped carried pants, cleared 15 field groups, reported to the elder, greeted/learned from the craftsman, cleared 25 Cave room groups and reported again to unlock Eastern mill. The earned endpoint is day 4 at 09:35, with nine native knockouts and rests retained. Those knockouts describe this starter-gear/night route, not a required cost for every player. No stats, skills, items, money or route permissions were granted by the harness.

Verification, agent-verified and not human-reviewed:

- Source regressions: the standing-route return reminder and native post-dialogue panel restoration both failed before their respective fixes. `node --test tests/local_life.test.js tests/headless/local_life_return.test.js`: 24/24 passed afterward.
- Initial isolated `BUILD_OUT=.lane-builds/village-native-watch-relay-20261125/build npm run build`: completed at SHA256 `200097f698f6722bfc5d2f2bbcbf17378e57f7a89532b76d7828f35794a21a55`; its browser walk exposed the post-dialogue blocker. The coordinator then rebuilt the normal combined candidate with the fix. Final native proof used that normal bundle, SHA256 `e0dad8c74287a13b5fb99ea452c238eb49e0253cbc29839cac61a6e04b064bd6`, and verified the bytes actually served to the browser.
- Genuine earned mill-unlocked checkpoint SHA256 `57c08f2f91191362858496c5f07dd091b875ab54ae3e7521ef4f87c521962cb6`. A separate fresh hero met the courier after one field/withdrawal arrival at 08:32 with zero standing, kills and knockouts. These are ordinary played checkpoints, not composed unlock fixtures.
- `node tests/village_watch_relay_browser.cjs .`: passed at 1920×1080, zero page errors, exit 0 including teardown. From the actual earned cave-report checkpoint, a 09:35 watch served 625 minutes and ended at precisely 20:00 with one 12-coin / three-Perception-XP / two-standing payout. All three handoffs completed through the elder, millers and old craftsman, with ordinary 30-minute journeys in each direction. The receipt paid eight coins, two Perception XP and three standing once. Final state: three watch shifts, one completed relay, 146 coins and 39 standing. The standing route kept its pamphlet unread. Watch and relay completion screenshots were visually inspected.
- Persistence: pending watch, carried receipt and completed relay each passed native Save, reload, Export and literal file Import into a fresh browser context. No duplicate payment or progress reset. The standing-route arrival reminder appeared before the final handoff.
- Negative/alternative routes: a separate native Leave watch branch stopped the assignment after five served minutes, retaining served Persistence XP while paying none of the unfinished reward. The separate genuine zero-standing courier checkpoint read its pamphlet and opened the relay offer; the button still correctly required the actual Cave room report and mill route. This was an alternative admission check, not a claim of exclusive courier qualification after combat had already earned standing.
- `npm run check:arch`: passed. `npm run check:rules`: exit 0; existing/new warning-only lint findings and the ignored private-pack glob warning were reported without baseline changes. No full suite was launched by this lane. An initial browser harness selected the covered legacy dialogue row; the successful run uses the visible native topic control. The separate runtime panel-return failure and its fix are recorded above.

The [native proof](../../../representations/evidence/village-watch-relay-2026-11-25/proof.json) records the exact bundle, earned checkpoint hashes, seven acceptance checks and final native accounts. Checkpoints remain private under the cited lane directory for reproduction. Export scratch files were deleted; owned browser/server processes exited. The coordinator owns the combined default build and subsequent Tingen proof. No saved schema, command definition, content pin or reward balance changed; no migration is needed for these display/arrival fixes.

AD43 floor: built normal bundle and served hash above; actual fresh native preparation plus named earned browser checkpoint; visible eligibility, costs and forfeiture; native watch/relay/NPC/travel consumers exercised; three complete persistence round trips; agent-verified native route, not human-reviewed or a claim that the whole Village opening quest or Cave depths are complete. The existing bounded watch and Leave watch were verified; no additional clock-running owner was introduced.

## December 3 · Wend’s receipt and Tessa’s patrol

After the millers hand over their receipt, **Local life** offers an appointment
with Wend, the old craftsman. Accepting it makes his 12:00–12:30 receipt window
a commitment. Tessa’s 11:00 patrol takes two hours, so the offer explains the
overlap before the player books. The player can keep the handoff and book the
13:00 patrol, or ask Wend to move it. Wend agrees to 13:30–14:00 and Tessa books
11:00 on that route.

The noon and afternoon slots are authored Village terms. The
[December 3 reading decision](../../../research/BATCH_READING_USE_2026-12-01.md#next-playable-checks)
supports the separation between asking, agreeing and settling a named person’s
work. It does not supply these times or rewards.

The existing Local life transaction keeps the appointment and receipt. Tessa’s
native patrol grants the kit, tracks the actual two-hour round and pays its
ordinary wage. Returning the kit still uses **Patrol & custody**. A missed
appointment pays nothing and can be rebooked. The player can release a patrol
booking with Tessa. Older carried receipts retain the original walk-in route.

| From the same 10:15 save | Receipt delivered | Patrol and kit return | Both obligations settled |
| --- | --- | --- | --- |
| Keep Wend’s noon handoff | 12:00, before patrol | 13:00–15:00, kit returned at 15:00 | 15:00 |
| Ask Wend to move the handoff | 13:30, after patrol | 11:00–13:00, kit returned at 13:00 | 13:30 |

Both paths pay the same 50-coin patrol wage and eight-coin relay reward once.
Wend’s receipt also grants the existing two Perception XP and three Village
standing. The choice changes the order of the payments and makes the second
path finish 90 game minutes earlier. The browser verified the booked terms,
the in-progress round with its active kit loan, and the fully settled state
through Save, reload, Export and literal file Import on each path.

Agent-verified with a rebuilt 1920×1080 Chromium candidate
`7ca88fc8b44734e5990160ef7ccc8c6724c26dc074171c06ba5c319adbb2edb0`.
The starting code was `973777756`. The retained old private checkpoint was
unavailable, so the existing native watch and cave-report scripts earned a
new Village checkpoint. It retained the two finished watches, 15 field groups
and 25 Cave room groups. The browser imported it normally, ran the existing
elder → millers relay and saved with Wend’s noon agreement. Both paths
use that exact saved profile. No reward or permission is supplied by the
harness. [Browser replay and input hashes](../../../representations/evidence/village-commitment-conflict-2026-12-03/proof.json).

The focused tests passed 34/34. The four-fixture save gate, architecture,
rules and docs checks passed. The rules check reports its standing lint
warnings. Installation and human acceptance are separate.

To recreate the disposable input and replay from the checkout:

```sh
mkdir -p .lane-builds/village-native-watch-relay-20261125
node tests/village_watch_relay_prepare.mjs
node tests/village_watch_relay_unlock.mjs
BUILD_OUT="$PWD/.local/village-conflict/candidate" npm run build
node tests/village_commitment_browser.mjs .local/village-conflict/candidate
```

### Arriving after Tessa has closed the appointment

Local life previously continued to say Tessa expected the worker after the start window had closed. The booked row now names the missed window and unpaid wage, and offers to clear the booking. From the same earned 10:15 save, the player moved Wend’s handoff, arrived at 11:15, received no kit and earned no patrol wage. Clearing the missed booking preserved Wend’s 13:30 handoff. Delivery paid eight coins once. Taking the 11:00 patrol instead earned the additional 50 coins. Both the missed start and the eventual handoff survived Save, reload and literal Export/Import. This replay covers the appointment in an established relay life. It starts after two Village watch shifts. [Native replay](../../../representations/evidence/village-late-patrol-2026-12-03/proof.json) · [Missed start at 1920×1080](../../../representations/evidence/village-late-patrol-2026-12-03/missed-start.png)
