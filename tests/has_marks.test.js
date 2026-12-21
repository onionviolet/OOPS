// The page's broad :has() rules are swapped for marks that this module keeps true, so a tick's edits do not restyle everything.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createDom} from '../scripts/headless/dom.mjs';
import {keepHasMarks, markSelector, strength} from '../src/ui/has_marks.js';

const mark = selector => { const asked = []; const out = markSelector(selector, (owner, question) => { asked.push([owner, question]); return asked.length; }); return {out, asked}; };

test('strength counts a selector as the cascade does: ids, then classes and attributes, then tags', () => {
    assert.deepEqual(strength('#a .b[data-c="x y"] > span'), [1, 2, 1]);
    assert.deepEqual(strength('.a, #b, i'), [1, 0, 0], 'the strongest of a list');
    assert.deepEqual(strength('.a:not(.b, #c)'), [1, 1, 0], ':not() counts its strongest argument');
    assert.deepEqual(strength('.a:where(#b)'), [0, 1, 0], ':where() counts for nothing');
    assert.deepEqual(strength('[data-a="]"]'), [0, 1, 0], 'a bracket inside quotes does not end the attribute');
});

test('a page-wide question becomes a mark of the same strength; the rest of the selector is untouched', () => {
    const {out, asked} = mark('body:has(#main[data-on="1"]) #nav > button:hover');
    assert.deepEqual(asked, [['body', '#main[data-on="1"]']]);
    assert.equal(out, 'body:is([data-has~="1"], #_._) #nav > button:hover');
    assert.deepEqual(strength('[data-has~="1"], #_._'), strength('#main[data-on="1"]'));
    assert.deepEqual(mark('#a:not(:has(> .b)) .c').asked, [['#a', '> .b']]);
});

test('questions the marks could not answer exactly keep the browser\'s own :has()', () => {
    for (const same of ['.row:has(.x) b', 'body:has(button:hover) p', 'body:has(li:first-child) p', '#a:has(> i) p', 'body:has(.a:has(.b)) p', '#tools:has(+ #list) b', '#a:has(~ .b[data-c="1"]) p', '#a:has(.b + .c) p', ':is(#a .b:has(.c)) p'])
        assert.deepEqual(mark(same), {out: same, asked: []}, same);
});

test('marks follow the page: added, moved out, changed attribute; an edit that answers nothing asks nothing', () => {
    const dom = createDom(); dom.loadHTML('<html><body><div id="board"><div id="left"></div><div id="right"></div><p id="log"></p></div></body></html>');
    const doc = dom.document, $ = id => doc.getElementById(id), rule = selectorText => ({selectorText});
    const rules = [rule('#board:has(#left .open) p'), rule('#right:has([data-on="1"]) p'), rule('.row:has(.open) p')];
    Object.defineProperty(doc, 'styleSheets', {value: [{cssRules: rules}, {get cssRules() { throw Error('another origin'); }}], configurable: true});
    const had = globalThis.MutationObserver; let tell; globalThis.MutationObserver = class { constructor(f) { tell = f; } observe() {} takeRecords() { return []; } };
    try {
        assert.equal(keepHasMarks(doc).length, 2);
        assert.match(rules[0].selectorText, /data-has~="1"/); assert.match(rules[1].selectorText, /data-has~="2"/); assert.equal(rules[2].selectorText, '.row:has(.open) p');
        const marks = () => [$('board'), $('right')].map(el => el.getAttribute('data-has')), child = (target, addedNodes, removedNodes = []) => tell([{type: 'childList', target, addedNodes, removedNodes}]);
        assert.deepEqual(marks(), [null, null]);
        const node = doc.createElement('b'); node.className = 'open'; $('left').append(node); child($('left'), [node]); assert.deepEqual(marks(), ['1', null], 'added');
        $('right').append(node); child($('left'), [], [node]); child($('right'), [node]); assert.deepEqual(marks(), [null, null], 'moved out of the box the question names');
        node.setAttribute('data-on', '1'); tell([{type: 'attributes', target: node, attributeName: 'data-on', oldValue: null}]); assert.deepEqual(marks(), [null, '2'], 'attribute set');
        let asked = 0; const ask = doc.querySelectorAll.bind(doc); doc.querySelectorAll = selector => { asked++; return ask(selector); };
        const line = doc.createElement('i'); $('log').append(line); child($('log'), [line]); tell([{type: 'attributes', target: line, attributeName: 'class', oldValue: ''}]); assert.equal(asked, 0, 'a log line asks nothing');
    } finally { globalThis.MutationObserver = had; }
});

test('code that edits and then focuses or measures in the same handler finds the marks already right', () => {
    const dom = createDom(); dom.loadHTML('<html><body><div id="board"><i id="late"></i></div></body></html>'); const doc = dom.document, board = doc.getElementById('board');
    let waiting = [], called = 0; class Element { get scrollTop() { return board.getAttribute('data-has'); } focus() { called++; return board.getAttribute('data-has'); } }
    Object.defineProperty(doc, 'styleSheets', {value: [{cssRules: [{selectorText: '#board:has(.open) p'}]}], configurable: true}); Object.defineProperty(doc, 'defaultView', {value: {Element, HTMLElement: Element}, configurable: true});
    const had = globalThis.MutationObserver; globalThis.MutationObserver = class { observe() {} takeRecords() { const r = waiting; waiting = []; return r; } };
    try {
        keepHasMarks(doc); const el = new Element(), late = doc.getElementById('late'), set = (name, was) => { late.className = name; waiting.push({type: 'attributes', target: late, attributeName: 'class', oldValue: was}); };
        assert.equal(el.scrollTop, null); set('open', ''); assert.equal(board.getAttribute('data-has'), null, 'the observer has not been told yet');
        assert.equal(el.scrollTop, '1', 'reading a position catches up first'); set('', 'open'); assert.equal(el.focus(), null, 'so does focus'); assert.equal(called, 1);
    } finally { globalThis.MutationObserver = had; }
});

test('a host without style sheets or a MutationObserver is left alone', () => {
    assert.deepEqual(keepHasMarks(undefined), []); assert.deepEqual(keepHasMarks({}), []);
});
