// A save that lost its item log gets it back from what the hero holds. Run through the game's own loader, export and import.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {boot} from '../scripts/headless/runner.mjs';

const number = async (g, id) => (await g.save()).item_log?.[id]?.number || 0;
const sellAll = (g, id) => {const rows = Object.values(g.internals.character.getItems()).filter(r => r.item.id === id);
    g.internals.character.removeFromInventory(rows.map(r => ({item_key: r.item.getInventoryKey(), item_count: r.count})));};

test('an ordinary save without a log is mended on import, and selling the last pelt keeps the discovery', async t => {
    const g = await boot(null, {seed: 5}); t.after(() => g.close());
    g.internals.character.addToInventory([{item_id: 'Rat pelt', count: 6}]); await g.step(1);
    const save = await g.save(), whole = await number(g, 'Rat pelt');
    assert.equal(whole, 6);
    delete save.item_log;
    await g.load(save);
    assert.equal(await number(g, 'Rat pelt'), 6);
    await g.importFile(await g.exportFile());
    assert.equal(await number(g, 'Rat pelt'), 6, 'an export and import count nothing twice');
    sellAll(g, 'Rat pelt'); await g.step(1); await g.save(); await g.reload();
    assert.equal(await number(g, 'Rat pelt'), 6);
    assert.deepEqual(g.errors, []);
});

test('an empty log is a real answer, not a missing one', async t => {
    const g = await boot(null, {seed: 5}); t.after(() => g.close());
    g.internals.character.addToInventory([{item_id: 'Rat pelt', count: 2}]); await g.step(1);
    const save = await g.save(); save.item_log = {};
    await g.load(save);
    assert.equal(await number(g, 'Rat pelt'), 0);
});
