# Village board · December 14, 2026

## B5 · Open balance question

December 14, 2026 · After B4, Weibao reported “now center feels plain, here section feels busy as always, more to consider?” The B4 fit checks below still hold. They measured access, not whether someone knows what to do on arrival. [Gameplay comparison](MAIN_GAME_ROADMAP.md#village-arrival-and-return).

Codex proposal. Compare the current screen with one that uses idle Actions for a visible change in the Village and a way back to unfinished work. Try quieter grouping in Here with the same direct verbs. Compare moving people into the center only if Talk remains reachable while the workshop is open. Leave room for the full task when busy. A fresh player has no previous activity to resume. No layout or illustration style has been selected.

## December 14 fit plan and results

Codex working plan for Weibao’s request to reduce scrolling. Scope is the Here overview in the Journal column. The central Village scene, the workshop itself, Atlas and reading jobs keep their owners. Local master is the landing target.

| Step | Player outcome | Check |
| --- | --- | --- |
| B1 | Reach people, stations and exits directly. Stack People and Ways out beside a wider Things column. Keep a single list for narrow panels. | Compare the [populated save](../.local/coord-1214/w5/strip-1-after.png) and [earlier life](../.local/coord-1214/w5/enroll-1-note-before-wend.png). Measure every visible control against the Here boundary before scrolling. |
| B2 | Keep names and direct verbs easy to scan. Inspect a name for the full description. Return to the same subject after inspection, including from the keyboard. | Open Gear workshop, return, talk to Wend and inspect an exit. Check focus, selected subject, disabled actions, and available quest space. |
| B3 | Keep useful actions close on a smaller screen and after repeat visits. | Try a new life and a populated life at 1366 × 768, 1920 × 1080 and enlarged type. Check sparse groups, no clipped buttons, no hidden exit group, and no horizontal scrolling. Add a shortcut only where measured repetition still costs scrolling. |

The [view](../src/nearby_context_view.js) owns the visible subjects. The [board styles](../styles/nearby_context_view.css) own grouping. The [outer shell](../styles/ui_tokens.css) shares space with Journal and Skills. Prefer compact groups over permanently expanding Here into the quest list. A directory of alternating pairs would make names easier to mix up and change neighbors on unlock.

## Delivery · B1–B3

Local candidate built over `219028c5b`, bundle `42505b35cf8c`. The old section reset won over the group placement rules. The outer flex layout also shrank Here as its contents shortened. The [before measurement](../.local/board-1214/before.log) was 728px of content in 409px. The first compact pass still needed 416px in a 283px body. Here now uses its natural height up to half the column, with the existing scroll owner available on unusually crowded days.

**B1** · The populated save has four people, six services and five exits. With exits below both columns the last odd destination uses the full width. This avoided stacking nine rows in the shorter column. All 30 controls fit within 380px at 1920 × 1080. [Populated view](../.local/board-1214/life-day2b-1920-people.png) · [earlier Village](../.local/board-1214/life-switch-1920-people.png).

**B2** · Inspect for descriptions and arrival estimates. The overview retains trip duration, warnings and direct verbs. The [browser check](../tests/village_board_browser.mjs) opens Gear workshop with Enter, checks Back, inspects an exit, checks ArrowDown and Escape, then opens a conversation. The existing center return handler restored focus. No extra pinned action was needed for this route.

**B3** · Below 28em of usable panel width, People, Things and Exits switch the visible group. This costs one group choice and keeps the active group on return. The [populated replay](../.local/board-1214/regression.log) showed no clipped controls or overflow in each group at 1366 × 768. Journal retained at least 147px. [Things view](../.local/board-1214/life-day2b-1366-services.png) · [earlier save](../.local/board-1214/switch.log) · [fresh PLAY](../.local/board-1214/regression-fresh.log). The fresh life had no visible Journal yet. The zoom check used 125% CSS zoom on Things. These are disposable local Chrome runs. Other worlds, long modded lists and human acceptance remain unverified.

Build, architecture, rule checks and 41 focused tests passed. Adding the UI contract suite yielded 45 passes and one failure in [unchanged styling](../.local/board-1214/tests2.log) in style.css, styles/combat_page.css and styles/ui_extras.css. No board finding remains. No save changes. The ignored proof folder holds captures, builds and logs.

The [wider flow walk](../.local/board-1214/flow.log) returned zero findings across 14 routes and four additional states on the pass before the final spacing-token adjustment. The focused browser checks above ran on the final build.

## B4 · December 14, 2026 · Village screen balance

Codex local implementation for OOPS-BALANCE-0317. The [original screen](../.local/board-balance-1214/before-1920-home.png) gave Actions 661px while Here had 485px. Two names wrapped and Journal’s tabs used two lines. On the default Village board between 1700 and 2799px, share the middle tracks almost equally. Keep the split stable through inspection and workshop use. The two side tracks and custom placement widths stay intact. People and Things now take equal space on the two-column board.

The [rebuilt home screen](../.local/board-balance-1214/trial-1920-home.png) at 1920 × 1080 gives Actions 568px and Here 578px. All four names fit beside Talk. Merchant remains a separate role. The tabs use 24px instead of 48px. Journal retains 211px. The [workshop](../.local/board-balance-1214/trial-1920-busy.png) still takes 820px. A wider Here made that 841px. Idle Actions still has room below the list. Moving Here into that space would displace it during workshop use.

The [expanded binding form](../.local/board-balance-1214/trial-1920-expanded.png) needs 176px of center scrolling versus [134px before](../.local/board-balance-1214/before-1920-expanded.png). [Intermediate widths](../.local/board-balance-1214/track.log) brought back tab wrapping before reducing that scroll. At 1700 × 1080 the tabs still wrap and the default workshop grows from 820 to 883px. The [lower edge](../.local/board-balance-1214/trial-1700-busy.png) keeps both disclosures visible.

Local Chrome on disposable origins, baseline 42505b35cf8c and candidate 55ea75330f4c. [Populated](../.local/board-balance-1214/check.log) and [fresh](../.local/board-balance-1214/fresh.log) runs passed at 1920 × 1080 and 1366 × 768, including keyboard return, Talk, exits and a separate 125% Things check. Here had zero clipped buttons and zero scroll. A fresh life has no visible Journal yet. [55 focused tests](../.local/board-balance-1214/tests.log), architecture and rule checks passed. Browser evidence covers these saves and dimensions. No save format or Atlas changes.

The [flow check](../.local/board-balance-1214/flow.log) covered 14 routes and four additional home states with zero findings and two existing registry exceptions.

## B5.1 · December 14 working comparison

Weibao reported “the here screen feels really dense and stuff, it feels like there is room for imrpvoement”. Codex trial on local master. The populated 1920 × 1080 baseline puts all 30 controls in Here, including ten for travel. Test one set of routes after the idle Actions list. Keep people, places and the same keyboard inspection in Here. Compare full tasks, open groups and return at 1920 × 1080, 1536 × 864, 1366 × 768 and 1280 × 800. The travel quote and native commands still own costs and movement. Check that the shorter list frees space for Journal, that routine controls remain reachable without scrolling and that a new life can find its first useful action. The later arrival comparison uses public Village and workshop state. Other worlds, saves, Atlas, batch reading and mobile layout keep their current owners.

[Village workspace](../src/village_workspace.js) supplies the location and active surface to the [nearby view](../src/nearby_context_view.js). Test the [opening guide](../src/first_hour.js) against the actual destinations and keyboard return. AR3, UR25, UR65–68, UR70–73, UR144, UR179, AD36 and FLR1–6 apply.

**B5.1 local result.** [Before](../.local/village-arrival-1214/base-life-day2b-home.png) and [after](../.local/village-arrival-1214/directory2-life-day2b-home.png) on desktop. Here went from 30 controls in a 380px body to 19 in 215px. The Village board switch is in the header. Journal gained 37px to 248px. People and Things keep their direct verbs. In [workshop use](../.local/village-arrival-1214/directory2-life-day2b-busy.png) the same Ways out group returns to Here, which costs about 51px of Journal height. The alternative of moving people would move Talk just when someone needs to consult Wend. A permanent folded list would cost a click on every trip.

Bundle `7dd307d4d7cd` over `f65707134`, with shared changes present. [Populated](../.local/village-arrival-1214/directory2-life-day2b-browser.log) and [fresh](../.local/village-arrival-1214/directory2-fresh-browser.log) runs passed all four sizes, keyboard inspection and return, the board switch, Talk, 125% CSS zoom and a round trip to Wild willow stand. Each leg cost its quoted seven or five minutes respectively. At 1366 × 768 and 125%, the longer list used the Ways out tab in Here. The first life has no visible Journal yet. [52 focused tests](../.local/village-arrival-1214/directory2-tests.log), architecture and rules passed. [UI contract](../.local/village-arrival-1214/directory2-contract.log) still finds 23 existing issues in style.css, styles/combat_page.css and styles/ui_extras.css. No change to saves. The stronger test of a useful return to work follows below.
