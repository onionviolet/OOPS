import test from 'node:test';
import assert from 'node:assert/strict';
import {moneyText, bindLocalMoney, bindDenominationKnowledge} from '../src/reveal_chain.js';
import {localMoneyLabel} from '../src/ui/local_money_label.js';
import {planHome} from '../src/home_model.js';
import '../src/lotm_home_world.js'; // registers Tingen as a world with homes, so the refusal below is the beginning's own
import {effectDescription} from '../src/ui/effect_words.js';

const context = world => ({world, location: 'Village', clock: 0, sequence: 0, alive: true, ready: true, fresh: true, money: 480,
    body: {form: 'human', ownerId: 'player', controllerId: 'player', hands: 2, mobile: true}, inventory: {}, unspendable: [], animalElsewhere: false, resources: {}});

test('plain money text uses the money of the world the character is in, as the purse does', () => {
    let world = 'book.lotm.tingen';
    bindDenominationKnowledge(() => true);
    bindLocalMoney(amount => localMoneyLabel(amount, world));
    try {
        assert.equal(moneyText(480), '480 pence');
        assert.equal(moneyText(1), '1 penny');
        assert.equal(moneyText(0), '0 pence');
        world = 'base.frontier';
        assert.equal(moneyText(480), '48C');
        world = 'book.hp.lead.world';
        assert.equal(moneyText(480), '48C', 'a world with no money of its own keeps the shared coins');
    } finally { bindLocalMoney(() => null); }
});

test('a home beginning belongs to the Village and no other world can take one', () => {
    for (const request of [{type: 'start', profile: 'homeowner'}, {type: 'start', profile: 'bird'}, {type: 'ordinary'}]) {
        assert.throws(() => planHome(null, request, context('book.lotm.tingen')), /beginning/);
        assert.ok(planHome(null, request, context('base.frontier')).state);
    }
});

test('the tonic line is worded on screen and the effect keeps the text its save is checked against', () => {
    const stored = 'An observed original herbal preparation; a new dose replaces the old one.';
    const effect = Object.freeze({id: 'Crafted herbal preparation', description: stored, craftExposure: {}});
    assert.equal(effectDescription(effect), 'You drank a tonic you mixed. If you drink another, it replaces this one.');
    assert.equal(effect.description, stored);
    assert.doesNotMatch(effectDescription({id: 'Herbal overdose', description: 'The body was still full of the last preparation.', craftExposure: {}}), /last/, 'a first drink has no last one');
    assert.equal(effectDescription({id: 'Warm meal', description: 'Warm.'}), 'Warm.');
    assert.equal(effectDescription({id: 'Bare'}), '');
});

test('a price that belongs to another world keeps that world\'s money wherever you read it', () => {
    bindDenominationKnowledge(() => true);
    bindLocalMoney((amount, worldId) => localMoneyLabel(amount, worldId || 'book.lotm.tingen')); // as main.js binds it, standing in Tingen
    try {
        assert.equal(moneyText(12), '12 pence');
        assert.equal(moneyText(12, 'base.frontier'), '1C 2W', 'the Village room is still rented in Village coins');
        assert.equal(moneyText(12, 'book.lotm.tingen'), '12 pence');
    } finally { bindLocalMoney(() => null); }
});
