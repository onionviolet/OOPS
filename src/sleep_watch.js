import {formatDuration} from './number_format.js';
// Sleep lasts until the player ends it, at several minutes a second. A tester who took a nap to see the morning lost three days without
// a word (2026-12-25), so sleep now says when there's nothing left to rest from, and speaks up after every full day.
const DAY = 24 * 60;

/** The line under "Sleeping". `slept` is null when sleep was going before this page opened. */
export function sleepNote({slept, rested}) {
    const time = slept >= 1 ? `Asleep for ${formatDuration(slept)}. ` : '';
    return `${time}${rested ? 'You’re fully rested. ' : ''}You’ll sleep until you press Wake up.`;
}

/** Ports: now() in calendar minutes, rested(), say(text) for the log, show(text) for the line. */
export function createSleepWatch({now, rested, say, show}) {
    let since = null, known = false, told = false, days = 0;
    return {
        begin({resumed = false} = {}) { since = now(); known = !resumed; told = resumed; days = 0; show(sleepNote({slept: null, rested: rested()})); },
        end() { since = null; },
        tick() {
            if (since === null) return;
            const slept = now() - since, full = rested();
            if (full && !told) { told = true; say('You’re fully rested. You’ll stay asleep until you press Wake up.'); }
            if (Math.floor(slept / DAY) > days) { days = Math.floor(slept / DAY); say('You’ve slept through another whole day. Press Wake up to get up.'); }
            show(sleepNote({slept: known ? slept : null, rested: full}));
        },
    };
}
