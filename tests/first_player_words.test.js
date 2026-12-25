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

test('the price of the kit and of Ada’s help is written the way the purse is', async () => {
    const {readFileSync} = await import('node:fs');
    const read = file => readFileSync(new URL('../src/' + file, import.meta.url), 'utf8');
    assert.doesNotMatch(read('main.js'), /50-coin|-coin kit debt|50 coins on return|receive 10 coins/);
    assert.doesNotMatch(read('village_career_ui.js'), /\} coins/);
    assert.doesNotMatch(read('home_building_panel.js'), /Ada[^']*2 coins|2 coins per contribution|Earned wages: [^.]*coins/);
    assert.doesNotMatch(read('home_staff.js'), /two coins per completed/);
});

test('a bed says how fast the night goes and that nobody wakes you', async () => {
    const {sleepWords} = await import('../src/number_format.js');
    assert.equal(sleepWords('Take a nap', 6), 'Take a nap · time runs 6× as fast until you press Wake up');
});
