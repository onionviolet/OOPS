// Every way an item reaches the hero's bag must leave a line in the item log, unless it was theirs already.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {join, relative} from 'node:path';
import {stageItemLog} from '../src/acquisition.js';
import {giveFoundItem} from '../src/gameplay_transactions.js';
import {emptyHomes, planHome} from '../src/home_model.js';
import {homeKey} from '../src/home_content.js';
import {boot} from '../scripts/headless/runner.mjs';

const key = (id, quality) => JSON.stringify(quality ? {id, quality} : {id});
const row = (id, number, quality = 0) => ({id, number, quality_highest: quality, quality_lowest: quality});
const stage = (log, acquisitions, bags) => stageItemLog(log, acquisitions, {before: {}, after: {}, ...bags}, JSON.parse);

test('an item the log has never held is logged even when its action forgot to say so', () => {
    const log = {Apple: row('Apple', 2)};
    assert.deepEqual(stage(log, [], {before: {[key('Apple')]: 2}, after: {[key('Apple')]: 2, [key('Iron ore')]: 3}}),
        {...log, 'Iron ore': row('Iron ore', 3)});
    assert.deepEqual(stage({}, [], {after: {[key('Rat pelt', 60)]: 1, [key('Rat pelt', 90)]: 2}})['Rat pelt'],
        {id: 'Rat pelt', number: 3, quality_highest: 90, quality_lowest: 60});
});

test('declared finds count once, and goods handed back leave a known count alone', () => {
    const plan = {gameplay: {player: {inventory: {[key('Iron ore')]: 1}, skills: {}, reputation: {}}}};
    giveFoundItem(plan, key('Iron ore'), 2);
    assert.equal(plan.gameplay.player.inventory[key('Iron ore')], 3);
    const log = {'Iron ore': row('Iron ore', 1)}, bags = {before: {[key('Iron ore')]: 1}, after: plan.gameplay.player.inventory};
    assert.equal(stage(log, plan.acquisitions, bags)['Iron ore'].number, 3);
    assert.equal(stage({}, plan.acquisitions, bags)['Iron ore'].number, 2, 'a first find is not counted twice');
    assert.deepEqual(stage(log, [], bags), log, 'undeclared goods of a known kind were theirs already');
});

test('taking gear off, putting it on or giving a copy its own mark is no find', () => {
    const plain = key('Sword', 80), marked = JSON.stringify({id: 'Sword', quality: 80, e2_instance: 'copy.1'});
    assert.deepEqual(stage({}, [], {after: {[plain]: 1}, wornBefore: [plain]}), {});
    assert.deepEqual(stage({}, [], {before: {[plain]: 1}, wornAfter: [plain]}), {});
    assert.deepEqual(stage({}, [], {before: {[plain]: 1}, after: {[marked]: 1}}), {});
    assert.equal(stage({}, [], {after: {[plain]: 2}, wornBefore: [plain]}).Sword.number, 1);
});

test('an item without a plain id never stops the save', () => {
    const odd = JSON.stringify({components: {head: 'x', handle: 'y'}});
    assert.deepEqual(stage({}, [], {after: {[odd]: 1}}), {});
});

test('a home counts what is bought or gathered, and not what comes back out of storage', () => {
    const context = {world: 'base.frontier', location: 'Village', clock: 0, sequence: 0, alive: true, ready: true, fresh: true, money: 500, resources: {},
        body: {form: 'human', ownerId: 'player', controllerId: 'player', hands: 2, mobile: true}, inventory: {[homeKey('Rough wood log')]: 20}, unspendable: [], animalElsewhere: false};
    let state = null;
    const run = request => {const r = planHome(state, request, context); state = r.state; context.sequence++; context.money = r.money; if(r.location) context.location = r.location; if(r.body) context.body = r.body; return r.items;};
    assert.ok(emptyHomes() && run({type: 'start', profile: 'homeowner'}).every(item => !item.returned));
    run({type: 'deposit', home: 'cottage', key: homeKey('Rough wood log')});
    assert.deepEqual(run({type: 'withdraw', home: 'cottage', key: homeKey('Rough wood log')}), [{key: homeKey('Rough wood log'), amount: 1, returned: true}]);
    assert.ok(run({type: 'remove', home: 'cottage', slot: 'blanket'}).every(item => item.returned));
});

