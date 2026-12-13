# Main game capability roadmap

December 13, 2026 · Codex working plan requested by Weibao. The order and examples below are implementation proposals. [Direction](USER_VISION.md), [milestones](END_GOAL.md) and the [December comparison](audits/ROADMAP_PROPOSAL_2026-12-08.md) retain their scope. Atlas owns research, authoring and provenance. The game owns what a character knows, can afford, actually does and keeps.

## How to work through it

Start with one ordinary player decision. Trace it from discovery through spending, use, repetition and return. Record where the player first loses control or information. Fix that step in the existing surface and replay an alternative and a failure. Use a protagonist incident as a demanding test of the same rules. Record the chapter reached and the new action a local can take separately.

### A1 and A2 · Starting inventory and reach

These are starting points to inspect, not a count of finished features. “Prior” means an earlier receipt in the linked owners. “Source” means code was found, with live play still to check. A blank in the evidence remains unknown.

| Capabilities | Evidence and existing owner | First missing proof |
| --- | --- | --- |
| G1 making, G3 skills, G12 interface | Prior Village lesson, [repairer](../src/material_apprentice.js), [material history](../src/material_lineage.js) | Select a later batch, keep the earlier one and use the actual result |
| G8 idle work | Source [method binding](../src/method_program.js), [procedure](../src/making_procedure.js), [editor](../src/method_editor.js) | Record a successful local process, then interrupt it safely |
| G5 people, G6 economy, G7 exploration, G9 time | Prior Tingen introduction and closing comparison, [local work](../src/lotm_bakery_customer.js) | Play the intervening day continuously and see another person respond |
| G2 abilities, G4 combat, G11 advantages | Source [capabilities](../src/capabilities.js), [situation](../src/combat_situation_ui.js), [ability study](audits/PROCEDURAL_ABILITIES_AND_LIVING_ATLAS_2026-12-12.md) | The same action changes two later choices, with and without an advantage |
| G10 multiverse | Prior doorway experiment in [milestones](END_GOAL.md) | Reuse a learned method under different local conditions |

### A3 through A5 · Playable steps in order

| Step | Change and controls | Replay that would expose a failure |
| --- | --- | --- |
| P1.1 | Village → Gear workshop → Local repairer. Pick the exact pelt lot. Show stock, required amounts, result quality, lesson, shift and next use. | Choose the second of two similar lots. Spend it, inspect the first and try a short stack. |
| P1.2 | On the same bench, offer compatible inputs by material properties. Show known fit, uncertainty, process steps, recoverable waste and a comparison to the last attempt. | Try a suitable unlisted substitute and an unsuitable one. Inspect the finished piece and use it away from the bench. |
| P1.3 | Let the player name, edit and repeat a successful method. Keep exact pieces distinct from permitted substitutions. Show skill gains and which step practice improves. | Repeat with changed stock. Protect a prized piece and verify the method survives a save round trip. |
| P1.4 | Add repeat count, time budget, reserve, stop conditions and pause to the existing activity controls. Show progress, next cost, interruption and return summary. | Compare manual, active repeat and away time. Run out mid-order, replenish, resume and check time and stock once. |
| P2.1 | Tingen Day view. Put two pursuits, walking time, opening hours, known contacts and outstanding promises together. Keep ordinary upkeep quiet unless it changes a choice. | Earn the introduction and play through to tomorrow. Compare an on-time arrival with a missed meeting and recovery. |
| P2.2 | Let someone request, receive and use a product. Show ownership, price, delivery, relationship response and remaining supply where the exchange happens. | Deliver, keep or arrive late. Revisit the person and compare what changed while away. |
| P2.3 | Compare a lead route with a local facing the same constraint. Show alternate actions, costs and a way back after a detour. Repeat in the next school-world local route. | Verify the lead pays ordinary costs unless an actual ability changes them. Check what a local can learn without spoilers. |
| P3.1 | Pick an existing ability. Offer relevant targets in the scene, resource cost, visible conditions and a short explanation after use. | Try it on an object and the surrounding space. Confirm the changed scene affects the next action. |
| P3.2 | Carry that state into an encounter. Show timing, position, opponent response, retreat and recovery. Reveal learned details on demand. | Compare preparing first, improvising and retreating. Repeat with one special advantage and identify the changed decision. |
| P4 | Take a method across worlds. Show carried items, local equivalents, unknown rules and incompatible steps. Keep travel and starting another life separate. | Adapt it, return and check identity, knowledge and stock. Compare a new life with the earlier one paused. |

## Interface and verification across steps

- Use the current Day, inventory, bench, encounter and return surfaces. Put the actionable choice first, detailed history in a disclosure and feedback beside the action. Prefer an item-led choice to a separate catalogue of powers.
- Check empty, locked, ready, busy, interrupted, completed and depleted states. Include a specific recovery path, keyboard focus, readable labels without color and a stable selection during updates. Check laptop and wide desktop widths.
- Compare one earned route with a named fixture when needed. Record bundle, route, cost, visible result, subsequent use and unresolved limits under the step. Check reload, export and import for saved changes. Keep private saves untouched.
- Revisit the order when actual play reveals a more consequential gap. A visible menu alone proves discovery at most. Track reach, use, consequences, repeatability and return separately.

## P1.1 receipt · December 13

**Browser checked, fixture assisted.** On local master after 8346c020c with concurrent work present, bundle `e6d3ba2b387e`. Headless Game MCP opened Gear workshop on village-craftsman. Fresh Chrome entry showed Notebook → People and the enrollment step. The complete material loop used frontier-hunt-ready with three logs, three raw pelts and one prepared batch added. This does not establish earning the initial supplies and craftsman access from scratch.

