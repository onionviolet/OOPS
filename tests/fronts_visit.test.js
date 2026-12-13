import test from 'node:test';
import assert from 'node:assert/strict';
import {depart, ticket, receive, validateVisits} from '../src/fronts_visit.js';
import {domainRegistry} from '../src/domain_registry.js';
import '../src/fronts_visit_ui.js';

const receipt = (visit, score='win\n2 1\n36 40') =>
    ticket(visit).replace('fronts-visit','fronts-result') + '\nSlow Tide\n' + score;

test('Tinker Swarm returns once, retains its copies and can travel under a new name', () => {
    const first = depart(undefined,'Tinker Swarm','Nell');
    const result = receipt(first);
    const home = receive(first,result.replaceAll('\n','\r\n'));
    assert.equal(home.history.length,1);
    assert.equal(home.history[0].result,'win');
    assert.throws(() => receive(home,result));
    const next = depart(home,home.deck,'安妮');
    assert.equal(next.owner,first.owner);
    assert.deepEqual(next.copies,first.copies);
    assert.equal(new Set(next.copies).size,12);
    assert.notEqual(next.pending.id,first.pending.id);
    assert.throws(() => receive(next,result));
    const returned = receive(next,receipt(next,'loss\n1 1\n25 30'));
    validateVisits(returned);
    assert.deepEqual(returned.history.map(game => game.name),['Nell','安妮']);
});

test('Ferry Drift rejects a foreign ticket, changed copy, wrong rival, malformed or contradictory scores', () => {
    const state = depart(undefined,'Ferry Drift','June');
    const result = receipt(state);
    for (const bad of [result.replace(state.owner,crypto.randomUUID()), result.replace('June','Nell'),
        result.replace(state.copies[0],state.copies[1]),result.replace('Slow Tide','Ferry Drift'),
        receipt(state,'draw\n2 2\n30 30'), receipt(state,'win\n1 1\n25 30'),receipt(state,'loss\n-1 2\n1 2'),
        receipt(state,'win\n1 0\n1 2 3'),receipt(state,'win\n2 0\n1 99999999999999999999')]) {
        assert.throws(() => receive(state,bad));
    }
    assert.equal(state.history.length,0);
    assert.equal(receive(state,receipt(state,'draw\n1 1\n20 20')).history[0].result,'draw');
});

test('save domain leaves older lives untouched and rejects broken collections and repeated history', () => {
    const domain = domainRegistry.list().find(d => d.id === 'fronts_visits');
    domain.load(domain.initialState());
    domain.validate(undefined);
    assert.equal(domain.save(),undefined);
    const first = depart(undefined,'Ferry Drift','Nell');
    const home = receive(first,receipt(first));
    domain.load(JSON.parse(JSON.stringify(home)));
    assert.deepEqual(domain.save(),home);
    for (const bad of [{...home,schema:2}, {...home,deck:['Ferry Drift']}, {...home,deck:'Unknown'},
        {...home,copies:Array(12).fill(first.owner)}, {...home,history:[...home.history,...home.history]},
        {...home,pending:first.pending}]) assert.throws(() => domain.validate(bad));
    domain.load(undefined);
    assert.equal(domain.save(),undefined);
});
