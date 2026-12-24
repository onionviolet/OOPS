// A life outside the home Village can offer its own Next step (first_hour.js draws it). A world registers one reader and
// the card asks whichever answers. A step: {id, line, how, place?, go?}; `go()` shows where it is done, `place` names it.
const sources = new Map();

export function registerOpeningSteps(id, read) {
    sources.set(id, read);
    return () => { if (sources.get(id) === read) sources.delete(id); };
}
export function openingStep() {
    for (const read of sources.values()) {
        let step = null;
        try { step = read(); } catch { step = null; } // a world mid-load shows nothing
        if (step?.line) return step;
    }
    return null;
}
