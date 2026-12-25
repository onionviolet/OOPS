// What a first-time player tripped over: the words beside a person, a refusal, a price or a bed.
import test from 'node:test';
import assert from 'node:assert/strict';

test('Hesk stops eyeing you with curiosity once he trusts you', async () => {
    const {knownLook} = await import('../src/talk_dialogue_host.js');
    const seen = 'You see an older man with white hair. He eyes you with curiosity.';
    assert.equal(knownLook(seen, undefined), seen);
    assert.equal(knownLook(seen, 0), seen, 'he still hardly knows you');
    assert.equal(knownLook(seen, 2), 'You see an older man with white hair. He nods when he sees it’s you.');
    assert.equal(knownLook(seen, 4), 'You see an older man with white hair. He smiles when he sees it’s you.');
    assert.match(knownLook(seen, -1), /He gives you a short nod and no more\.$/);
    assert.equal(knownLook('A trader.', 9), 'A trader.', 'nobody else’s look changes');
});

test('a refused home action says what to do in plain words', async () => {
    const {homeRefusal} = await import('../src/home_model.js');
    assert.equal(homeRefusal({alive: true, ready: false, writable: true}), 'finish what you’re doing first');
    assert.equal(homeRefusal({alive: true, ready: true, writable: false}), 'this tab can’t save. Go back to the one you play in');
    assert.equal(homeRefusal({alive: false}), 'you can’t do that right now');
});
