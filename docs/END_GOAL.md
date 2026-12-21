# OOPS end goal

*Owner of where OOPS is heading and how the Codex lanes line up behind it. Set by the OOPS coordinator on 2026-11-26 from Weibao's words. Direction itself lives in [USER_VISION](USER_VISION.md); this file sequences it. Replace a milestone's status line when it changes.*

## The goal, in his words

> Keep OOPS a progression RPG with idle play

(2026-11-26 01:50.) You live different lives under each world's rules: a protagonist, a minor character or an ordinary local, with choices that change a shared world ([player-directed lives](USER_VISION.md#player-directed-lives)).

Current direction (2026-12-21): a good foundation whose procedural systems can serve different representations later, with realism where it makes play fun ([his words](gm/USER_VISION_LOG_2026-12.md#procedural-foundations-that-can-take-other-representations-2026-12-21)). The [roadmap](MAIN_GAME_ROADMAP.md#now--one-full-loop) holds the next playable step and the long-term track.

Earlier direction, for one to two weeks from 2026-11-26:

> Foundation and making atlas actually reflect my vision? Standardizing UI and more?

Pace: "As much as needed as we get a good quality." [Nov 26 direction](USER_VISION.md#nov-26-coordination-direction)

**Dec 8 decisions.** He answered the [provenance review](audits/PROVENANCE_REVIEW_2026-12-08.md) with "accept all the defaults" ([D1 to D7](USER_VISION.md#provenance-decisions-d1-to-d7-2026-12-08)). Gameplay density means in-world choices on the Day view; the shipped pay, rent and eat rows are queued as chores to trim (D2). By default a local's second pursuit comes through existing verbs before any new wage mechanic (D5), and the next world depth goes to a Tingen local through S1 of the [roadmap proposal](audits/ROADMAP_PROPOSAL_2026-12-08.md), then Hogwarts (D7). Both are next-slice orders, not bans ([reworded 12-09, O1](USER_VISION.md#over-read-rules-reworded-2026-12-09)).

## Milestones

A milestone is done only when every done condition has a commit and a capture or replay from the normal game entry (the [checkpoint rule](../PROJECT.md#current-focus)). Status reflects the last landed commit.

| # | Milestone | Done when (observable) | Status |
| --- | --- | --- | --- |
| M1 | **Nov 26 direction wave lands** | (a) One Gu foundation slice runs as data over the shared law and is played from the normal entry, with `gate:save` passing. (b) Every Atlas section names its vision theme or playable gap, and each entry's playable, partial or reading-only label matches its receipts on the adopted archive. (c) The ordinary-day screens of Fang, Klein and Harry follow the [shared UI standard](../DESIGN.md#shared-ui-standard), each with a before/after pair at 1920×1080, with 1280×800 as the stress check ([his sizes](USER_VISION.md#standing-ui-priority-2026-10-13); the Nov 26 receipts below used 1366×768). | Met. Done so far: `gate:save` (c9441cdba), Atlas vision map (600360dd0), Nox consumer (5aca1498b), Harry library and Capability runs on the standard (b4226af6e, ea471bd05). Atlas duplicate homes folded to one each (dbb1f93b3, [audit](audits/ATLAS_DEDUPE_2026-11-26.md)). Gu wall exchange priced per activation from catalogue data, with a revision 1 save resuming mid-exchange (c3954e713). **M1a met.** The shared Gu law settles the wall exchange from data, the bespoke wall count fell from 1 to 0, and the normal-entry replay and all four save-gate fixtures passed. [Wall outcome proof](representations/evidence/gu-wall-outcome-2026-11-26/README.md) OQ5 fixed with Graphite tokens; Klein office day and Fang kitchen on the standard (ef01bd5a6, 48bde9bf3, b135cd2f7). **M1c met.** [Fang kitchen](representations/evidence/fang-kitchen-standard-2026-11-26/README.md), [Klein office day](representations/evidence/klein-office-day-standard-2026-11-26/README.md) and [Harry school day](representations/evidence/harry-school-day-standard-2026-11-26/README.md) each have before/after pairs at 1366×768 and 1920×1080. **M1b met.** Systems links census mechanisms and evolution policies to source records and scoped play receipts. The adopted archive passes the label check, and Systems and its Find entries were replayed at both sizes. [Systems proof](representations/evidence/atlas-systems-2026-11-27/proof.json) A2’s Weightlifting specialization remains playable. A2b adds in-place forms for Iron skin and a grade climb for Sleeping, with both routes proved in the browser. [Proposal](PROGRESSION_GATE_RULES.md#skill-evolution-proposal-2026-11-26) · [A2b proof](representations/evidence/skill-evolution-ev2-ev3-2026-11-26/README.md). A2c adds Counterstep fusion and Quiet recovery consolidation, each replayed at both desktop sizes with the shared Growth queue and all save routes. [A2c proof](representations/evidence/skill-evolution-ev4-ev5-2026-11-26/README.md). A2d adds skin effects through armor and Mentor path evolution through Growth. Both routes have rebuilt browser and persistence receipts at both sizes. [A2d proof](representations/evidence/skill-evolution-armor-ev6-2026-11-26/README.md) A4 adds earned and bankable Village recovery points with upkeep and respec. [SM1 proof](representations/evidence/litrpg-sm1-sm5-2026-11-27/proof-sm1.json) A4 also adds a timed active sleep ability slot with continued recovery during swaps. [SM5 proof](representations/evidence/litrpg-sm1-sm5-2026-11-27/proof-sm5.json) |
| M2 | **An idle return is worth coming back to** | For each lead life, a replay leaves the game idle for at least 8 game hours, returns, and shows what the routine produced, what it cost and one consequence to act on. Save, reload, export and import keep it. | Met in browser for Fang Yuan, Harry and Klein. From the same earned house save, waking after two hours leaves 22/44 essence and six hours banked. Playing the full eight fills 44/44 with all six stones intact. Using a stone after the early wake reaches the grove 5 h 38 min sooner and leaves 6 h banked. Full sleep leaves one more untouched stone after the room and wine. Both outcomes survive reload and export/import. Harry’s earned household routine also passed. Eight Reports spends advanced 480 minutes, earned 48 Patience XP and opened the September 1 train. Boarding and Sorting survived reload and a fresh-origin Import. From a composed office setup on his earned chapter 129 save, Klein completed Old Neil’s lesson, paid 147 pence in rent and collected 360 pence once. The unpaid wage and the collected state each survived native file transfer. [Klein return replay](representations/evidence/klein-away-return-2026-12-03/README.md). [Harry return replay](representations/evidence/harry-away-return-2026-12-03/README.md). [Fang return replay](representations/evidence/fang-away-return-2026-12-02/README.md). |
| M3 | **Ordinary and inherited starts are playable** | A local and an inherited start in two worlds reach a first ordinary day from the new-game screen, each with its own receipt. | Met for two starts across two worlds. From the public launch screen, the local Gu Keeper worked two hours for one stone and the inherited Tingen clerk copied a file in 30 minutes for one merit. Both kept the outcome through Save, reload and literal Export/Import. Plain PLAY still starts Village. [Two-world launch replay](representations/evidence/new-game-lives-2026-12-03/README.md). |
| M4 | **Verified on Weibao's route** | The installed Tauri app runs the M1 to M3 routes. The full suite passes on an idle machine. A check confirms no long verbatim book text is in the public tree. A physical 8 GB run happens when hardware is at hand; it does not gate M4 ([D4](USER_VISION.md#provenance-decisions-d1-to-d7-2026-12-08)). | Candidate `3c671239c` passed all nine routes across [21 installed launches](representations/evidence/installed-milestones-2026-12-03/CORRECTED_FREEZE.md). The [source comparison](representations/evidence/public-tree-scan-2026-12-03/FROZEN-CANDIDATE.md) found zero exact 20-token matches in 453 changed text units through the integrated Atlas fix against 1,597 EPUBs after correcting six earlier prose overlaps. The [integrated full suite](representations/evidence/combined-worlds-2026-12-03/release-gate-52868dfa.json) passed on `52868dfa2` with 8,933 passes, 14 skips and zero failures. This host has 64 GiB RAM. Physical 8 GB performance remains unverified and, under D4, no longer gates M4. With that condition gone, each M4 condition has a receipt from the Dec 3 candidates (`3c671239c` installed, `52868dfa2` suite); M4 still owes the installed rerun and full suite on the current candidate (roadmap S5a). |
| M5 | **`v0.1.0`** | The work meets the [YAIR release scale](reviews/YAIR_RELEASE_SCALE_2026-11-08.md) and a measured memory budget, S1 ships inside it, and Weibao says yes to the push ([D4](USER_VISION.md#provenance-decisions-d1-to-d7-2026-12-08)). | The [tracked-only release replay](representations/evidence/public-headline-2026-12-03/harvest-3c671239/README.md) passed on `3c671239c`. Both Fang recovery choices reached the academy prize and paid for the next meal after file transfer. The manifest names the 102 packaged files. The M4 rerun on the current candidate, the memory budget (none is set yet: `scripts/perf/budgets.json` covers CPU, layout and storage), S1 and explicit release authorization remain open. |

A5 O1: The Village walking map shows compass exits and takes the chosen native route. [Proof](representations/evidence/protolike-pulls-2026-11-27/o1/proof.json)

A5 O2: Enemy bestiary entries name their combat trait and its counter. Reports shows the damage change when it acts. [Proof](representations/evidence/protolike-pulls-2026-11-27/o2/proof.json)

A5 O3: Character Stats estimates population standing from the current attack rating in the Frontier and Tingen. [Proof](representations/evidence/protolike-pulls-2026-11-27/o3/proof.json)

A5 O4: In regular combat, a defender can parry a landed blow or counterattack through the native strike after a dodge. [Proof](representations/evidence/protolike-pulls-2026-11-27/o4/proof.json)

A5 O5: Infested field and Cave depths show their pressure. Clears raise enemy strength, XP and loot chance to a zone cap. Loaded fights retain their saved stats and use the zone's reward scale. [Proof](representations/evidence/protolike-pulls-2026-11-27/o5/proof.json)

A5 O6: Skills > Growth quotes a 50-coin recovery reserve installment. Its permanent sleep bonus grows with exponent 0.08 for this life. Older saves start unfunded. [Proof](representations/evidence/protolike-pulls-2026-11-27/o6/proof.json)

A5 O7: Character Stats shows a life title from decaying activity scores. Counter-based titles and achievements keep their own awards. Older saves start with no scored activity. [Proof](representations/evidence/protolike-pulls-2026-11-27/o7/proof.json)

A5 O8: Fast travel > Walking map records actual stops, replays one leg on each idle tick and lets you forget the route. An encounter, rain on an outdoor leg or a closed destination interrupts replay. Older saves have no route. [Proof](representations/evidence/protolike-pulls-2026-11-27/o8/proof.json)

U2. Systems compares located campaign rules by world and mechanism. [Census](audits/LITRPG_SYSTEM_CENSUS_2026-11-27.md) · [Atlas proof](representations/evidence/readings-use-2026-11-27/u2/proof.json)

U3. Skills > Growth offers Tessa’s existing Watchcraft lesson to promoted Village workers. Teacher, practice, completion sign and ceiling come from the learning law. [Proof](representations/evidence/readings-use-2026-11-27/u3/proof.json)

U4. Keeping a due Village watch kit shows the quoted debt first. The kernel settles the custody breach and Reports names the creditor and consequence. Existing debts retain their recorded balance. New breaches carry a revision 1 receipt. [Proof](representations/evidence/readings-use-2026-11-27/u4/proof.json)

U5. The existing Cyoria restart reads its run-history and memory policy. Five located campaign cases exercise the same reset vocabulary, including two distinct Menocht Loop scenarios. Zorian?s remembered lecture unlocks a drill after restart and import. [Proof](representations/evidence/readings-use-2026-11-27/u5/proof.json)

SM4. Village patrol and Watchcraft share the Growth role list. Tessa offers the second slot after promotion. Separate patrol and rehearsal level-ups survive reload and import. [Game proof](representations/evidence/sm4-role-stack-2026-11-27/proof.json)

SM7. The Village elder offers backing under Growth after the first promotion. The offer waits, shows a 10-coin price and a two-kit obligation, then pays 40 coins on return or withdraws if a kit is kept. It survives reload and import. [Game proof](representations/evidence/sm7-patronage-2026-11-29/proof.json)

<a id="future-rpg-view-with-a-map"></a>

## Future RPG view with a map (consideration)

Weibao, 2026-11-26: "for all implementations to also be able to serve a rpg view with a map in the future". A design consideration for every slice, not a gate on current milestones. [His words](gm/USER_VISION_LOG_2026-11.md#keep-a-future-rpg-view-with-a-map-possible-2026-11-26)

- **R1 · Loop-neutral rules.** Mechanics settle through the kernel's quote, settle and receipt, with the same result whether time passes in one jump or step by step. Where cheap, a mechanic also works when something other than the idle timer drives it, such as a later map view; idle stays the default driver (agent default; [reworded 12-09, O5](USER_VISION.md#over-read-rules-reworded-2026-12-09)).
- **R2 · One active proof.** Where cheap, a new mechanic shows its effect once through an interaction the player drives, such as a choice, a scene or a fight turn, as well as through idle routine.
- **R3 · Places carry position.** A new place, route or encounter records where it is and what it connects to (the existing place and travel data), so a map view can draw it later without new rules.
- **R4 · Views read one model.** Screens read the same observer-safe read model (DSG11), so a later RPG or map view is another view over it, not a second copy of the facts.

The YAIR development merge includes upstream's canvas map prototype. In the game, open Data, then Open YAIR data viewer, then Map. It reads the registered YAIR locations and their connections, travel times and authored azimuths. This shares location records with play for R4. The player walking map under Fast travel uses the same location positions and filters destinations through the native known-place projection. Its arrows point toward direct exits. Picking a place uses native travel. [Upstream merge](UPSTREAM_DIRECTION.md#2026-11-27-yair-development-merge-u1)

His 11-26 words stand: "Keep OOPS a progression RPG with idle play" ([standing direction](USER_VISION.md#nov-26-coordination-direction), kept under [D2](USER_VISION.md#provenance-decisions-d1-to-d7-2026-12-08)). These keep a later RPG front end a choice of view rather than a rewrite.

## Codex lanes

One Codex writer per lane, run one at a time in the primary checkout because every lane rebuilds `dist/bundle.js`. Each lane commits its own paths after a normal-entry proof.

| Lane | Serves | Owns | First slice |
| --- | --- | --- | --- |
| **A · Foundation** | M1a, then M2 | `src/gu_*`, Gu world packs, the kernel per the [foundation plan](PROCEDURAL_FOUNDATION_PLAN.md) | Moonglow and Water Shield wall exchange: give the essence debit an exact cost owner and a compatible save revision, then move it to the Gu law. |
| **B · Atlas** | M1b | `prototypes/world-atlas/`, Atlas docs | Fold the three surfaces built twice by the merge into one home each ([OQ1](OPEN_QUESTIONS.md)). Then audit each section's status labels against receipts on the adopted archive. |
| **C · UI standard** | M1c, then M3 | Screen CSS and renderers one screen at a time, DESIGN.md's standard | Klein's office day and Fang's kitchen on the standard, one commit each. |
| **D · Verification** | M4 | Gate scripts, receipts | Idle-machine full suite and the installed-app replay of M1 routes. |

Questions that wait for Weibao go to [OPEN_QUESTIONS](OPEN_QUESTIONS.md) with a recommended default.
