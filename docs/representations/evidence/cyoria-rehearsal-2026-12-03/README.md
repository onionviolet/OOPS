# Cyoria one-restart rehearsal

From a new Village life, follow the elder conversation, read the Cyoria
chart, then choose **Begin a one-restart rehearsal as Zorian** in Notebook >
Here > Mother of Learning. The neighboring ordinary Zorian choice keeps its
existing month cycle. The rehearsal spends one restart either when the month
ends or when an early death actually produces a new run. Elapsed time leaves the reserve intact until a restart settles. On the final run, the next ending keeps the save
in place. Connection can resume the earlier Village life.

## Source and fit

- **SM11.** The local Mother of Learning edition (SHA-256
  `e53f95695730fd58b70c9676f03cd2ee457521c60210515cea38c1a514aa2fcf`), chapter 55,
  paragraphs 91–103, establishes that each iteration spends the same power
  even when ended early. The reported 52 is the balance at that scene. The
  opening rehearsal’s one restart is an authored scenario rule. The variant
  uses the existing month calendar, scoped restoration, memory carriers and
  previous-life connection. The offer explains the rehearsal terms before entry. [Census](../../../audits/LITRPG_SYSTEM_CENSUS_2026-11-27.md#sm11--finite-restart-budget)
- **SM9 remains open.** The local English book 11 of He Who Fights with
  Monsters shows three essences and the resulting confluence in
  `OEBPS/part0084.xhtml`, paragraph 126, and describes one potential
  confluence per combination in `OEBPS/part0090.xhtml`, paragraph 98.
  Gu fusion expends its components and skill evolution combines skills.
  SM9 still needs a playable essence-bonding owner that retains the
  component bonds and offers an alternate source set.

## Playback

The opening offer was usable at 1920×1080 and at 1536×864 with 14 and 21 px
text. A new Zorian could not use the remembered-lecture drill. Taking the
lecture and waiting for the first month boundary spent the single restart,
reset the class completion and retained its memory. The player then used
the remembered drill. The final month ended with that drill still recorded
and no third run. Save, reload and literal Export/Import retained the
opening of the final run and the exhausted rehearsal. The same connection
resumed the earlier Village life with its time, cash and carried items
intact. The exhausted Cyoria save stays in that connection’s paused life
with its drill and closing timestamp. [Results](proof.json)

The browser used two named clock-only boundary jumps from points earned
in play. Browser verification used the date trigger. Focused tests exercised
both death and date, early date refusal, and the ordinary start with the
budget field absent. [Save compatibility](../../../SAVES.md#6c-zorian-month-loop-2026-11-03-proposal-under-ad32-g7g8g13)

The action definitions and their effects remained identical to baseline.
The active budget and optional closing timestamp belong to the Cyoria save
slice. Entry stages the actual pre-entry Village snapshot and the fresh Cyoria anchor in one save. The continuation transaction writes any later restart or closure before reload. Installed-app acceptance remains open.

Reproduce with `npm run build` and
`node tests/mol_rehearsal_browser.mjs . .local/cyoria-rehearsal`.
