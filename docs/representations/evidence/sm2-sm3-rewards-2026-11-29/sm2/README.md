# Reward depends on the level gap (SM2)

The normal entry (PLAY) loaded a fresh Village life. A fixture save raised the hero to level 5 and opened the Infested field. The field fight ran on its own. Each wolf rat is level 0 by its bestiary rank, so it sits five levels below the hero and pays half the old flat reward. Reports names the scaled amount and the reason. Repeat kills add the familiarity count to the reason once it matters.

| Moment | Laptop | Desktop |
|---|---|---|
| First defeat, reward line in Reports | [1366](reward-line-1366.png) | [1920](reward-line-1920.png) |
| Further defeats, with familiarity | [1366](reward-repeat-1366.png) | [1920](reward-repeat-1920.png) |

The [receipt](proof.json) records the served bundle, both viewports, the Reports lines, zero horizontal overflow and zero page errors. After the fight withdrew, Save, reload, Export and Import left the kill counts (the new `reward_familiarity` save key) unchanged. Each viewport used a fresh origin. The capture script is `scripts/capture_reward_scaling.mjs`.

The upward bonus (a foe above the hero) and the held-out rows from Azarinth, Primal Hunter and Dragoneye are covered by `tests/reward_scaling.test.js`; the Infested field only holds level 0 foes.
