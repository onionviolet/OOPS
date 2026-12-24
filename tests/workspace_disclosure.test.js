import test from 'node:test';
import assert from 'node:assert/strict';
import {createReferenceDiscovery, createReferenceDisclosure} from '../src/workspace_disclosure.js';
import {createDom} from '../scripts/headless/dom.mjs';

test('empty references disclose no navigation and do not mutate native facts', () => {
    const discover = createReferenceDiscovery(), facts = Object.freeze({bestiary:false, books:false, magic:false});
    assert.deepEqual([...discover(facts)], []);
});

test('earned records stay known during native list refresh and are derived again on restore', () => {
    const discover = createReferenceDiscovery();
    assert.deepEqual([...discover({books:true})], ['books']);
    assert.deepEqual([...discover({books:false})], ['books']);
    const restored = createReferenceDiscovery();
    assert.deepEqual([...restored({bestiary:true, books:true, magic:false})], ['bestiary','books']);
    assert.deepEqual([...createReferenceDiscovery()({books:false})], [], 'another character does not inherit the previous session');
});

test('a tab not yet come across is off screen and unnamed, then appears', () => {
    const doc = createDom().document, tab = doc.createElement('button'), facts = {bestiary: false};
    tab.id = 'journal_show_bestiary'; tab.textContent = 'Bestiary'; 
    const view = createReferenceDisclosure({root: {getElementById: id => id === tab.id ? tab : null}, read: () => facts});
    assert.equal(tab.hidden, true); assert.equal(tab.textContent, '???????');
    facts.bestiary = true; view.render();
    assert.equal(tab.hidden, false); assert.equal(tab.textContent, 'Bestiary');
});
