# Two lives from the new-game screen

Open **Choose a different life** below PLAY on a fresh save. The preview shows the known terms of each start and PLAY confirms the choice. Ordinary PLAY still starts in Village. A saved character resumes their own life.

| Choice | First ordinary work | Result |
| --- | --- | --- |
| Inherit a Tingen clerk’s life | Report to Warden Hale and copy a case file | 30 minutes, one merit. Alfred Miller starts with the clerk’s two pounds and no Village goods or prior Village life. |
| Local Gu keeper | Sweep and haul for the Gu house steward | 120 minutes, one primeval stone. The local keeper moves from three stones to four. |

The Tingen choice uses the existing 1349 probationer, purse and work rules. The
clerk’s name and the details of this ordinary opening are authored. The preview
covers the body, memories, system, belongings, identity, language, recognition,
former life and work obligation. The Gu house is the existing authored
first-year variant. Its source-backed care and clan allocation rules already
govern the same typed start, whose revision and content hash stay valid for
existing saves. [World entry](../../../WORLD_ENTRY_RULES.md) · [Clan allocation and stipend](../../../worlds/progression-gates-2026-10-23/REVEREND_INSANITY.md)

The rebuilt browser replay started each life in an empty context at
1920×1080. The normal launch exposed both choices with developer hooks absent.
The replay used hooks to advance played minutes and observe saved state. Entry,
work, Save, Export and Import used the game controls. Reload and literal Import
into fresh browser contexts kept the start and work consequence. The same run
checked Village PLAY and its existing-save bypass. Tingen’s opening terms were
also reachable at 1366×768. Each life starts its own journal without recording a
Village crossing. The keeper saves as a world-local life.
[Replay results](proof.json) · [Tingen preview](tingen-launch.jpg) · [Tingen work](tingen-work.jpg) · [Gu preview](gu-launch.jpg) · [Gu work](gu-work.jpg)

The preview only adds the route labels, known starting terms and first work
choices. On a failed entry, its alert shows the existing save or work refusal
so the player can retry from the launch. Both routes use existing save shapes
and content definitions. This records the two public starts in the first
M3 slice. It covers neither a second premise within each world nor installed
Tauri acceptance.

Reproduce with `npm run build` and
`node tests/new_game_lives_browser.mjs . .local/m3-new-game-lives`.
