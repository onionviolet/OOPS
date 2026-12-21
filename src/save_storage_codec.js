// Stored-save codec (2026-11-09). Big values in localStorage are kept as a prefixed,
// LZ77-compressed string; getItem always returns the plain string and setItem accepts
// the plain string, so every reader and every byte comparison sees today's JSON.
// Exported save files are built from the plain string and never touch this module.
// A leaf: no imports. Output characters stay in 0x20..0x801F (no NUL, no surrogates),
// so JSON, serde and browser storage all accept the stored form.
export const STORED_PREFIX = 'yairpg-lz1:';
export const COMPRESS_FROM = 256 * 1024; // characters; smaller values stay plain
const MIN_MATCH = 4, HASH_BITS = 18, CHAIN = 12;
const bitLength = n => 32 - Math.clz32(n);
// Work buffers, kept between saves: a late life compresses about 1.8M characters every played minute, and fresh
// ones each time cost as much as part of the work. `head` is cleared per call; `prev` is only read where that call wrote it.
const head = new Int32Array(1 << HASH_BITS), FIELDS = 1 << 14, values = new Int32Array(FIELDS), widths = new Uint8Array(FIELDS), codes = new Uint16Array(FIELDS);
let src = new Uint16Array(0), prev = new Int32Array(0);
// Plain string -> prefixed stored string.
export function compressText(text) {
    const n = text.length;
    head.fill(-1);
    if (src.length < n) { src = new Uint16Array(Math.ceil(n * 1.1)); prev = new Int32Array(src.length); }
    const s = src, before = prev, heads = head, value = values, width = widths;
    // The search lists what to write as fields, a value and a bit width of 15 or less each; packing them a batch at
    // a time, 15 bits to a character, keeps both loops tight.
    let fields = 0, bits = 0, count = 0, body = '';
    const packFields = () => {
        let b = bits, c = count, used = 0;
        for (let f = 0; f < fields; f++) {
            b = (b << width[f]) | value[f]; c += width[f];
            if (c >= 15) { c -= 15; codes[used++] = ((b >>> c) & 0x7fff) + 32; b &= (1 << c) - 1; }
        }
        for (let k = 0; k < used; k += 8192) body += String.fromCharCode.apply(null, codes.subarray(k, Math.min(used, k + 8192)));
        bits = b; count = c; fields = 0;
    };
    for (let i = 0; i < n; i++) s[i] = text.charCodeAt(i);
    value[fields] = n >>> 31; width[fields++] = 1; value[fields] = (n >>> 16) & 0x7fff; width[fields++] = 15;
    value[fields] = (n >>> 15) & 1; width[fields++] = 1; value[fields] = n & 0x7fff; width[fields++] = 15;
    const last = n - MIN_MATCH; // the last place a match can start
    let i = 0;
    while (i < n) {
        if (fields > FIELDS - 16) packFields(); // one step writes nine fields at most
        let bestLen = 0, bestDist = 0, h = 0;
        if (i <= last) {
            h = (Math.imul(s[i] | (s[i + 1] << 16), 0x9e3779b1) ^ Math.imul(s[i + 2] | (s[i + 3] << 16), 0x85ebca6b)) >>> (32 - HASH_BITS);
            for (let cand = heads[h], depth = 0; cand >= 0 && depth < CHAIN && i + bestLen < n; depth++, cand = before[cand]) {
                // Only a longer match counts, so a candidate that differs where it would have to be longer is out at once.
                if (s[cand + bestLen] !== s[i + bestLen]) continue;
                let len = 0;
                while (i + len < n && s[cand + len] === s[i + len]) len++;
                if (len > bestLen) { bestLen = len; bestDist = i - cand; }
            }
        }
        if (bestLen >= MIN_MATCH) {
            const x = bestLen - MIN_MATCH + 1, xb = bitLength(x), db = bitLength(bestDist);
            if (2 + 2 * xb - 1 + 5 + db - 1 < 9 * bestLen) {
                value[fields] = 2; width[fields++] = 2;
                for (let z = xb - 1; z > 0; z -= 8) { value[fields] = 0; width[fields++] = z > 8 ? 8 : z; } // unary part of the length
                if (xb > 15) { value[fields] = x >>> 15; width[fields++] = xb - 15; }
                value[fields] = x & 0x7fff; width[fields++] = xb > 15 ? 15 : xb;
                value[fields] = db; width[fields++] = 5;
                const rest = db - 1;
                if (rest > 15) { value[fields] = (bestDist >>> 15) & ((1 << (rest - 15)) - 1); width[fields++] = rest - 15; }
                if (rest > 0) { const low = rest > 15 ? 15 : rest; value[fields] = bestDist & ((1 << low) - 1); width[fields++] = low; }
                const end = i + bestLen, stop = end <= last ? end : last + 1;
                for (; i < stop; i++) {
                    const at = (Math.imul(s[i] | (s[i + 1] << 16), 0x9e3779b1) ^ Math.imul(s[i + 2] | (s[i + 3] << 16), 0x85ebca6b)) >>> (32 - HASH_BITS);
                    before[i] = heads[at]; heads[at] = i;
                }
                i = end; continue;
            }
        }
        const c = s[i];
        if (c < 256) { value[fields] = c; width[fields++] = 9; }
        else { value[fields] = 6 | (c >>> 15); width[fields++] = 3; value[fields] = c & 0x7fff; width[fields++] = 15; }
        if (i <= last) { before[i] = heads[h]; heads[h] = i; }
        i++;
    }
    if (fields) packFields();
    if (count) body += String.fromCharCode(((bits << (15 - count)) & 0x7fff) + 32);
    return STORED_PREFIX + body;
}
// Prefixed stored string -> plain string. Throws on damaged input.
export function decompressText(stored) {
    const s = stored, base = STORED_PREFIX.length, limit = s.length;
    let pos = base, acc = 0, have = 0;
    const get = n => {
        if (n > 15) return get(n - 15) * 32768 + get(15);
        while (have < n) {
            if (pos >= limit) throw new Error('Stored save is truncated.');
            acc = (acc << 15) | ((s.charCodeAt(pos++) - 32) & 0x7fff); have += 15;
        }
        have -= n; const v = (acc >>> have) & ((1 << n) - 1); acc &= (1 << have) - 1; return v;
    };
    const n = get(16) * 65536 + get(16), out = new Uint16Array(n);
    let o = 0;
    while (o < n) {
        if (get(1) === 0) { out[o++] = get(8); continue; }
        if (get(1) === 1) { out[o++] = get(16); continue; }
        let xb = 1; while (get(1) === 0) { xb++; if (xb > 24) throw new Error('Stored save is damaged.'); }
        const len = (xb > 1 ? (1 << (xb - 1)) | get(xb - 1) : 1) + MIN_MATCH - 1, db = get(5);
        const dist = db > 1 ? (1 << (db - 1)) | get(db - 1) : db;
        if (!db || dist > o || o + len > n) throw new Error('Stored save is damaged.');
        for (let k = 0; k < len; k++, o++) out[o] = out[o - dist];
    }
    let text = '';
    for (let k = 0; k < n; k += 8192) text += String.fromCharCode.apply(null, out.subarray(k, Math.min(n, k + 8192)));
    return text;
}

