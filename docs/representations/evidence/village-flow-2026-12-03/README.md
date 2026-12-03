# Village flow checks

| Finding | Repair | Browser result |
| --- | --- | --- |
| The compact Journal rendered Quests at about 22 px high. | Give the existing Journal tabs a 24 px pointer target in the compact shell. | At 1920×1080, Quests measured 50×24 px. The browser hit the tab at all four sample points, 11.75 px from its center. Clicking the lower edge reopened Quests from Data. |
| The flow walk flagged the name “Seam seeker” in a combat report. | Accept the exact name in the flow reader’s in-world vocabulary. | Reports kept the trait name on each modified hit. |
| The same armor advice appeared on every landed bite. | Put the modifier on the hit it affected. Show the counter on the first affected hit of each fight and keep it in the Wolf rat’s Bestiary entry. | A replay in the Infested field showed the same three incoming hits before and after at 6.9, 4.5 and 6.5 piercing damage. Each reported “Seam seeker +14% strike damage” and the armor advice appeared once. |

The probe used the flow walk’s mid-life save and seed. It went from Village to the Wild willow stand and back before measuring the Journal. The combat probe reopened the same seed and entered the Infested field through the travel control. It then let the native exchange run for twenty game minutes. The baseline bundle was `10b5d2225d0d0cf30bf420f41f54886aeddab9e7203eed28d47e315a3c8bd69d`. The repaired probe loaded `2525c26096e243309ee02fa6170382719a3412f022059fae7328a6290083270e`. Neither probe reported a page error.

The compact shell owns the tab sizing (UIC176). The native combat event owns the damage note so repeated hits can keep their exact amounts and modifiers (UR64). The flow reader’s allowance applies to the single authored name. The run exercised the existing save and combat state, and browser review was agent verified.

`npm run check:flow` passed with zero findings across 14 routes and four extra game states. Both existing layout strays stayed on the tracked baseline. The 18 focused combat, style and presentation tests passed. `check:arch` and `check:rules` passed. The browser captures, point readings and flow JSON are in the ignored `.local/village-flow-2026-12-03` folder.
