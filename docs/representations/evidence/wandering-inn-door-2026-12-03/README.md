# Wandering Inn door play receipt

NC17 and NC30 share one evening from the original web serial, volume 3, chapter 3.33. Erin is the innkeeper outside Liscor. Octavia keeps a potion shop in Celum, and the door connects these two places. Erin's repeated crossings use the door's mana and leave her in Celum when it runs out. Opening it there reveals a wall. Moore and the other mages on the inn side pool their power to reestablish the passage. Lyonette handles supper at the inn, and Octavia offers potion samples during the gathering. [The Wandering Inn, 3.33](https://wanderinginn.com/2017/11/28/3-33/)

The game starts with three crossings and restores two after a two-minute wait. Those quantities and the wait are authored for this evening. The playable errand, in which Erin accepts a sample from Octavia and hands it to Lyonette for the mages, is also authored. The chapter supports the role, rooms, depleted passage and pooled restoration. The route models one bounded opening and recovery, with no inferred mana rate for other doors or travellers.

## Rebuilt browser play

- Started Erin through the regular Beginning menu. The game moved her to Stitchworks, back to the inn, then left her in Celum after the last crossing. Both return actions were unavailable while the door was empty. Checking the frame recorded what Erin could see.
- Picked up one potion sample. Stock moved from Octavia to Erin and stayed with Erin throughout the outage. Handing it over in the inn transferred that same unit to Lyonette and removed the delivery action.
- Saved and reloaded with the restoration pending. Exported the save and imported it on a clean origin. Cancelling the pending wait preserved Moore's contribution. Completing the retry spent it once, restored the door, and allowed the crossing home. Saved and reloaded the delivered state and exported and imported it again to verify the final custody and door charge.
- Checked the stranded state at 1920 × 1080 with 14 px text and the delivered state at 1536 × 864 with 21 px text. The browser logged zero page errors.

[Machine receipt](proof.json) · [Stranded in Celum](stranded-1920.png) · [Sample delivered](delivered-1536.png)

The bundle was built from the isolated `codex/inn-door-1203` candidate based on `57924d9a`. Its JavaScript SHA-256 is in the machine receipt. The same build can be exercised with `BUILD_OUT=.local/inn-door/game npm run build` and `node tests/wandering_inn_door_browser.mjs`. The focused run passed 21 tests. It included a check that moving Moore away while the wait is pending prevents restoration and preserves his contribution. The route uses existing native locations, custodian stock, facts, knowledge and pending actions. Existing starts and saves require no migration. Browser play is verified. Installed-app acceptance is pending.