// Stored form of a plain value: compressed when large and smaller, else unchanged.
export function storedForm(value) {
    if (typeof value !== 'string' || value.length < COMPRESS_FROM || value.startsWith(STORED_PREFIX)) return value;
    const packed = compressText(value);
    return packed.length < value.length * 0.9 ? packed : value;
}
export const readStored = stored => {
    if (typeof stored !== 'string' || !stored.startsWith(STORED_PREFIX)) return stored;
    try { return decompressText(stored); } catch { return stored; } // damaged bytes stay visible to the caller's own checks
};
// A small memo of recent plain/stored pairs, so the guard's measure, the write and a
// compare-after-read each pay for the codec once.
const memo = [];
const remember = (plain, stored) => { memo.unshift({plain, stored}); memo.length = Math.min(memo.length, 3); };
const encode = plain => { const hit = memo.find(m => m.plain === plain); if (hit) return hit.stored; const stored = storedForm(plain); if (stored !== plain) remember(plain, stored); return stored; };
const decode = stored => { if (typeof stored !== 'string' || !stored.startsWith(STORED_PREFIX)) return stored; const hit = memo.find(m => m.stored === stored); if (hit) return hit.plain; const plain = readStored(stored); if (plain !== stored) remember(plain, stored); return plain; };
const PATCHED = Symbol.for('yairpg.saveStorageCodec');
// Patches the storage class prototype once (never the instance: assigning a property
// on a Storage would create a stored key). Returns the storage so a call can wrap its use.
// Any earlier wrapper (the desktop host's setItem hook) stays in the chain.
export function installSaveStorageCodec(storage) {
    const proto = storage && Object.getPrototypeOf(storage);
    if (!proto || proto[PATCHED] || typeof proto.getItem !== 'function' || typeof proto.setItem !== 'function') return storage;
    const get = proto.getItem, set = proto.setItem;
    Object.defineProperties(proto, {
        [PATCHED]: {value: true},
        getItem: {configurable: true, writable: true, value: function getItem(key) { return decode(get.call(this, key)); }},
        setItem: {configurable: true, writable: true, value: function setItem(key, value) { return set.call(this, key, encode(String(value))); }},
        // Raw stored string, for hosts that mirror bytes and for the size guard.
        getStoredItem: {configurable: true, writable: true, value: function getStoredItem(key) { return get.call(this, key); }},
        // Characters a plain value will occupy once stored.
        storedLength: {configurable: true, writable: true, value: function storedLength(value) { return encode(String(value)).length; }},
    });
    return storage;
}
