import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {patronOffer, quotePatron, readStanding, settlePatron, createStanding, termsText, validateRow} from '../src/patronage.js';
import {patronageCases, villagePatronage as row} from '../src/data/patronage.js';
import {applyVillagePatronage, villagePatronView} from '../src/village_patronage.js';
import {migrateVillageCareer, resolveVillageKit, beginVillageShift, finishVillageShift} from '../src/village_career.js';

const legacy = JSON.parse(readFileSync(new URL('./fixtures/patronage/legacy-career.json', import.meta.url)));
const facts = {promoted: true, clear: true, returned: 2, keptKit: false};
const answer = (standing, f, choice) => settlePatron(row, standing, f, choice, quotePatron(row, standing, f, choice).fingerprint);

test('held-out rows cover several worlds, cite census ids, validate, and use several aid kinds', () => {
    assert.ok(new Set(patronageCases.map(c => c.world)).size >= 3);
    for (const c of patronageCases) {
        validateRow(c);
        assert.ok(c.sources.length && c.sources.every(([id, loc]) => id && loc));
        assert.ok(c.sources.every(([, loc]) => loc.split(' ').length < 15), 'locators are not quotations');
    }
    assert.ok(new Set(patronageCases.flatMap(c => c.aid.map(a => a.kind))).size >= 3);
});
test('an offer waits, previews price and obligation, and settles once through a quoted receipt', () => {
    const none = createStanding();
    assert.ok(patronOffer(row, none, facts));
    assert.equal(patronOffer(row, none, {...facts, clear: false}), false);
    assert.match(termsText(row), /10 coins now.*two more completed patrol rounds.*withdraws/);
    const q = quotePatron(row, none, facts, 'accept');
    assert.deepEqual(q.costs, [{resource: 'coins', kind: 'price', amount: 10}]);
    assert.throws(() => settlePatron(row, none, {...facts, returned: 3}, 'accept', q.fingerprint), /Review/);
    const bound = answer(none, facts, 'accept').standing;
    assert.deepEqual(bound.rows[row.id], {state: 'bound', base: 2, granted: []});
    assert.throws(() => quotePatron(row, bound, facts, 'accept'));
    assert.deepEqual(quotePatron(row, bound, {...facts, returned: 3}, 'review').effects, []);
    const due = answer(bound, {...facts, returned: 4}, 'review');
    assert.equal(due.standing.rows[row.id].state, 'settled');
    assert.deepEqual(due.standing.rows[row.id].granted, [{kind: 'resource', ref: 'coins', amount: 40}]);
    assert.deepEqual(quotePatron(row, due.standing, {...facts, returned: 9}, 'review').effects, []);
});
test('souring stops aid and keeps what was issued; declining closes the offer', () => {
    const bound = answer(createStanding(), facts, 'accept').standing;
    const sour = answer(bound, {...facts, returned: 9, keptKit: true}, 'review').standing;
    assert.equal(sour.rows[row.id].state, 'soured');
    assert.deepEqual(quotePatron(row, sour, {...facts, returned: 9}, 'review').effects, []);
    const no = answer(createStanding(), facts, 'decline').standing;
    assert.equal(patronOffer(row, no, facts), false);
});
test('standing validation rejects unknown rows and states; absent standing is empty', () => {
    assert.deepEqual(readStanding([row], undefined), createStanding());
    assert.throws(() => readStanding([row], {schema: 'patronage@1', rows: {x: {state: 'bound', base: 0, granted: []}}}));
    assert.throws(() => readStanding([row], {schema: 'patronage@1', rows: {[row.id]: {state: 'owned', base: 0, granted: []}}}));
});
test('a legacy career loads unchanged, gets an offer, and the Village flow pays through the purse', () => {
    const career = migrateVillageCareer({village_career: legacy});
    assert.equal(career.patronage, undefined);
    const view = villagePatronView(career);
    assert.equal(view.state, 'offer');
    const save = {village_career: career, character: {money: 5}};
    assert.throws(() => applyVillagePatronage(save, 'patron:accept', view.fingerprint), /10 coins/);
    save.character.money = 100;
    const took = applyVillagePatronage(save, 'patron:accept', view.fingerprint);
    assert.equal(save.character.money, 90);
    assert.equal(took.coins, -10);
    let c = save.village_career;
    for (let i = 0; i < 2; i++) {
        c = resolveVillageKit(finishVillageShift(beginVillageShift(c), true), 'return');
        save.village_career = migrateVillageCareer({village_career: c});
        const r = applyVillagePatronage(save, 'review');
        if (i === 0) assert.deepEqual(r, {lines: [], coins: 0});
        else { assert.equal(r.coins, 40); assert.match(r.lines[0], /comes due/); }
        c = save.village_career;
    }
    assert.equal(save.character.money, 130);
    assert.equal(villagePatronView(c).state, 'settled');
    assert.equal(migrateVillageCareer({village_career: JSON.parse(JSON.stringify(c))}).patronage.rows[row.id].state, 'settled');
});
test('keeping a kit sours a bound patron once, with no aid', () => {
    const career = migrateVillageCareer({village_career: legacy});
    const save = {village_career: career, character: {money: 50}};
    applyVillagePatronage(save, 'patron:accept', villagePatronView(career).fingerprint);
    const kept = resolveVillageKit(finishVillageShift(beginVillageShift(save.village_career), true), 'keep');
    save.village_career = migrateVillageCareer({village_career: kept});
    const r = applyVillagePatronage(save, 'review');
    assert.equal(r.coins, 0);
    assert.match(r.lines[0], /withdraws/);
    assert.equal(villagePatronView(save.village_career).state, 'soured');
});
