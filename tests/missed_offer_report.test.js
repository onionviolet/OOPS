// W-OOPS3 (Dec 14): an offer that lapses names what the player could have done,
// and the bench shower stays open long enough to notice during live play.
import test from 'node:test';
import assert from 'node:assert/strict';
import {eventFeed} from '../src/event_feed.js';
import {createExpansionState} from '../src/expansion_engine.js';
import {initializeExpedition, expeditionRegistry as registry} from '../src/expedition_content.js';
import {simulationDefinitions} from '../src/simulation_content.js';

const withShower = (status, responses) => {
    const state = initializeExpedition(createExpansionState(7));
    state.simulation = {knowledge: {player: {}}, people: {}, log: [], ...state.simulation, events: {'occurrence:1': {id: 'occurrence:1', definitionId: 'village.shower', actorId: 'player',
        discoveredBy: ['player'], at: 100, status, mode: 'offer', expiresAt: 150, label: 'A short shower reaches the Village workbench', responses}}};
    state.clock = 3000;
    return state;
};
const news = state => eventFeed(state, registry).news.map(n => n.text).join('|');

test('a lapsed offer names the choices that were missed', () => {
    const text = news(withShower('expired', [{id: 'cover', label: 'Cover the bench · 1 coin'}, {id: 'wait', label: 'Let it dry naturally'}]));
    assert.match(text, /opportunity has passed \(you could have chosen: Cover the bench · 1 coin or Let it dry naturally\)\./);
});
test('an offer without labelled responses keeps the plain line', () => {
    assert.match(news(withShower('expired', [{id: 'wait'}])), /opportunity has passed\./);
});
test('the bench shower lasts long enough to see in live play (over a real minute at one game minute per second)', () => {
    const shower = simulationDefinitions.events.find(e => e.id === 'village.shower');
    assert.ok(shower.lifetime >= 60, `lifetime ${shower.lifetime}`);
});