test('in the game, a handover nobody declared still reaches the log, and saves', async t => {
    const g = await boot(null, {seed: 5}); t.after(() => g.close());
    const give = async (id, amount) => {const i = g.internals, state = structuredClone(i.expansionState), gameplay = i.gameplaySnapshot(), bag = gameplay.player.inventory;
        state.sequence++; bag[key(id)] = (bag[key(id)] || 0) + amount;
        i.persistExpansion({state, gameplay, external: {money: i.character.money}}); return (await g.save()).item_log;};
    assert.equal((await g.save()).item_log['Iron ore'], undefined);
    assert.equal((await give('Iron ore', 3))['Iron ore'].number, 3);
    const bread = (await g.save()).item_log['Stale bread'].number;
    assert.equal((await give('Stale bread', 1))['Stale bread'].number, bread, 'known goods handed back are not a second find');
    await g.reload();
    assert.equal((await g.save()).item_log['Iron ore'].number, 3);
    assert.deepEqual(g.errors, []);
});

// A new raw handover fails here. A find uses giveFoundItem. Goods that were the hero's already join this list, with the reason.
const HANDED_BACK = {
    'src/absorb_p23/host_joins/tranche_two.js': 'the gear a swap takes off',
    'src/absorb_p23/salvage/salvage.js': 'the same garment with its own mark',
    'src/book_world_paradise_drying.js': 'pieces off the drying rack',
    'src/drainage_site.js': 'the rope untied from the gate',
    'src/home_domain.js': 'goods out of home storage, and costs',
    'src/owned_place_clock_host.js': 'a portion off the hearth shelf, and costs',
    'src/main.js': 'a marked copy, gear a hotkey takes off, a practice reward of XP',
};
test('no action hands the hero an item without declaring it or saying why', () => {
    const root = join(import.meta.dirname, '..'), found = {}, skippers = [];
    const walk = dir => {for(const entry of readdirSync(dir, {withFileTypes: true})) {
        const path = join(dir, entry.name);
        if(entry.isDirectory()) {if(entry.name !== 'world_packs') walk(path); continue;}
        if(!entry.name.endsWith('.js')) continue;
        const text = readFileSync(path, 'utf8'), name = relative(root, path);
        for(const call of text.matchAll(/applyGameplayEffect\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)/g)) {
            const near = text.slice(call.index, call.index + call[0].length + 160), args = call[0];
            if(!/['"]player['"]/.test(args) || /['"](xp|reputation)['"]/.test(args) || /['"]player['"], ?true\)$/.test(args)) continue;
            if(/acquisitions/.test(near) || /acquisitions: result\.effects/.test(text.slice(call.index, call.index + 600))) continue;
            found[name] = (found[name] || 0) + 1;
        }
        for(const call of text.matchAll(/character\.addToInventory\([^;\n]*, ?true\);/g)) skippers.push(`${name}: ${call[0].slice(0, 60)}`);
    }};
    walk(join(root, 'src'));
    assert.deepEqual(found, {
        'src/absorb_p23/host_joins/tranche_two.js': 1, 'src/absorb_p23/salvage/salvage.js': 1, 'src/book_world_paradise_drying.js': 1,
        'src/drainage_site.js': 1, 'src/home_domain.js': 1, 'src/main.js': 3, 'src/owned_place_clock_host.js': 1,
    }, `Use giveFoundItem for a find. Handed back today: ${JSON.stringify(HANDED_BACK, null, 1)}`);
    assert.equal(skippers.length, 2, `Only the saved bag's own reload and the developer start skip the log: ${skippers.join(' | ')}`);
});

test('the straight way into the bag tells a find from goods that were already the hero\'s', async t => {
    const g = await boot(null, {seed: 5}); t.after(() => g.close());
    const hero = g.internals.character, row = async id => (await g.save()).item_log[id];
    const before = (await row('Stale bread')).number;
    hero.addToInventory([{item_id: 'Stale bread', count: 2}], false, {returned: true});
    assert.equal((await row('Stale bread')).number, before, 'handed back');
    hero.addToInventory([{item_id: 'Stale bread', count: 2}]);
    assert.equal((await row('Stale bread')).number, before + 2, 'found');
    hero.addToInventory([{item_id: 'Iron ingot', count: 1}, {item_id: 'Iron ingot', count: 2}], false, {returned: true});
    assert.equal((await row('Iron ingot')).number, 3, 'never held before, so the whole handover is logged');
    // Cancelling a repair by hand gives back unused materials through this same door.
    const main = readFileSync(join(import.meta.dirname, '../src/main.js'), 'utf8');
    assert.match(main, /returnItem:\(id,count\)=>character\.addToInventory\(\[\{item_id:id,count\}\],false,\{returned:true\}\)/);
});
