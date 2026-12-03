# Arlmere washhouse staffing

Open **Homes → Choose a home beginning → Begin as Duke’s child at the family manor** on a fresh life, then open **Washhouse**. Both contracts use the household’s purse. You can also reach the washhouse through the existing provision-worker route to Arlmere.

## Source and working defaults

[Batch reading A3](../../../research/BATCH_READING_USE_2026-12-01.md#next-playable-checks) uses *Making Magic* 9, `chapter32.xhtml` ¶24–38 for assigning a willing worker to shared chores and recovering another person’s time. *By the Grace of the Gods* 17, `chapter15.xhtml` ¶30–43 supports the separate possibility that unsustained work regresses. Arlmere, Mara’s role here, the path, the washhouse and every term below are original game design.

The original working default gives Mara one three-day job for eight household coins. Tending the path improves it each day and frees Toma’s first half-hour for existing estate jobs. On delivery, Toma spends that half-hour sweeping the path. Standing water continues to deepen the ruts, and the washhouse closes on the second day from a fresh manor. Mara delivers four meat chunks and two logs from her stock to Iven at the end of day three. Rowan authorizes one wage from the estate purse. A usable washhouse lets the player take an eight-minute warm rinse that restores up to eight stamina.

The path starts with integrity 60, changes by 12 per day and closes below 40. It wears without attention, and hiring Mara to tend it can reopen a closed path. The retained state uses the manor’s existing condition and clock. Native simulation jobs own the cash and stock reservations, work intervals and final delivery. Early cancellation releases the reservations and leaves the path where the settled work got it. Toma finishes a sweep he already started. The existing provision office waits if Mara is already booked. Handling roof and path damage as one value would have made funding supplies change the player’s housing rights. A one-click roof-style repair would have missed the person and time this slice is about.

## Preflight

| Field | Scope |
|---|---|
| Reading and authority | A3 calls for one worker, two named household jobs and three days of matched native play. AD5, AD23, AD38, AD52 and the native home owner govern the design. |
| Player sentence and voice | “Mara takes the washhouse path for three days. Toma can take other work.” A blocked rinse says “The washhouse is closed. The path has washed out.” The existing manor voice names the worker who carries out a term, as in “Mara returns to Village”. |
| Ordinary route and exception | Rowan can book a job when Mara is available in Village. Insufficient funds or stock, outstanding work, and preexisting restrictions on paid help have specific refusals. |
| Mechanism and fit | Home condition and shelter staging, the household treasury and actor registries in [Homes](../../../AREA_GUIDE.md#homes), and the existing stamina host. No second clock or save slice. AR1–AR16, ACR6/7/10/11, PRF1–PRF8, AD36, AD43, PRS4/6/7, UR70–UR75 and UR178. |
| Ring and ownership | Booking, named work blocks, treasury and stock custody, closed washhouse, actual rinse, cancellation and checkpoint/persistence. The new optional `homes.properties.manor.washhouse` record is absent in prior saves. Existing job definitions retain their IDs and revisions. Extra production systems and household rosters are outside this slice. |
| UI | A **Washhouse** shortcut and details section in Homes at 1920×1080 and 1536×864. Keeps the two fees and terms together, with the actual recovery action and blocked reason in the same section. |
| Failure scenario | A midterm transfer could lose the accepted assignment or award wages twice. The save validator checks the pending Mara job against the retained term. Browser replays compare native jobs, owner, condition, funds and stock before and after each transfer. |

## Player text

| Text | What it tells the player |
|---|---|
| “Washhouse” / “Shared washhouse” | Identifies the residence shortcut and the communal service it opens. |
| “Firm path” / “Rutted path” / “Washed-out path” and “Washhouse: open” / “Washhouse: closed” | Names the observed cause and whether the service is usable. |
| “Household purse” and the two “Hire Mara” labels | Gives the available paying balance, performer, work, duration, fee and promised bundle. |
| The standing water explanation and Mara’s two acceptance responses | Shows how the same hire changes Toma’s work and when Iven receives the stock. |
| “Mara · Tending the washhouse path” / “Mara · Delivering kitchen supplies” | Reminds the player which terms are active and which day they are in. |
| “Toma is clearing the path” / “Mara has Toma’s path work covered” / “Toma has finished his first sweep” | Shows the real occupied block, continuing rota impact and why a sweep did not cure the drainage. |
| “End Mara’s assignment” and the early ending or completion lines | Disclose which goods and payment return, which work stays and who received the finished delivery or pay. |
| “Use the washhouse” and “You head to the washhouse for a warm rinse” | Makes the existing stamina consumer reachable and shows the personal time cost, benefit and accepted activity. |
| The local-action refusal lines | Name the unavailable performer, missing money, missing stock, local requirement or washed-out path so the player can respond. |
| Native job labels for Mara, Toma and the warm rinse | Name the pending job in its existing work schedule and completion feedback. |

## Receipt

The final browser replay ran from two fresh origins on bundle SHA-256 `4d47b2f40812d25641e71ad29615d33e90393669d60af81d8ebf89e6e6f1cfe5`. Both branches began with the same observed home, treasury and staff stock and balances. Each fresh beginning was exported and imported before the choice. The final runs recorded separate file hashes. After booking, both treasuries held 52; maintenance then funded a separate two-coin gather order.

| Replay | Day two, after Save, reload, Export and file Import | Day three, after settlement and the same transfer |
|---|---|---|
| Maintenance | Mara’s assignment stayed pending. Path integrity reached 72. Toma completed his existing gather order and retained two logs and three dry grass bundles. | Path integrity reached 96. The warm rinse ran and completed. Iven’s stock stayed at four meat chunks and three logs. |
| Delivery | Mara’s assignment stayed pending and Toma’s sweep was recorded. Path integrity fell to 48. Iven’s stock still held four meat chunks and three logs. | Path integrity fell to 24, with the rinse disabled from day three’s start. Iven held eight meat chunks and five logs. |

Each route kept `arlmere.household` as the owner, retained lodging access and unchanged manor roof integrity, returned Mara to Village and settled one eight-coin wage. A further clock step after transfer awarded neither wage nor stock again. The same controls displayed at 1920×1080 and 1536×864 at 14px and 21px, with zero page errors or horizontal document overflow.

- Reproducible browser route, [script](../../../../scripts/playtest/home-washhouse.mjs) and [recorded state](proof.json).
- Final comparison captures, [maintenance](keep-1920-14px.png) and [delivery](deliver-1920-14px.png).
- Headless Game MCP opened the normal ducal beginning, booked and canceled the delivery and booked maintenance. A separate fresh Village life reached the washhouse via the provision-worker agreement.
- Focused home tests passed 32/32. They cover the missing-job save refusal, early cancellation, the occupied half-hour, reopening, timed stamina recovery and the standing pantry order waiting when Mara is already booked. `check:arch`, `check:rules`, rule routes and diff checks passed. Architecture added no cycle edges or registration lines.
- Agent-verified on rebuilt desktop browser and headless normal entry. Installed-app and human reviews are still open.
