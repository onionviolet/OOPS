# KJ3BO mechanism audit: ch172 P001 to ch173 P075 (the Maynard case)

Date: 2026-12-05. Read-only audit (AD48: mechanisms first as small seams with tests; episode acts are data). Beats come from the ch172 and ch173 rows of [LOTM_KJ3BK_NEXT_SOURCE_WINDOW](LOTM_KJ3BK_NEXT_SOURCE_WINDOW_2026-12-05.md). Read: AGENTS.md, AD48, AREA_GUIDE (Fights, World packs), the files below, and the KJ3BM checkpoint plus KJ3BN candidate cast for holdings. Checked from source, not run. A game-state count of Klein's powder is still owed (see F2).

## 1. Beat coverage

| Beat | Existing seam | Status | Episode act would call |
|---|---|---|---|
| Sunday call, carriage with Tolle | `wageRateEffects` already landed (book_world_lotm_wage.js:92); KJ3BN acts use journeys and `moves` | Covered | Plain place acts, minutes, `police-rank` fact |
| Two-silver-star rank, uniform | KJ3BN `police-rank` world fact (rank stays knowledge, wage.js:8-14) | Covered | `fact` effect |
| Autopsy decay windows (15 min, hour, month) | Notes carry `.at`; ritual.js:77 reads one fixed window by hand | Partial (as text: covered) | `know(...)` row; a real timed gate is not available (F5) |
| Mediumship ritual, dream, sketch | `beDivMethodRequires('dream-divination',{real:true})` (book_world_lotm_divination_method.js:19); Seer cost `beSeerUse` (be_seer.js:54); KJ3BC pendulum act pattern (kj3bc build-episode.mjs:85-90) | Covered if Klein has learned the method; unverified | Act with `requires` method + `costs:[beSeerUse()]`, `effects` fact `maynard.dream-seen`, knowledge for the sketch, an item or knowledge row for the sketch |
| Zombie rises | None for a corpse state | Missing as mechanism, covered as fact | `fact` `maynard.risen` set by the ritual act |
| Dodge with Clown agility, cane strike | Fight: `registerTempoOpener` (book_world_lotm_fight.js:82), spec at :66; Clown note "no ability row yet" (book_world_lotm_be_clown.js:12) | Missing for this scene | See S2; else text act |
| Requiem charm, Hermes incantation | No Requiem item in src (only text in craft/loan notes). Slumber has item `book.lotm.slumber_charm` (lotm_craft_rows.js:270) and loan/response custody (lotm_charm_loan.js:10-16, lotm_charm_response.js:68-79) | Missing (Requiem), partial (Slumber) | S1 |
| Zombie rises again, grabs left pocket | Whistle holder fact (KJ3BM); `copperWhistleItem` (lotm_copper_whistle.js:9) | Covered as fact | `fact` `whistle.pocket-targeted` |
| Second charm (Slumber) | `item` cost `{type:'item',key:...,amount:-1,breakCustody}` as in the response throw | Partial (Klein's held stock unverified, F1) | S1 spend act |
| Purification altar, Holy Night Powder, Evernight | Item `book.lotm.sirius_scene_holy_night_powder` (book_world_lotm_content.js:88); craft row (lotm_craft_rows.js:321); KJ3AT precedent spends it with `item` amount -1; ritual.js grades are previews with "nothing consumed" (ritual.js:5) | Partial (F2) | Act with `costs:[item powder -1]`; Evernight components as fact or text |
| Divination: corpse will not rise | Pendulum act pattern; `lotm_divination_rows.js` rows are zh-pinned scene rows (:12 onward), not for new beats | Covered as act | Act with `costs:[beSeerUse()]`, fact `maynard.quiet` |
| Penny divination: whistle caused it | Same act pattern; `copperWhistleItem` description holds only what Klein knows (whistle.js:3-4) | Covered | Act, inference knowledge row, fact `whistle.keep-from-cemeteries` |
| Sketch to Tolle, cane strike explained | Items or knowledge; KJ3BN handover patterns | Covered | `know` + participant act |

## Findings

- F1: Klein's Requiem charm is only a scalar text fact, `field-charms: Slumber and Requiem carried, unused` (set in the KJ3BB act). It is not an item. No Requiem item exists in src. Slumber has a real item and custody. Whether the item row `book.lotm.slumber_charm` is in Klein's stock at ch172 is not shown by the fixtures I could read (the KJ3BM checkpoint predates the whistle and lists availabilities, not counts).
- F2: Holy Night Powder is an item, granted in KJ3AT (ch104) and spent with an item cost at ch105. The ch136 wall used a separate scalar `kj3bc.wall-powder` (value 0 and "spent" in the checkpoint). Net item stock at ch172 is probably zero. Unverified; owed: a game-state read before authoring.
- F3: A fight cannot be opened from an act. `tempo_fight_domain.js:179` starts an opener from a panel request with `openerId`; no act effect type begins one. The only LOTM openers are proof fights (robber, revolver rounds).
- F4: Only a command's top-level `requires.reason` reaches the player, so every new gate needs one whole-condition reason.
- F5: I found no pure "note younger than N minutes" rule reader in a bounded search; ritual.js:77 hand-codes one case (`rit.feeling`).

## 2. New seams, ranked by what blocks the episode

1. **S1 `lotm_charm_requiem.js`: Requiem charm item and use.** Touch: new file (item row, one grant and one use helper with `item` -1 cost and custody-free semantics), `book_world_lotm_content.js` item list, a test, AREA_GUIDE row. Consumer: act "calm the zombie". Failure a test must catch: using the charm twice from one unit (stock goes to -1 or the second use is allowed after a save and reload). Persistence: additive item only. Compatibility decision: no migration; saves with the scalar fact are not rewritten, and the episode act grants one item gated on that fact plus a `book.lotm.requiem.reconciled` fact so a replay cannot grant twice. Rejected: reusing the Slumber charm item for both (loses canon distinction); rewriting old saves (breaks "old saves disposable" only as a nicety, not needed).
2. **S2 act-launched encounter (defer unless a live fight is wanted).** Touch: `lotm_act_engine.js` effect type or place-act field naming an opener id, `tempo_starters.js`, a new opener `lotm.maynard.zombie`, Clown agility ability row on the Clown source (the owed follow-up). Consumer: the zombie act. Failure: the fight opens, the player quits or the session is saved mid-fight, and the act chain either re-fires the fight or skips to its after-state. Persistence: tempo battle is saved (TEMPO_SCHEMA 7); linking an act to a session is an additive optional field, decision needed (compatible if absent). Rejected: reuse of `lotm.proof.street` (robber, rounds, cannot die; wrong stakes and wrong tone); making a corpse a cast person.
3. **S3 note-freshness rule reader (optional, pure).** `fresh(noteKey, minutes)` rule helper in `book_world_lotm_kit.js`, no state. Consumer: the autopsy window gate. Failure: a note read exactly at the boundary (15 minutes) or after a rewind. Persistence: none. Rejected: a timer or counter fact (ECX6 style duplicate state).

## 3. What needs no new mechanism, and what is honestly weak

Plain fact and knowledge acts, with no new code: rank and uniform, the carriage, the autopsy notes, the dream, the sketch, the divination acts (pendulum pattern), the whistle suspicion, the handover, and the powder altar (item cost on the existing powder item, if F2 shows stock; otherwise a one-line buy or craft act first).

Weak points: the zombie fight told as fact acts is exactly "a fight told as text", a known weakness. The fight seam cannot carry it today (F3, no Clown row, no non-lethal "calm" move, no charm-as-move). The dodge and cane strike can be told truthfully as text acts that set facts (`dodged`, `cane-struck`), but the player makes no choice and the Clown speed is flavour. The ritual, rise, calm, rise-again chain is ordered, scripted state, which acts can carry with `requires` on the previous fact.

## 4. Open questions for Weibao

1. Q1: Should the zombie be a playable fight (needs S2 and the Clown row, a separate lane) or a text-told sequence with S1 only for now? I lean text now, fight later.
2. Q2: Is Requiem to be a real held item for Klein (S1), or is "carried, unused" fact enough since the charm is spent in one beat?
3. Q3: Do you want the 15-minute, one-hour and one-month autopsy windows to gate anything (S3), or stay as Klein's knowledge text?

**Stock read (coordinator, Dec 5).** The KJ3BM late-rent final checkpoint's `inventories.person.main_character` holds no Requiem charm, no Slumber charm and no Holy Night Powder. Its book items are the Sirius portrait, the Sirius-scene Drago powder and dried chamomile, the library card, the remaining papers and Henry's Friday receipt. So the charm throws and the altar have nothing to consume today. An episode either grants and spends them in the same window or waits for S1.

**Correction (coordinator, Dec 5): S1 is not needed.** The official English "Requiem charm" is the game's triangular silver Soothing charm: `src/lotm_silver_charms.js:33` (variant, condition `book.lotm.charm-soothing`) and the craft row at `src/lotm_craft_rows.js:286` (triangular, icy-blue flame, calms spirits). The Slumber charm is the rectangular variant beside it. Both are made through craft rows and burn when thrown, which also settles the reading note's "spent UNCERTAIN" for the game: a thrown charm is consumed. What is missing is stock. Klein holds neither charm at the end of KJ3BM, although the KJ3BB fact says both are carried. The grant path is open: a content act that reads that fact and grants the two items is plain content, while a load-time reconcile would be a persistence change. Holy Night Powder has the same zero-stock gap, and a making row (`lotm.craft.holy-night-powder`) already exists. KJ3BO waits on Q1 (playable fight or text), because a text-told zombie fight is the same shape as the fact-only Clown that was held earlier.

**Source check (coordinator, Dec 5).** The Requiem match is confirmed against the source, not only shape and effect. The Soothing charm craft row cites zh ch127 p27 and p30. In the official English, ch127 P029 names the three charms Klein can make: Slumber, Requiem (it soothes ghosts, souls and zombies, and partly handles vengeful and evil spirits) and Dream. ch173 P012 to P013 then shows the triangular plate as the Requiem charm. The game's descriptive name "Soothing charm" is that charm.
