// Interval ticks that piled up while the page was busy run once, not once each.
//
// index.html loads HackTimer, which runs setInterval in a worker so timers keep
// going in a background tab. Its worker posts one message per period whether or
// not the page could run the last one, so a long synchronous stretch (a late save's
// 20-plus-second boot) leaves every display poll with a queue of stale ticks. They
// then fire back to back and keep the page busy for many more seconds before it can
// show PLAY (G18 follow-up, 2026-11-14). A native setInterval never queues a missed
// tick; this restores that: a tick that arrives less than half a period after the
// last run of the same interval is dropped. One-shot timers, and so the game loop
// (a setTimeout chain), are untouched.
//
// Installed once, at import, and only in a real browser page (window is the
// global), so node tests keep their own timers.
const clock = () => globalThis.performance?.now?.() ?? 0;

export function coalescedInterval(setIntervalFn, now = clock, afterQueue) {
    return function setInterval(callback, period, ...rest) {
        if (typeof callback !== 'function' || !(period > 0)) return setIntervalFn.call(this, callback, period, ...rest);
        let last = -Infinity, draining = false;
        return setIntervalFn.call(this, function tick(...args) {
            if (draining) return;
            const at = now();
            if (at - last < period / 2) return undefined;
            last = at;
            // Other panels can take a whole interval between two stale
            // messages. A reply on the same worker marks the end of the
            // backlog even when the timestamps no longer look adjacent.
            if (!afterQueue) return callback.apply(this, args);
            draining = true;
            try {return callback.apply(this, args);}
            finally {afterQueue(() => {draining = false;});}
        }, period, ...rest);
    };
}

if (typeof window !== 'undefined' && globalThis.window === globalThis && !globalThis.setInterval.coalesced) {
    const wrapped = coalescedInterval(globalThis.setInterval, clock, done => globalThis.setTimeout(done, 0));
    wrapped.coalesced = true;
    globalThis.setInterval = wrapped;
}
