import test from 'node:test';
import assert from 'node:assert/strict';
const {lotmHomeView, shutReasonLines, shutReasonGroups} = await import('../src/lotm_home_household.js');
test('shut acts that share one reason read as one line with a count, a different reason stays', () => {
    const shut = reason => ({eligible: false, reason});
    assert.deepEqual(shutReasonLines([shut('Home: not enough pence'), shut('Home: not enough pence'), shut('Home: not enough pence')]), ['Not enough pence for any of these.']);
    assert.deepEqual(shutReasonLines([shut('Home: not enough pence'), shut('Home: not enough pence'), shut('Home: work at the flat.'), {eligible: true, reason: ''}]), ['Not enough pence for 2 of these.', 'Work at the flat.']);
    assert.deepEqual(shutReasonLines([shut('Home: not enough pence')]), ['Not enough pence']);
    assert.deepEqual(shutReasonLines(undefined), []);
    // A count stays when only some acts are shut, so it cannot be read as a price threshold for all of them.
    assert.deepEqual(shutReasonLines([shut('Home: not enough pence'), shut('Home: not enough pence'), {eligible: true, reason: ''}]), ['Not enough pence for 2 of these.']);
    // Each shut button's title is the covering line, so the shared sweeper sees those words beside it and stays quiet.
    const {lineFor} = shutReasonGroups([shut('Home: not enough pence'), shut('Home: not enough pence'), shut('Home: work at the flat.')]);
    assert.equal(lineFor.get('Home: not enough pence'), 'Not enough pence for 2 of these.');
    assert.equal(lineFor.get('Home: work at the flat.'), 'Work at the flat.');
});

const pack = {
    leadLife: {profile: {start: 'fx.place.flat'}},
    places: [{id: 'fx.place.flat', name: 'Moretti flat'}],
    people: [{id: 'fx.klein', indexId: 'lotm.person.klein-moretti', name: 'Klein Moretti'}, {id: 'fx.benson', indexId: 'lotm.person.benson', name: 'Benson'}, {id: 'fx.melissa', indexId: 'lotm.person.melissa', name: 'Melissa'}],
    householdActs: {stockViews: [{title: 'Groceries', knowledge: 'fx.k', rows: [{label: 'Potatoes', actor: 'player', key: 'potato'}, {label: 'Bread', actor: 'player', key: 'bread'}]}]}
};
const stateOf = (known = [], res = {}) => ({simulation: {knowledge: {player: {'fx.k': {value: 1}, ...Object.fromEntries(known.map(k => [k, {value: 1}]))}}}, actors: {player: {resources: res}}});
const ENGINE = /slice|projection|axis|duty set|standing order/i;

test('residents are filtered by what the player knows', () => {
    let v = lotmHomeView(stateOf(), {pack, duties: {items: []}});
    assert.deepEqual(v.residents.map(r => r.id), ['fx.klein']);
    v = lotmHomeView(stateOf(['book.lotm.cast.known.fx.benson', 'book.lotm.cast.met.fx.melissa']), {pack, duties: {items: []}});
    assert.deepEqual(v.residents.map(r => [r.name, r.relation]), [['Klein Moretti', 'you'], ['Benson', 'your elder brother'], ['Melissa', 'your younger sister']]);
    assert.equal(v.place.name, 'Moretti flat');
});
test('rent line comes from the rent duty item', () => {
    const due = lotmHomeView(stateOf(), {pack, duties: {items: [{id: 'lotm.rent', status: 'due', shutsIn: 2880, missed: 0}]}});
    assert.equal(due.rent.owed, 66); assert.equal(due.rent.dueIn, 2880); assert.match(due.rent.line, /5 soli 6 pence.*due in 2 days/);
    const behind = lotmHomeView(stateOf(), {pack, duties: {items: [{id: 'lotm.rent', status: 'late', shutsIn: 0, missed: 2, amount: 147, escalation: 'Your landlady knocks.'}]}});
    assert.equal(behind.rent.owed, 294, 'the week the item carries (2 Daffodil Street)'); assert.match(behind.rent.line, /2 weeks behind.*24 soli 6 pence.*Your landlady knocks/);
    const none = lotmHomeView(stateOf(), {pack, duties: {items: []}});
    assert.equal(none.rent.owed, 0);
    // The next step names what really happens, not a Pay button the panel does not have.
    assert.match(due.rent.next, /standing order pays it from your purse/); assert.match(behind.rent.next, /stays owed until it is settled/);
    const late = lotmHomeView(stateOf(), {pack, duties: {items: [{id: 'lotm.rent', status: 'due', shutsIn: 60, missed: 0, policy: 'pay_late', policyLabel: 'pay a week late'}]}});
    assert.equal(late.rent.next, 'Your standing order: pay a week late.');
});
test('empty stores read sensibly and stocked ones list counts', () => {
    assert.deepEqual(lotmHomeView(stateOf(), {pack, duties: null}).stored, []);
    assert.match(lotmHomeView(stateOf(), {pack}).lines.at(-1), /Nothing is kept here/);
    const v = lotmHomeView(stateOf([], {potato: 3, bread: 0}), {pack});
    assert.deepEqual(v.stored, [{label: 'Potatoes', count: 3}]);
});
test('no pack and no engine words', () => {
    const v = lotmHomeView(stateOf(['book.lotm.cast.known.fx.benson']), {pack, duties: {items: [{id: 'lotm.rent', status: 'due', shutsIn: 90, missed: 1}]}});
    for(const l of v.lines) assert.doesNotMatch(l, ENGINE);
    const bare = lotmHomeView({}, {});
    assert.equal(bare.residents.length, 0); assert.equal(bare.place.name, 'Your rented flat');
});
test('the view says whether Klein stands at the flat, so another house does not show the flat card', () => {
    const at = location => ({...stateOf(), simulation: {...stateOf().simulation, people: {player: {location}}}});
    assert.equal(lotmHomeView(at('fx.place.flat'), {pack}).here, true);
    assert.equal(lotmHomeView(at('fx.place.neil'), {pack}).here, false);
    assert.deepEqual(lotmHomeView(at('fx.place.neil'), {pack}).actions, [], 'no home act is offered at someone else’s house');
});
