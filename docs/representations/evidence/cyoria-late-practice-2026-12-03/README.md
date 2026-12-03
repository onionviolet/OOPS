# Cyoria later practice

From a new Village life, speak with the elder and read the Cyoria chart in
Notebook > Here > Mother of Learning. Choose **Begin Cyoria’s later practice
as Zorian**. The optional branch gives Zorian enough supplies and instruction
to try later techniques in the existing Cyoria spaces. It books the previous
Village life and the new practice opening in the same save.

## NC11 · Simulacra and shared mana

Chapter 62, paragraphs 145–159, supports autonomous ectoplasmic bodies drawing
from the original’s reserve. The proposal gives the player five practice mana.
Casting two copies spends one. Sending the Library copy and Workshop copy costs
two each, immediately. Both workers hold their own bodies and overlapping
jobs at different locations. The original cannot fund another check after
dispatching both. The existing magic-missile reserve stays at eight. This
exercise uses fixed assignments. Independent refusal, deterioration and later
coordination methods remain open.

## NC22 · Discoveries and report delivery

Chapter 63, paragraphs 8–18 and 161–181, distinguishes what a copy experiences
from what it communicates. This practice has no relay installed. An ongoing
remote assignment cannot be reported face-to-face. A returned copy can brief
Zorian, who receives a record attributed to that worker. Dismissing the other
worker before listening leaves its separate observation private. At the next
month Zorian remembers the delivered report, credited in the recollection’s
wording. The two worker bodies and their private findings are absent.

## NC12 · Black Room and month refresh

Chapter 50, paragraphs 74–84, explains enclosure and advance provision.
Chapter 59, paragraphs 70–80, states the exterior-day to interior-month ratio
and limits on outside contacts. Chapters 61, paragraphs 130–137, and 62,
paragraphs 2–18, show stocked supplies and crystal recovery in an isolated
room. The authored session uses one hour outside and thirty hours inside.
The seal spends a prepaid facility booking, food, notes and a separate crystal
at entry. At completion the notes record the practice and the crystal restores
two units of practice mana. Outside travel is unavailable while sealed. A
missing kit blocks admission. The next month refreshes the booking and its
supply allotment while Zorian remembers the session. This uses the workshop
as the chamber admission point. Independent movement inside a mapped chamber,
variable volume and newer emergency shutdown controls remain open.

## Verification

The browser entered both the later practice and the ordinary Zorian option
through their public controls. The ordinary seat had no practice reserve or
copy action. The later branch was played at 1920×1080. The offer also appeared
at 1536×864 with 14 and 21 px text. The sealed job at fifteen outside minutes
and the settled hour both survived Save, reload and literal Export/Import.
A clock-only fixture from the earned state skipped the idle weeks to the
native month boundary. [Results](proof.json) · [Later practice offer](offer-1920.jpg) · [Copy report](copy-report-1920.jpg) · [Sealed room clocks](sealed-room-1920.jpg)

The source spot checks used the local Mother of Learning edition with SHA-256
`e53f95695730fd58b70c9676f03cd2ee457521c60210515cea38c1a514aa2fcf`.
Scene assignments, costs and the short practice booking are authored. Raw
source prose remains in the local edition. [Source qualification](../../../gm/dispatch/refinement-audits-2026-10-31/MOL_DND_LORE_EXCEPTION_REVIEW.md)

Existing and ordinary saves omit the optional `motherOfLearning.latePractice`
flag. The branch uses registered simulation actors and the existing energy,
knowledge, job and inventory stores. The exact Cyoria validator accepts the
new flag and rejects a detached copy or reserve. Older builds refuse the
new practice record. Director review and installed-app verification remain
open.

Reproduce with `npm run build` and
`node tests/mol_late_practice_browser.mjs . .local/mol-late-practice`.
