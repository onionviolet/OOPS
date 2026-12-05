# Journal Knows: the long list (2026-12-05)

Design-framing note. Proposals only; nothing here is accepted or built. Rules read: KNW26 (the record must stay usable as it grows), KNW5, UR74, AD56. Code read: `src/knowledge_home.js`, `src/knowledge_view.js`, `tests/knowledge_view.test.js`. Counts come from the run4-late-rent checkpoint (`expansion.simulation.knowledge.player`).

## 1. What the list is today

- Renderer: `src/knowledge_home.js:33-117`. The `#journal_show_knows` tab (line 23) has three modes, Cases (default), List, Board.
- List mode (`knowledge_home.js:98-109`) writes one `<li>` per note, grouped by certainty (`knowsGroups`, `knowledge_view.js:109`), with no cap and no collapse. Line text is `knowsLine` (`knowledge_view.js:118`).
- Cases mode, the default, is not safe either. `knowsCases` (`knowledge_view.js:81`) puts every note that is not in an inference or divination chain into one "Other things you know" case. In the checkpoint that is about 3,500 of 3,510 notes (only 12 are chain notes).
- Count: 3,510 notes. Stages: seen 3,422, interpreted 65, understood 23. Basis kinds: observation 3,134, instruction 187, inference 165, recollection 18, none 6.
- Note shape: key `{stage, value, at, cause, basis?}`. Basis fields seen: kind, attributedTo, situationId, provenance (emergent 1,082 of 1,207 stamped), locator (124), date (18), and for divination queryId, targetId, method, status, evidence.
- Key shapes: `book.lotm.<episode>.<slug>` (74 episodes), `book.lotm.emergent.<n>` (1,082, no episode), `book.lotm.history.*` (18), `book.lotm.cast.place.known.*`, `inference.*`, `divination.*`.
- Metadata that can group, order or filter:
  - `at` (minutes). Present on nearly all notes; 40 distinct days; the busiest day holds 365 notes.
  - Episode prefix of the key.
  - Certainty and stage.
  - Basis kind and `provenance` (canon or emergent).
  - `row.caseId`, `evidence` links.
- Metadata that does not help: `situationId` (3,504 of 3,510 share one value), so place is useless here. Person is not on a note. Only cast keys carry an id, and those are few.

## 2. Options

**O1. Day shelves.** The list becomes shelves headed "Today", "Yesterday", "N days ago", each collapsed except the newest two, each showing its first 50 rows with "Show 315 more". Reads like a diary: you find a thing by when you learned it. Cost: small, a pure grouping over `row.at` plus open/closed state held in memory (the `boardForms` pattern). Persisted state: none.

**O2. Source shelves.** Group by episode prefix with a label from a host-supplied label map (the `labels` option `knowsCases` already takes). Emergent notes get a shelf per day. Reads like a library by chapter. Cost: medium, since 74 episode labels need an owner and a fallback from the slug, and book-specific. Persisted state: none.

**O3. Find bar.** A text box plus chips (Known, Guessed, Open, Saw, Read, Told, Worked out) over a flat list capped at 100 rows with a match count. Reads like search first, browse second. Cost: medium. It needs a debounce and a stable cap, and the match is a plain substring over `row.text`. Persisted state: none, the filter is view state.

**O4. Pins and a cursor (unusual).** Open on "Since you last looked" (rows newer than a stored cursor), plus a Pinned shelf the player fills, and everything else folded into one line of counts. Reads like a working desk, not an archive. Cost: highest, as it adds pin buttons, a cursor and migration. Persisted state: yes, `journal.knowsCursor` and `journal.pins` (keys). Compatibility decision needed: old saves load with cursor 0 (everything new) and no pins. Old saves are disposable per standing direction, so a plain default with no migration is enough. This is an explicit decision for Weibao, not an assumption.

## 3. Recommendation

Do O1 first, then add O3's text box on top of it. This follows KNW26's "by day" and "search". `at` is the one dimension present on every note, no state is saved, and it fixes both List and the Cases "Other" bucket. Cost, stated once: a long single day still needs the 50-row cap, and the player must expand older days to find old notes until O3 lands.

Rejected: O2 waits on episode labels and does nothing for the 1,082 unlabelled emergent notes. O4 adds saved state for a problem that day shelves and search may already solve. A flat filter-only O3 alone would still open on a wall of 3,500 rows.

## 4. Smallest first slice

- Add `knowsByDay(rows, {clock, open = 2, cap = 50})` to `src/knowledge_view.js`. It returns `[{id, label, rows, shown, hidden, open}]`, newest first, with a final "No date" shelf for rows with no finite `at`. Intent rows stay in their own group.
- `src/knowledge_home.js`: List mode and the "loose" case render shelves as `<details>` with a "Show N more" button.
- `tests/knowledge_view.test.js`: add the cases below, using the existing fixture plus generated rows.

One failure a test must catch: the cap silently loses notes. With 120 rows on one day, sum of `shown` plus `hidden` across shelves must equal `rows.length`, and a row with no `at` must land in "No date" rather than vanish or throw. A second assertion should confirm the sealed-truth surfaces test still passes.

Unit test only. Rebuilt browser proof on a fresh origin, as AD43 requires, is still owed after the home change.
