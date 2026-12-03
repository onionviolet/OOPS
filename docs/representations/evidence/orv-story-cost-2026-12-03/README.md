# A paid memory and an earned Story

From the Village, open **Capability runs → Omniscient Reader · The weight of a Story**. This is a separate later-book visit. [Chungmuro’s remembered route and paid contract](../orv-chungmuro-2026-12-03/README.md) are available on their own card.

| Palette row | What plays | Supplied English edition |
| --- | --- | --- |
| **NC15 and NC28 · Actual Probability expenditure** | Accept the Slumbering Lady of Fine Brocade’s offer to show her memory. She uses her own allocated Probability and pays from her own coin purse. Dokja sees Min Jiwon name Yoo Joonghyuk and keeps an account attributed to Brocade. Hyunsung lacks that account. | ch156 b16–26 shows the offer and the memory in Dokja’s head, and states that showing it costs both Probability and coins. The amounts are unspecified. The visit represents each as one earmarked contribution. Both must be available to settle this display. |
| **NC15 · Earned Story and later use** | Resist Tentacio while his Story restrains Hyunsung, pay for the Dark Castle stat cap, and defeat Tentacio with the prepared Electrification. Claim the historical-grade Bug Slaughter from its holder. Later in the Demon Realm, Bookmark fails in Dokja’s weakened body, but he can use the Story against lower-status nobles. They give way and the survivors retreat. The body forces the effect to end, and Dokja retains the earned Story. | ch156 b59–89 and b98–126 shows the restraint, Dokja’s resistance, the 116,400-coin stat settlement and the Bookmark preparations. ch157 b2–25 shows the victory, magic exhaustion, 30,000-coin prize and claim. ch210 b15–28 and b71–104 shows the weak body, skill failure, Story use against less powerful nobles, retreat and forced termination. |

The source is singNsong’s local English illustrated EPUB, SHA-256 24cf71786db0c6e91a5ec12a1047a993a25c6bf4d5a72deb0ee2c417436655bf. The chapter members are OEBPS/OEBPS/chap_00156.xhtml, chap_00157.xhtml and chap_00210.xhtml. Block numbers include the heading. The selected edition says **Probability**, with translation provenance unresolved.

The visit’s 120,000-coin starting balance is authored. The paid display has its own scene-specific allocation and actual purse debit, so it neither needs nor reduces Dokja’s personal balance. The Story has its own stable holder and produces temporary pressure on a specified lower-status target. The encounter abstracts the combat into short decisions and omits the separate Silla bounty, Death Scream, and later fighting details. A general Probability exchange rate, other sponsor permission rules and longer-term Story advancement remain open.

## Verification

- The browser passed Save, reload, Export and literal file Import after Brocade’s expenditure, while Bug Slaughter was active and after it ended. Dokja’s attributed memory and Story persisted. The survivors’ move to the Factory remained settled. The ordinary Village life and its Reports stayed independent. [Browser receipt](proof.json)
- At 1536 × 864, the visit fit horizontally at measured 14 and 21 px text. The Story activation worked at 21 px. The replay reported zero page errors.
- All 28 focused tests passed. Generated registration, architecture and rules passed, with 12 rules warnings in untouched files.

Run a rebuilt game on two distinct test origins through the browser controls.

~~~sh
BUILD_OUT="$PWD/.local/orv-story-cost-1203/game" npm run build
node tests/orv_story_cost_browser.mjs
~~~
