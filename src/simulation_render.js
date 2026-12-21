// Coalesce state-derived display refreshes, never gameplay/stat calculation.
let batching = false;
const refreshes = new Map();
const validationMemos = new Map();
// One pass over an unchanged world: a publication's panel renders, or the renders a
// dev-stepping batch coalesced. Each named read builds once per pass, every caller
// gets its own copy, and reuse ends once the world key (expansion state) changes.
let frame = null;
let readMutationDepth = 0;
// Only pure, immutable-input checks may use this per-advance cache.
export function simulationValidationMemo(check) {
    if(!batching) return null;
    if(!validationMemos.has(check)) validationMemos.set(check, new Map());
    return validationMemos.get(check);
}
export function deferSimulationRender(key, render) {
    if(!batching) return false;
    refreshes.set(key, render);
    return true;
}
export function withSimulationFrame(key, run) {
    const outer = frame; frame = {key, values: new Map(), parent: outer, clock:key?.clock, sequence:key?.sequence};
    try {return run();} finally {frame = outer;}
}
// {...facts}: the same keys, values and order. The engine copies a dictionary that is itself such a copy in one step
// (about 1 us for the 900 facts of one person here), and one still in the form it was built in key by key (100 us).
export const packedCopy = facts => Object.assign({}, facts);
export const inSimulationFrame = key => frame?.key === key;
export function framedSimulationRead(key, name, build, copy) {
    if(readMutationDepth)return build();
    // A projected-state facts pass may nest inside a live native display pass.
    // Find the exact input's active ancestor, not a cache from another state.
    let owner=frame;while(owner&&owner.key!==key)owner=owner.parent;
    if(!owner) return build();
    if(owner.clock!==key?.clock||owner.sequence!==key?.sequence){owner.values.clear();owner.clock=key?.clock;owner.sequence=key?.sequence;}
    if(!owner.values.has(name)) owner.values.set(name, copy(build())); // kept as a copy, so the later ones are of packed rows
    return copy(owner.values.get(name));
}
// Native builders can depend on nested input supplied to a facts writer. A
// writer conservatively ends every active read phase, including ancestors.
export function invalidateSimulationReads(){for(let owner=frame;owner;owner=owner.parent)owner.values.clear();}
export function withSimulationReadMutation(run){
    readMutationDepth++;
    try{return run();}finally{readMutationDepth--;invalidateSimulationReads();}
}
// simulationFacts reads only its arguments (state, registry and the context's own
// fields), so inside a frame over that same state a call whose context matches an
// earlier one field by field, two levels deep, gets a copy of that build. Callers
// spread fresh contexts, so identity is never the key. The sequence and clock check
// stops reuse if a render ever mutated the frame state in place.
const plain = v => v !== null && typeof v === 'object' && (Array.isArray(v) || Object.getPrototypeOf(v) === Object.prototype);
const snapshot = v => !plain(v) ? v : Array.isArray(v) ? [...v] : {...v};
function sameLevel(a, b, deeper) {
    if(a === b) return true;
    if(!deeper || !plain(a) || !plain(b) || Array.isArray(a) !== Array.isArray(b)) return false;
    const keys = Object.keys(a);
    if(keys.length !== Object.keys(b).length) return false;
    for(const k of keys) if(!Object.hasOwn(b, k) || !sameLevel(a[k], b[k], deeper - 1)) return false;
    return true;
}
export function framedSimulationFacts(state, context, registry, build) {
    if(!frame || frame.key !== state) return build();
    const rows = frame.facts ||= new Map(), id = `${context.actorId}\u0000${context.targetId ?? ''}`;
    let list = rows.get(id); if(!list) rows.set(id, list = []);
    for(const row of list) if(row.registry === registry && row.sequence === state.sequence && row.clock === state.clock && sameLevel(row.context, context, 2)) return {...row.value};
    const value = build();
    list.push({registry, sequence: state.sequence, clock: state.clock, value,
        context: Object.fromEntries(Object.entries(context).map(([k, v]) => [k, snapshot(v)]))});
    return {...value};
}
export function beginSimulationRenderBatch() {validationMemos.clear(); batching = true;}
export function endSimulationRenderBatch(frameKey) {
    batching = false;
    validationMemos.clear();
    const work = [...refreshes.values()]; refreshes.clear();
    withSimulationFrame(frameKey, () => {for(const render of work) render();});
}
// Deferred refreshes can append Reports. Return a display failure so the
// caller can still persist the checkpoint it prepared before rendering.
export function finishStepperRenders(frameKey, restore) {
    for(const reset of restore) reset();
    if(batching) {
        try {endSimulationRenderBatch(frameKey);}
        catch(error) {return error;}
    }
    return null;
}
// An ordinary tick refreshes every domain panel twice in one task: once as it publishes the plan, once in the tick's
// own pass at the end, and only the second decides the page. A panel whose refresh is costly may leave the first out
// while this holds. A hidden document puts the second pass off, so there it never holds.
let secondPass = false;
export const tickPassFollows = () => secondPass && !documentHidden();
export function beforeTickPass(advance) {
    const outer = secondPass; secondPass = true;
    try {return advance();} finally {secondPass = outer;}
}
// A hidden document keeps ticking, simulating and saving; only display refreshes wait.
// Each skipped refresh (latest per key) runs once in the visibilitychange task that
// reveals the document, before its first visible frame paints.
const hiddenRefreshes = new Map();
let revealBound = false;
export const documentHidden = () => typeof document !== 'undefined' && document.hidden === true;
export function deferWhileHidden(key, refresh) {
    if(!documentHidden()) return false;
    hiddenRefreshes.set(key, refresh);
    if(!revealBound) {revealBound = true; document.addEventListener('visibilitychange', revealHiddenRefreshes);}
    return true;
}
export function revealHiddenRefreshes() {
    if(documentHidden()) return;
    const work = [...hiddenRefreshes.values()]; hiddenRefreshes.clear();
    for(const refresh of work) {
        try {refresh();} catch(error) {console.error('A display could not refresh after the tab became visible.', error);}
    }
}
