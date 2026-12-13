# Three Fronts visits, December 13

Forge R8 and E5. Open Menu → settings → Three Fronts in Forge. Choose a
starter once for this life. Paste the ticket in desktop Forge under Play Mode
→ Three Fronts → Visiting deck. After six rounds choose Return result.
Paste the result into the same OOPS panel and choose Record result.
Cancel visit retires the current ticket and keeps the starter.

Implementation choices by Codex for an exhibition. One character owns one
Ferry Drift or Tinker Swarm starter. The ordered copy IDs and owner UUID
survive renames and repeated visits. The optional save domain is absent on
old saves and unused lives. A pending ticket freezes the visitor name for
that trip. A return consumes that pending ID, and writes a history row through
manual save. Blocked saves restore the prior state. No prizes or inventory
changes. This is local text exchange with consistency checks. The player
can edit text or restore an earlier backup. There is no global replay ledger.
If the starter lists change, migrate the original deck order and names first.

## Player check

Fresh Village life in background Chrome at 1366×768, local build on a fresh
origin. Renamed Hero to Nell, chose Tinker Swarm, copied a ticket and reloaded.
The ticket matched. Passed the text to Forge on Mac at 1024×720, played six
rounds against Slow Tide and read Return result. Nell won 2–1 on fronts with
36–40 Might. A renamed receipt failed. The matching receipt recorded one win.
Started another visit with identical copies and a new ID. The old receipt failed.
Cancelled, saved, exported, changed the character name, imported and recovered
Nell with one win at 1920×1080. No browser page errors.

After tightening deck type validation, rebuilt v0.6-d3c59699b7c1, reloaded
the imported history, then imported a pending fixture reconstructed from the
export. Ticket matched the played ticket. Repeated return, replay rejection
and cancellation. Exported history, owner, copies and ordinary inventories
matched the first export. Agent verified. Human review and installed builds
remain open. The working tree included unrelated combat changes. No tracked
bundle replaced. Evidence under .local/fronts. All 15 focused domain, save
and visit tests passed, as did check:arch and check:rules. Existing duplicate
key warnings and the private_packs glob warning remain.

## Android Forge return

OOPS now explains both Forge routes. The Android emulator received the original
Nell ticket through Android text sharing. After a forced restart and the same
six rounds, Forge copied a 706-byte result identical to the desktop receipt.
An emulator-only test activity pasted the text and passed it to the rebuilt
OOPS game in background desktop Chrome. Reopened the pending fixture in
v0.6-9701cd0e7e68 on a fresh origin at 1366×768. Matched its ticket with the
played one and chose Record result. After reload Nell had one 2–1 win at
36–40 Might. Exported again. The complete fronts_visits and inventories
objects matched the previous desktop export. This checks Android Forge with
desktop OOPS. Phone browser play and human review remain open. Captures and
logs stay under .local/fronts/android*. All 15 focused tests and both checks
passed again.
