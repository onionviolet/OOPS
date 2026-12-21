// One unchanged synchronous planning phase, never a cache across engine ticks. Fast forward
// used it first; since 2026-12-21 every joined tick and command plans through one.
// Read-only consumers share a snapshot. Consumers that amend actor frames must
// request a copy. Invalidation also drops nested builder snapshots.
// Native actor frames also carry borrowed query capabilities (for example, a
// presence reader evaluated at settlement time). Keep those functions by
// identity while detaching the plain mutable frame data. This copy is transient;
// persisted state still uses the ordinary structured-clone validation boundary.
const plainValue = v => typeof v !== 'object' || v === null;
function mutableSnapshot(value, seen = new Map()) {
    if (typeof value !== 'object' || value === null) return value;
    if (seen.has(value)) return seen.get(value);
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== Array.prototype) {
        const copy = structuredClone(value); seen.set(value, copy); return copy;
    }
    if (proto === Object.prototype && !Object.hasOwn(value, '__proto__') && Object.values(value).every(plainValue)) {
        const copy = Object.assign({}, value); seen.set(value, copy); return copy; // a fact dictionary: one step, not one per fact
    }
    const copy = Array.isArray(value) ? new Array(value.length) : {};
    seen.set(value, copy);
    for (const key of Object.keys(value)) {
        const next = mutableSnapshot(value[key], seen);
        if (key !== '__proto__') copy[key] = next;
        else Object.defineProperty(copy, key, {value: next, writable: true, enumerable: true, configurable: true});
    }
    return copy;
}
export function createPlanningReadFrame() {
    const values = new Map();
    return {
        read(key, build, {mutable = false} = {}) {
            if(!values.has(key)) values.set(key, build());
            return mutable ? mutableSnapshot(values.get(key)) : values.get(key);
        },
        invalidate() {values.clear();}
    };
}
