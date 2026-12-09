# Decision sheet: open items with a visible side (2026-12-05)

Pictures for four open questions, with one recommendation each. All shots come from the
built game at 1920x1080 on the KJ3BN and KJ3BP checkpoints. Files marked `MOCK` are HTML
injected into the live page for the picture only; nothing in the game changed. The images
are in `.local/decision-sheet-1205/` (gitignored), and the capture script sits beside them.
Nothing here is decided until Weibao picks.

**2026-12-08:** he accepted the [provenance review](PROVENANCE_REVIEW_2026-12-08.md)'s defaults ("accept all the defaults", [USER_VISION](../USER_VISION.md#provenance-decisions-d1-to-d7-2026-12-08)), which drop G9 and G11. Each item below runs on its recommendation and no longer waits for his pick; his later answer still overrides.

## UR142: names for undiscovered Journal tabs

- A, now: `???????` (`UR142-A-now-question-marks.png`, tab-row crop `-tabs.png`)
- B: "Not yet found" (`UR142-B-MOCK-not-yet-found.png`)
- C: a single dot (`UR142-C-MOCK-dot.png`)
- D: the world's own words, "Unmet creatures" and "Unread books" (`UR142-D-MOCK-world-words.png`)

**Recommendation: keep A.** On 2026-11-10 you said the Proto23 `???????` is fine, and
the tab already gives its reason on focus. D is the best fit for UR142's dial, but it
says outright what the tab holds, which spends some of the mystery. B is a full phrase
repeated twice in a row. C reads as broken.

## O4: Knows-list pins

- A, now: day shelves and the find bar (`O4-A-now-day-shelves.png`)
- B: a Pinned shelf and a "Since you last looked" shelf above the days, with a Pin button on every row (`O4-B-MOCK-pins-and-since-last-look.png`)

**Recommendation: not yet.** B shows the cost. Every row repeats once more, the newest
notes appear under both "Since you last looked" and "Today", and a button sits on every
line. Pins also add saved state. Day shelves and search shipped today, so wait until a
play session shows a note you could not find again.

## Q1: the P073 zombie, fight or told

- A: a fight, using the tempo fight card as it reads today (the back-lane knifeman, `Q1-A-fight-screen-as-today.png`)
- B: told, using the episode card as it reads today (the KJ3BP end state, `Q1-B-told-scene-as-today.png`)

**Recommendation: B now, A later.** A fight needs an act-launched encounter seam and
the Clown agility row, and the tempo card only offers generic stance and yield choices.
Nothing in it would read as Klein against a corpse. Told text can ship this week and
moves him out of the house. Make it a fight once the encounter seam exists.

## Klein shut in Maynard house

- A, now: Journeys holds only canon steps from later chapters, and Places lists no
  other place (`CARRIAGE-A-now-shut-in.png`)
- B: a "Leave" block with one move, "Take the carriage home to Daffodil Street · 40 min"
  (`CARRIAGE-B-MOCK-carriage-home.png`)

**Recommendation: B, as a stand-in that P073 replaces.** Today the player has no way
out except a 6-hour gate shift. B is one place edge and one move. It would skip the
canon beat if P073 has not landed, so retire it the day P073 lands.

## Found while capturing (not decisions)

- The centre Journal, opened from the bottom bar, shows no tab row. The docked Journal
  on Here shows it. Fixed and pushed in `b6bf36aeb`: a rule meant for the companion
  beside the actions hid the row.
- The KJ3BP place acts in Things at hand start lowercase and drop their articles, for
  example "inspect corpse under sheet with Tolle at this place." This is private pack
  text, so the fix belongs in the errata builder.

## Style check after "does OOPS lose its prior style?" (added 2026-12-05 evening)

Like-for-like pictures are in `.local/impeccable-compare-2026-12-05/`. The same KJ3BN save
and the same steps were captured on the build before the Impeccable lane (`075267845`) and
on the current build: `before-1-day-view` against `after-1-day-view`, `before-2-journal`
against `after-2-journal`, and `before-3-knows-list` against `after-3-knows-list`.

- **Sectioning and columns did not change.** The earlier "after" Knows shot was taken at
  Moretti flat, where the Here column (Desk, Wall lamp, Gas meter) takes a column. The
  "before" shot was at the duty room, so the two did not compare like for like.
- **One look change was real: the 72-character Knows rows.** They left the right half of
  the full-width Journal empty. They are reverted to full-width rows. A centred 72ch column
  can come back as a picture option if you want it.
- The first old-build capture rendered in a system font because the bitmap face is a
  private, gitignored file. That is fixed by linking it in, and the before shots now use
  the real font.

### Reports seam: the line still clips under the buttons

`before-reports.png` and `after-reports-pushed.png` show the problem: the log scrolls
right up to the digest buttons, and its top line is cut. The pushed fade softens the cut
but does not remove it. `MOCK-reports-colours-and-seam.png` shows the fix: a small
"Earlier reports" head row starts the log as its own section, and the log settles on
whole lines (measured: top line cut 0 px, last line fully shown).
**Recommendation: ship it.** The head row adds a row to the layout, so it waits for your yes.

### Reports colours: one per kind

Same picture. Each filter button and the left rule of its lines use one colour from the
existing log palette (`--log-*` tokens):
- Growth: lilac
- Events: grey-blue
- Crafting: apricot
- Combat: rose
- Loot: straw
- Ready: green
- Story: cyan
- World: slate

Text contrast on the panel ranges from 7.8:1 (Events) to 13.2:1 (Loot).

The catch: lines restored from a save (`report-earlier`) keep no kind, so only lines made
in this session get a colour. Colouring restored history means saving each line's kind,
a persistence change that needs your decision.
**Recommendation: ship the chip and new-line colours now; save the kind later only if you want old lines coloured.**

### Known and Guessed marks

`MOCK-knows-known-guessed-marks.png`: known notes get a solid grey-blue rule, guessed ones
a dashed apricot rule, and open ones a dotted rose rule. The "Known:" and "Guessed:" words
stay. **Recommendation: ship.**

### More in the same spirit (proposals only, not built)

- Heading and accent blue measures 4.37:1, just under 4.5:1. Lighten that one token a step.
- "Things here" lists bare nouns (Desk, Wall lamp, Gas meter). Name what each one does, or fold the panel away when nothing does.
- Gold is used both for warnings ("Back rent stays owed") and for links ("Draw the weekly pay"). Give one of them a different treatment.
