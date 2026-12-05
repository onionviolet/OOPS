"use strict";

import Achievement from "../models/achievement.js";
import { availabilities } from "./component_references.js";

availabilities["achievement"] = {};
availabilities["achievement_notification"] = {};

const achievements = {};

(()=>{
    achievements["Rat"] = new Achievement({
        //for eating rat meat with full possible rat equipment
        name: "achievement rat name",
        description: "achievement rat desc",
        bonuses: {
            xp_multipliers: {
                Perception: 1.1,
            },
        },
    });
    achievements["Twisted fate"] = new Achievement({
        //for doing the memory restoration ritual
        name: "achievement fate name",
        description: "achievement fate desc",
        bonuses: {
            xp_multipliers: {
                all: 2, //big big buff
            }
        }
    });
    achievements["Rats in trenchcoats"] = new Achievement({
        //for finding all 4 rats
        name: "achievement trenchcoats name",
        description: "achievement trenchcoats desc",
        bonuses: {
            xp_multipliers: {
                Perception: 1.2,
            }
        }
    });
})();




Object.keys(achievements).forEach(id => {
    achievements[id].achievement_id = id;

    availabilities["achievement"][id] = achievements[id].getAvailabilityComponent();
    availabilities["achievement_notification"][id] = achievements[id].getNotificationComponent().getAvailabilityComponent();
});

// Achievement ids upstream renamed. A save keeps the earned status under the new id (YAIR dev, 2026-12).
const RENAMED_ACHIEVEMENTS = Object.freeze({"Master of fate": "Twisted fate"});
function migrateSavedAchievementIds(savedAvailabilities) {
    for(const category of ["achievement", "achievement_notification"]) {
        const saved = savedAvailabilities?.[category];
        if(!saved) continue;
        for(const [old_id, new_id] of Object.entries(RENAMED_ACHIEVEMENTS)) {
            if(!(old_id in saved)) continue;
            saved[new_id] ??= saved[old_id];
            delete saved[old_id];
        }
    }
    return savedAvailabilities;
}

export { achievements, migrateSavedAchievementIds };
