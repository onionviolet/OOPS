# YAIR Discord ideas, 2026-12-05

*Type: proposal. Read-only pass over the YAIR community's Discord server (Arcanum, server `622495527485046805`), done for the weekend run. Paraphrased, no usernames and no quotes, following the [Proto23 pass](PROTO23_DISCORD_IDEAS_2026-11-24.md). Links are message permalinks. Community claims about future YAIR patches are relayed by players, not confirmed by the developer.*

Scope read: #yet-another-idle-rpg from 2026-11-19 to 2026-12-04 (in full through Nov 29, keyword-filtered after that), and #proto-23 searched since 2026-10-01 for idle, offline, progress, suggest, wish and feature. A haiku lane extracted candidates and the coordinator checked them against the current game. Idle Angels (`689119252464009273`) was rate-limited after two queries and contributed nothing.

## Candidates

| Code | Idea, paraphrased | Source | Fit in OOPS now |
| --- | --- | --- | --- |
| YXD1 | Away time should keep progressing but taper after several hours, not stop dead. Two players proposed the taper. | [taper](https://discord.com/channels/622495527485046805/811370601129705483/1574876882514485450), [keep progressing](https://discord.com/channels/622495527485046805/811370601129705483/1574882091550904331) | Partial. Banked time and the M2 idle returns exist. No taper rule is recorded. Overlaps PXD28. |
| YXD2 | When real time is the currency, grind becomes the main complaint. Keep active play worth more than waiting. | [message](https://discord.com/channels/622495527485046805/1458887440398942300/1576234802737315974) | Design check for every idle routine. Compare against [ACR](../ACTIVITY_ABSTRACTION_RULES.md). |
| YXD3 | A rare drop needing about 5,500 kills drives players away. A pity counter was relayed as planned upstream. | [estimate](https://discord.com/channels/622495527485046805/1458887440398942300/1574624803326009542), [relayed plan](https://discord.com/channels/622495527485046805/1458887440398942300/1574629355047616647) | Candidate: a bad-luck counter on world drop tables, with the counter visible. |
| YXD4 | Damaged pelts could be salvaged, roughly doubling the useful drop rate. | [message](https://discord.com/channels/622495527485046805/1458887440398942300/1574629604831002655) | Candidate: salvage as a side use for failed loot. Overlaps PXD11. |
| YXD5 | Cooking has no reason to level beyond one dish. | [message](https://discord.com/channels/622495527485046805/1458887440398942300/1577107603731779615) | Supports the standing goal that ordinary skills stay useful. Give cooking a second consumer per world. |
| YXD6 | Crafting feels slow and unreal, and one mind skill levels too slowly. | [message](https://discord.com/channels/622495527485046805/1458887440398942300/1575164724742590556) | Pacing check on ordinary-skill XP in the Village. |
| YXD7 | Each patch lasts a day or two, then the high point turns dull. | [first](https://discord.com/channels/622495527485046805/1458887440398942300/1575160503125155942), [second](https://discord.com/channels/622495527485046805/1458887440398942300/1577007966383505539) | Supports routine variety per world over a single peak. |
| YXD8 | The Village runs out of levers, or leaving it should unlock earlier. | [first](https://discord.com/channels/622495527485046805/1458887440398942300/1576237996225863703), [second](https://discord.com/channels/622495527485046805/1458887440398942300/1576238282969317550) | Partial. M3 ordinary starts exist in two worlds. The hub-staleness point stands. |
| YXD9 | An optional speed-up toggle was asked for, and another player disliked time-speed tricks. | [ask](https://discord.com/channels/622495527485046805/1458887440398942300/1576228857990742117) | Covered by banked time. No new work. |
| YXD10 | A returning player loses track of what they were doing. | [message](https://discord.com/channels/622495527485046805/811370601129705483/1574415097781035060) | Already covered: Reports opens with "While you were away" and banked time. Same as PXD10. |

## Developer's stated plans, December 2026

- Visual notifications for newly unlocked things, to be extended to more categories. [message](https://discord.com/channels/622495527485046805/1458887440398942300/1578507693679710393). Absorbed in U2 (see [UPSTREAM_DIRECTION](../UPSTREAM_DIRECTION.md)).
- The achievements tab stays hidden until it has entries, plus a tooltip fix. [tab](https://discord.com/channels/622495527485046805/1458887440398942300/1574814286847418490), [tooltip](https://discord.com/channels/622495527485046805/1458887440398942300/1576990079455596666)
- The temple task rises from 30 to 40 silver. [message](https://discord.com/channels/622495527485046805/1458887440398942300/1577055598732906576)
- No date for the next stable release. [message](https://discord.com/channels/622495527485046805/1458887440398942300/1576201018935476276)

## Ranked for the end goal

1. **YXD5**, a second consumer for cooking in each lead life. Ordinary skills staying useful is a standing priority.
2. **YXD3**, a visible bad-luck counter on drop tables. It is small and removes a known quit point.
3. **YXD1**, an explicit taper rule for away time, so M2 returns stay worth it without making waiting the best play.

## Arcanum game channels

The same server hosts Arcanum (Theory of Magic), an idle class-and-tier game. A second haiku pass read its tier channels (#tier0-2, #tier3-4 and #tier5-6). Discord rate limits cut several searches short. #user-modules, #lore-discussion, #issues-discussion, #testing-chat and #guide were not read, and #class-discussion was read in part.

| Code | Mechanic or pain point, as players describe it | Source | Fit in OOPS |
| --- | --- | --- | --- |
| AXD1 | Tier gates chain classes, and some classes sit between tiers. Players worry that mixing lines was a mistake. | [message](https://discord.com/channels/622495527485046805/639584534190489610/1539755868109807626) | Let later paths combine with early choices instead of locking them out. Compare with skill evolution in [PROGRESSION_GATE_RULES](../PROGRESSION_GATE_RULES.md). |
| AXD2 | A resource cap blocks progress (80 souls against a 100 requirement), and the cap-raising upgrade is hard to find. | [message](https://discord.com/channels/622495527485046805/639584534190489610/1545398173835726850) | Every cap names how to raise it. A good test for Spirituality and Gu essence. |
| AXD3 | Automation is a late unlock, and players want more of it. | [message](https://discord.com/channels/622495527485046805/635195973261459459/1503290898245746928) | Earned automation of a repeated loop. Overlaps PXD8. |
| AXD4 | Repeat visits to a place of learning build mastery. | [message](https://discord.com/channels/622495527485046805/639584534190489610/1531169058962280469) | Libraries and teachers as repeatable mastery sites, for example Harry's library loop. |
| AXD5 | Selling furniture reveals unique upgrades. | [message](https://discord.com/channels/622495527485046805/622495527485046807/1521518025990213754) | Home furnishings with discoverable trade-offs, on the shared home engine. |
| AXD6 | Throttled background tabs feed stored time, which players exploit. | [message](https://discord.com/channels/622495527485046805/622495527485046807/1486733174640738488) | Check that banked time cannot be inflated by tab throttling. |
| AXD7 | The wiki and class chart disagree with the live build. | [message](https://discord.com/channels/622495527485046805/639584534190489610/1325222172481814578) | Supports the Atlas rule that each entry's label matches receipts on the current build. |
| AXD8 | Gem and rune crafting is tedious, and one rune is scarce. | [tedium](https://discord.com/channels/622495527485046805/639584534190489610/1394869273964445736), [scarcity](https://discord.com/channels/622495527485046805/639584534190489610/1324932358264197171) | Bulk making and visible scarcity sources. Overlaps PXD4. |

AXD2 and AXD6 are the most direct checks on existing OOPS systems.
