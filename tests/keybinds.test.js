import test from 'node:test';
import assert from 'node:assert/strict';
import {fightRowKeys, keybindGroups, keyFor, resetKeybinds, saveKeybinds, validateKeybinds} from '../src/keybinds.js';

test('QWERTY keybinds reject conflicts within a scope and reset by row', () => {
    const stored = new Map();
    const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
        configurable: true, value: {getItem: key => stored.get(key), setItem: (key, value) => stored.set(key, value)},
    });
    try {
        assert.equal(fightRowKeys('body').join(''), 'asdfghj');
        assert.equal(fightRowKeys('powers').join(''), 'qwert');
        assert.equal(fightRowKeys('items').join(''), 'zxcvb');
        assert.match(saveKeybinds({'body:0': 'Q'}), /assigned to Powers/);
        assert.match(saveKeybinds({'body:0': '1'}), /letter/);
        assert.equal(stored.size, 0);
        assert.equal(saveKeybinds({'body:0': 'U', customization: 'V'}), '');
        assert.equal(keyFor('body:0'), 'u');
        assert.equal(keyFor('customization'), 'v');
        const saved = () => JSON.parse(stored.get('oops.keyboard.v1'));
        assert.deepEqual(saved(), {'body:0': 'u', customization: 'v'});
        assert.equal(validateKeybinds(saved())['body:0'], 'u');
        assert.equal(validateKeybinds({'body:0': 'q', customization: 'v'})['body:0'], 'a');
        assert.equal(validateKeybinds({'body:0': 'q', customization: 'v'}).customization, 'v');
        assert.equal(resetKeybinds([keybindGroups.find(group => group.id === 'body')]), '');
        assert.deepEqual(saved(), {customization: 'v'});
        assert.equal(resetKeybinds(), '');
        assert.deepEqual(saved(), {});
    } finally {
        if (original) Object.defineProperty(globalThis, 'localStorage', original);
        else delete globalThis.localStorage;
    }
});
