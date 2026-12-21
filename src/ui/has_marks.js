// Answers the page's broad :has() questions once, instead of on every edit.
//
// A rule such as `body:has(#main_content[data-parity="r3"]) #workspace_navigation > button` asks the browser to look through the
// whole page again after every node a tick adds or removes, and then to restyle all of it: about 20 ms an edit in a first fight, dozens of
// times a second. The styles stay written with :has(). At start this module reads them, and where the asking element is a page-wide
// container it swaps `:has(X)` for a mark of the same strength, `data-has~="3"`, and keeps that mark true as the page changes.
// Anything it cannot answer exactly (hover, counting positions, neighbours, nested rules, sheets it may not read) keeps the browser's own :has().
const MARK = 'data-has';
const PAGE_WIDE = /^(body|html|:root)|#[\w-]+|\.(workspace-|parity-region|nearby-|combat-focus-view|enemy-|scene-place-head|ui-list-tools)|\[data-(region|module|main-box)/;
const UNSURE = /:(?!not\(|is\(|where\()[a-z-]+|:has\(|[+~]/; // live states, positions, emptiness, neighbours, a :has() inside a :has()

/** Walks a selector and calls back with every character that is not inside quotes or an attribute's brackets. */
function walk(text, visit, from = 0) {
    let quote = '', bracket = 0;
    for (let i = from; i < text.length; i++) {
        const c = text[i];
        if (quote) { if (c === '\\') i++; else if (c === quote) quote = ''; continue; }
        if (c === '"' || c === "'") { quote = c; continue; }
        if (c === '[') bracket++; else if (c === ']') { bracket--; continue; }
        if (!bracket && visit(c, i) === false) return i;
    }
    return text.length;
}
const closing = (text, open) => { let depth = 0; return walk(text, c => { if (c === '(') depth++; else if (c === ')' && --depth === 0) return false; }, open); };
function parts(text) {
    const out = []; let depth = 0, from = 0;
    walk(text, (c, i) => { if (c === '(') depth++; else if (c === ')') depth--; else if (c === ',' && !depth) { out.push(text.slice(from, i)); from = i + 1; } });
    return [...out, text.slice(from)].map(t => t.trim()).filter(Boolean);
}

/** A selector's elements, one text each: `.a > .b:not([hidden]) c` is `.a`, `.b:not([hidden])` and `c`. */
function elements(list) {
    return parts(list).flatMap(text => { const out = []; let depth = 0, from = 0; walk(text, (c, i) => { if (c === '(') depth++; else if (c === ')') depth--; else if (!depth && /[\s>+~]/.test(c)) { out.push(text.slice(from, i)); from = i + 1; } }); return [...out, text.slice(from)].filter(t => t.trim()); });
}
const outside = text => { let out = '', depth = 0; walk(text, c => { if (c === '(') depth++; else if (c === ')') depth--; else if (!depth) out += c; }); return out; };

/** [ids, classes, types] of the strongest selector in a list, as the cascade counts them. */
export function strength(list) {
    const one = text => {
        const s = [0, 0, 0]; let i = 0;
        while (i < text.length) {
            const rest = text.slice(i); let m;
            if (text[i] === '[') { let q = ''; let j = i + 1; for (; j < text.length && (q || text[j] !== ']'); j++) if (q ? text[j] === q : /["']/.test(text[j])) q = q ? '' : text[j]; s[1]++; i = j + 1; }
            else if ((m = rest.match(/^#[\w-]+/))) { s[0]++; i += m[0].length; }
            else if ((m = rest.match(/^\.[\w-]+/))) { s[1]++; i += m[0].length; }
            else if ((m = rest.match(/^:(not|is|where)\(/))) { const end = closing(text, i + m[0].length - 1); if (m[1] !== 'where') strength(text.slice(i + m[0].length, end)).forEach((n, k) => { s[k] += n; }); i = end + 1; }
            else if ((m = rest.match(/^[a-zA-Z][\w-]*/))) { s[2]++; i += m[0].length; }
            else i++;
        }
        return s;
    };
    return parts(list).map(one).sort((a, b) => b[0] - a[0] || b[1] - a[1] || b[2] - a[2])[0] || [0, 0, 0];
}

/** The part of a selector naming the element that asks a :has(): everything back to the last space or combinator outside brackets. */
function asker(selector, at) {
    const levels = [{from: 0, joined: false}];
    walk(selector.slice(0, at), (c, i) => {
        const level = levels.at(-1);
        if (c === '(') levels.push({from: i + 1, joined: false});
        else if (c === ')') levels.pop();
        else if (c === ',') { level.from = i + 1; level.joined = false; }
        else if (/[\s>+~]/.test(c)) { if (selector.slice(level.from, i).trim()) level.joined = true; level.from = i + 1; }
    });
    if (levels.slice(1).some(level => level.joined)) return ''; // `:is(a b:has(c))` asks about another element than the one outside
    const own = selector.slice(levels[0].from, at).replace(/^\s+/, ''); let bare = '', depth = 0;
    walk(own, (c, i) => { if (c === '(') depth++; else if (c === ')') depth--; else if (!depth) bare += c; });
    const names = own.replace(/\([^]*$/, '');
    return (own.match(/^(body|html|:root)/) || names.match(/#[\w-]+/) || [names.match(/(\.[\w-]+)+/)?.[0] || names.match(/\[data-(?:region|module|main-box)[^\]]*\]/)?.[0] || ''])[0];
}

/** Rewrites one selector. `ask(owner, question)` returns the mark's number; a question left alone keeps its :has(). */
export function markSelector(selector, ask) {
    let out = '', from = 0;
    for (;;) {
        const at = selector.indexOf(':has(', from); if (at < 0) return out + selector.slice(from);
        const end = closing(selector, at + 4), question = selector.slice(at + 5, end).trim(), owner = asker(selector, at);
        const [ids, classes, types] = strength(question), n = owner && ids + classes && /[#.[]/.test(question.replace(/\([^)]*\)/g, '')) && PAGE_WIDE.test(owner) && !UNSURE.test(question.replace(/\[[^\]]*\]/g, '')) ? ask(owner, question) : 0; // a mark counts as a class, so it cannot stand in for a bare tag
        if (n) { out += selector.slice(from, at) + `:is([${MARK}~="${n}"], ${`${'_ '.repeat(types)}${'#_'.repeat(ids)}${'._'.repeat(classes)}`.trim()})`; }
        else out += selector.slice(from, end + 1);
        from = end + 1;
    }
}

function styleRules(sheet, visit) {
    let rules; try { rules = sheet.cssRules; } catch { return; } // another origin's sheet may not be read
    for (const rule of rules || []) {
        if (rule.styleSheet) styleRules(rule.styleSheet, visit);
        else if (rule.selectorText !== undefined) visit(rule);
        else if (rule.cssRules) styleRules(rule, visit);
    }
}

// An observer hears of an edit only when the current handler has finished, but a handler may edit and then focus, scroll or measure at
// once, and the browser's own :has() is already right by then. So the marks catch up before anything that reads the layout.
const LAYOUT = {
    Element: 'getBoundingClientRect getClientRects checkVisibility scrollIntoView scrollTo scrollBy scroll scrollTop scrollLeft scrollWidth scrollHeight clientWidth clientHeight clientTop clientLeft',
    HTMLElement: 'focus offsetParent offsetTop offsetLeft offsetWidth offsetHeight innerText', Document: 'elementFromPoint elementsFromPoint', Window: 'getComputedStyle scrollTo scrollBy scroll',
};
function beforeLayout(view, catchUp) {
    for (const [type, names] of Object.entries(LAYOUT)) for (const name of names.split(' ')) {
        const owner = type === 'Window' ? view : view?.[type]?.prototype, was = owner && Object.getOwnPropertyDescriptor(owner, name);
        if (!was?.configurable) continue;
        const first = f => f && function (...args) { catchUp(); return f.apply(this, args); };
        Object.defineProperty(owner, name, was.get ? {...was, get: first(was.get), set: first(was.set)} : {...was, value: first(was.value)});
    }
}

/** Swaps the page's own style rules over and keeps the marks true. Returns the questions it answers, for checks. */
export function keepHasMarks(doc = globalThis.document) {
    if (!doc?.styleSheets || typeof MutationObserver === 'undefined') return [];
    const questions = new Map(), ask = (owner, text) => {
        let q = questions.get(text);
        if (!q) {
            const list = parts(text);
            q = {n: questions.size + 1, text, owners: new Set(), plain: list.every(t => !/^>/.test(t) && !/[\s>]/.test(t.replace(/\[[^\]]*\]|\([^]*\)/g, ''))), hits: list.map(t => t.replace(/^>\s*/, '')).join(', '), on: new Set()};
            questions.set(text, q);
        }
        q.owners.add(owner); return q.n;
    };
    for (const sheet of doc.styleSheets) styleRules(sheet, rule => {
        if (!rule.selectorText.includes(':has(')) return;
        const next = markSelector(rule.selectorText, ask); if (next !== rule.selectorText) rule.selectorText = next;
    });
    const all = [...questions.values()]; if (!all.length) return all;
    const byAttribute = new Map(), about = (name, q, who) => { if (!byAttribute.has(name)) byAttribute.set(name, new Map()); const m = byAttribute.get(name); m.set(q, m.has(q) && !(m.get(q) && who) ? '' : [m.get(q), who].filter(Boolean).join(', ')); }; // question -> who may carry it, '' for anyone
    for (const q of all) {
        q.owner = [...q.owners].join(', '); q.finds = parts(q.hits).map(t => elements(t).at(-1)).join(', '); // the last element alone: a node already moved out no longer has its old ancestors
        q.classes = new Set();
        for (const el of [...elements(q.text), ...elements(q.owner)]) {
            const who = outside(el).match(/[#.][\w-]+/g)?.join('') || '';
            for (const [, name] of el.replace(/\[[^\]]*\]/g, '').matchAll(/\.([\w-]+)/g)) q.classes.add(name);
            for (const [, name] of el.matchAll(/\[\s*([\w-]+)/g)) about(name, q, who);
        }
        about('class', q, ''); about('id', q, '');
    }
    const anyFind = all.map(q => q.finds).join(', '), marksOf = el => all.filter(q => q.on.has(el)).map(q => q.n).join(' ');
    const holds = (node, finds) => node.matches(finds) || !!node.querySelector(finds);

    // Which questions could this edit change? Most edits (a number, a log line, a meter's width) change none.
    const touched = (record, dirty) => {
        if (record.type === 'childList') {
            for (const list of [record.addedNodes, record.removedNodes]) for (const node of list) {
                if (node.nodeType !== 1 || !holds(node, anyFind)) continue;
                for (const q of all) if (!dirty.has(q) && holds(node, q.finds)) dirty.add(q);
            }
            return;
        }
        const name = record.attributeName, el = record.target; let swapped = null;
        if (name === 'class') { const was = new Set((record.oldValue || '').split(/\s+/)), is = new Set(el.classList); swapped = [...was].filter(c => !is.has(c)).concat([...is].filter(c => !was.has(c))); if (!swapped.length) return; }
        else if (record.oldValue === el.getAttribute(name)) return;
        for (const [q, who] of byAttribute.get(name) || []) if (!dirty.has(q) && (swapped ? swapped.some(c => q.classes.has(c)) : !who || el.matches(who))) dirty.add(q);
    };
    const settle = dirty => {
        const moved = new Set();
        for (const q of dirty) {
            const on = new Set();
            for (const hit of doc.querySelectorAll(q.hits)) for (let el = hit.parentElement; el && !on.has(el); el = el.parentElement) if (el.matches(q.owner) && (q.plain || el.matches(`:has(${q.text})`))) on.add(el);
            for (const el of on) if (!q.on.has(el)) moved.add(el);
            for (const el of q.on) if (!on.has(el)) moved.add(el);
            q.on = on;
        }
        for (const el of moved) { const marks = marksOf(el); if (marks) el.setAttribute(MARK, marks); else el.removeAttribute(MARK); }
    };
    settle(all);
    const follow = records => { const dirty = new Set(); for (const record of records) touched(record, dirty); if (dirty.size) settle(dirty); };
    const watch = new MutationObserver(follow);
    watch.observe(doc.documentElement, {subtree: true, childList: true, attributes: true, attributeOldValue: true, attributeFilter: [...byAttribute.keys()]});
    beforeLayout(doc.defaultView, () => { const late = watch.takeRecords(); if (late.length) follow(late); });
    return all;
}