The player took the lesson and shift, smoked the raw pelts, selected the second batch and made a quality 60 kit. The earlier batch stayed at three. Demonstrating fitting spent the remaining two from the second batch. The bench asked for another choice. Picking the first batch and using the kit produced a quality 85 processed pelt, leaving two. The panel fit 1366 × 768 and 1920 × 1080. Selection is temporary. Inventory and learned fitting keep their existing save owners.

The [workshop](../src/gear_workshop_domain.js) rechecks the selected key when spending. The [planner](../src/material_apprentice.js) and [panel](../src/gear_workshop_panel.js) share cost and quality rules. ITM24, AR1–AR16, UR70–UR75 and AD43 informed this change. The two focused suites passed 19 tests including short, vanished and wrong-treatment lots. Build, architecture and rules checks passed. [Local browser log](../.local/main-game-1213/play.log) and [fresh entry](../.local/main-game-1213/fresh.log).

**December 13 follow-up.** The bench shows incoming pelt quality when known. Equal treatment, quantity and minute can hide different inputs. The same-minute test distinguishes 60 and 120 and leaves ungraded stock unlabeled. The [browser replay](../.local/quality-followup-1213/play.log) checked selection, spending and fitting at desktop widths with a disposable inventory. Fresh supply acquisition remains open.

**December 13 harvest correction.** [Wolf rat loot](../src/enemies.js) defers pelts to harvest. Every specimen produces its own key. Three kills could never satisfy the original one-stack check. Preparation still prefers an existing full stack, then uses separate pelts with matching quality, completeness and origin. It records every parent and rechecks the exact debits. The native test covers smoking, oiling, mixed quality and replacing a pelt after review.

The [Chrome replay](../.local/quality-followup-1213/six.log) supplied six separate harvest outputs and three logs in a disposable Village save. It smoked two batches, made a kit, demonstrated fitting, cut a lining and reloaded the exact remaining three-parent lot with two pieces. Both desktop widths fit. All 61 focused tests, build, architecture and rules checks passed. The [replay script](../.local/quality-followup-1213/six.mjs) starts after acquisition. A fresh playthrough through the elder, old craftsman, woodcutting and field harvest remains unverified. The static Village drop-rate index alone cannot establish the live harvest route.

**Next comparison.** P1.2 starts at the material boundary. The bench still recognizes rat pelts and two treatments. Test an unlisted compatible hide against one that fails for a physical reason. Check how an ordinary player earns the supplies before extending repeat work.

**Alternate replay.** A second [fixture check](../.local/main-game-1213/oil.log) started with one smoked pelt and three oiled. Demonstrating with one smoked pelt was disabled with the two-piece cost. Switching to oil kept the smoked pelt, made an 80-quality kit, trained fitting and produced a 95-quality lining. Both replays used disposable browser storage.

## P1.2 · Binding trial, December 13

The [binding planner](../src/hide_binding.js) reads existing catalogue values. Codex tuning defaults for the Village are 320 fiber and at most 30 stiffness. Thinning removes 60 fiber and 15 stiffness. One strip stays on the bench for reinforcement, with the source key retained. The next strip goes to waste if the rack is full. Fit is deterministic for known catalogue materials. The player sees both numbers, costs, the previous result and reasons before spending. The planner leaves hides without measured properties out of the trial. The existing three-pelt preparation route stays available.

**Browser, fixture assisted.** Gear workshop → Local repairer → Try a different binding. A whole wolf pelt gave a quality 75 kit. Village actions → Books, earned rest and leatherwork → inspect vest → salvage used it for three pieces of leather and five coins. Whole boar hide failed the bend test. Thinning it made a quality 70 kit. After reload and file transfer the retained strip made a rat pelt usable and was spent once. No new save domain. Absent actor facts mean no prior kit and no strip. Older treatment records still use their original keys.

The [fresh route](../src/data/dialogues.js) includes the elder's cleared-field reward for access to the craftsman. The [existing scripted route](../scripts/headless/village_route.mjs) grants access in setup. [Wolf and boar drops](../src/enemies.js) exist. The trial used frontier-hunt-ready with added stock and a vest, so it does not establish fresh earning time or drop balance. The first browser walk found internal inventory keys on vest controls. The follow-up replaced those labels with vest number, condition, kit quality and named outputs.

Bundle `f82cc3c2c298` [replay](../.local/binding-1213/check/play.log) passed on a fresh local origin after clamping the displayed stiffness at zero. Build, 39 focused tests, architecture and rules passed. ITM24, MR1–MR36, AR1–AR16, AD43, UR70–UR75. No installed or human acceptance claim.

## P1.3 · Remembered bindings, December 13

[Methods](../src/binding_methods.js) remember one named instruction per practiced cut. A character can rename it, keep the original inventory key, switch the saved source to the latest successful lot or explicitly review another material. Repeats respect favorites. The existing practice facts begin empty for earlier lives. Village tuning grants one minute off that cut after three successes and a second after six. These are task-specific practice gains. They do not inflate the global Crafting stat.

Bundle `38a60da41ee4` [Chrome replay](../.local/binding-1213/learn/proof.log) started with the P1.2 fixture plus two graded rat lots. Winter wraps used the original wolf pelt even with boar selected. After three completions it took four minutes. After renaming and opting into substitution, stiff boar hide was refused. Field wraps and the time saving survived reload, Export and Import. A different saved cut then used a chosen 90% lot in place of a 60% lot. Both remained separately counted. 40 focused tests, build, architecture and rules passed. No cross-world method transfer tested.
