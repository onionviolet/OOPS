import assert from 'node:assert/strict';
import test from 'node:test';
import {beginGuRefinement, stepGuRefinement} from '../src/gu_refinement.js';
import {guResist, willContest} from '../src/gu_will_contest.js';

const specimen = {
    id: 'academy.chipped-light', kind: 'little-light', rank: 1, holder: 'player', alive: true,
    traits: {wing: 'chipped'}, imprint: {by: 'elder', strength: 1, at: 6},
    hostility: {by: 'former-keeper', strength: 7}, provenance: {loan: 'academy.loan'},
};
const recipe = {
    id: 'marked-claim', revision: 1, kind: specimen.kind, rank: specimen.rank, precursorKind: specimen.kind, claim: 'marked',
    stages: [{id: 'wear_will', inputs: [{material: 'essence', amount: 12}], onPrecursorControlFailure: 'wary'}],
};
const world = gu => ({gu: [gu], attempts: [], stocks: {player: {essence: 30}}});
const begin = (world, id) => beginGuRefinement(world, {id, refiner: 'player', recipe, precursor: specimen.id, at: 20});

test('a former keeper’s hostility, a current imprint, and the Gu’s own will contribute separately', () => {
    assert.deepEqual(guResist(specimen).map(row => [row.source, row.strength]), [['gu', 8], ['mark', 6], ['hostility', 7]]);
    const quote = gu => willContest({gu, refiner: {rank: 1}, ceiling: 12});
    assert.ok(quote(specimen).odds < quote({...specimen, hostility: undefined}).odds);
    assert.ok(quote({...specimen, imprint: undefined}).odds > quote(specimen).odds);
    assert.deepEqual(guResist(specimen, 'former-keeper').map(row => row.source), ['gu', 'mark']);
});

test('foreign mortal claim binds the exact living Gu and preserves its identity when a hold fails or succeeds', () => {
    const pending = begin(world(specimen), 'first');
    const failed = stepGuRefinement(JSON.parse(JSON.stringify(pending)), 'first', {controlFailed: true});
    assert.deepEqual(failed.gu, [{...specimen, wary: 1}]);
    assert.equal(failed.stocks.player.essence, 18);
    const claimed = stepGuRefinement(begin(failed, 'second'), 'second');
    assert.deepEqual(claimed.gu, [{id: specimen.id, kind: specimen.kind, rank: 1, holder: 'player', alive: true,
        traits: specimen.traits, imprint: {by: 'player', strength: 1, at: 20},
        provenance: {...specimen.provenance, claim: {recipe: recipe.id, revision: recipe.revision}}}]);
    assert.equal(claimed.stocks.player.essence, 6);
    assert.equal(claimed.attempts[1].product, specimen.id);
    assert.throws(() => begin(claimed, 'third'), /living precursor/);
});

test('marked refinement cannot claim a vital or Immortal Gu, replace a missing or wrong specimen, or work outside custody', () => {
    for(const change of [{vitalMaster: 'elder'}, {uniqueKey: 'single'}, {id: 'substitute'}, {alive: false},
        {holder: 'elder'}, {imprint: undefined}, {wild: true}]) {
        assert.throws(() => begin(world({...specimen, ...change}), 'invalid'), /living precursor/);
    }
    const pending = begin(world(specimen), 'pending');
    pending.gu[0].holder = 'elder';
    const unavailable = stepGuRefinement(pending, 'pending');
    assert.equal(unavailable.attempts[0].cause, 'precursor-unavailable');
    assert.equal(unavailable.stocks.player.essence, 30);
    assert.deepEqual(unavailable.gu, [{...specimen, holder: 'elder'}]);
});
