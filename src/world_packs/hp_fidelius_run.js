// Later-book, authored seats drawn from B5 ch4 and B7 ch6. The previously
// tested concealment case supplies the ward, bearer and place connection.
import {advanceEngineWorld, applyEngineOps, createEngineWorld, restoreEngineWorld, startEngineWorking} from '../engine_world.js';
import {SPELL_EFFECT_LAW, spellEffectMethod} from '../spell_law.js';
import {sharedEffect} from '../spell_effects.js';
import {approachRefuge, coverageCase, discloseRefuge, refugeAccess, settleRefugeSuccession} from './hp_effect_pack.js';

const fixture = coverageCase('fidelius');
const place = 'refuge', street = 'approach', guest = 'guest', friend = 'stranger', keeper = 'keeper';
const progressKey = 'refuge_case_progress';
const config = {
    ...fixture.engine,
    shared: {...fixture.engine.shared, properties: [...fixture.engine.shared.properties, {id: progressKey, type: 'label'}]},
    host: {...fixture.engine.host, laws: [SPELL_EFFECT_LAW], effects: {read: sharedEffect}},
};
const position = (engine, actor) => engine.world.holders[actor].place;
const stage = engine => engine.world.holders[guest].properties[progressKey] ?? 'arrival';
function record(before, after, value, changed = true) {
    if ((before !== after) !== changed) throw Error('The visit did not unfold as expected.');
    return applyEngineOps(after, [{op: 'property', holder: guest, property: progressKey, value}], 'refuge-visit');
}
const move = (engine, to) => approachRefuge(engine, {actor: guest, place: to});
const admit = (engine, actor, listener) => discloseRefuge(engine, {actor, listener, place});

function create() {
    const original = createEngineWorld({...fixture.world, ...config});
    const cast = fixture.timeline[0].working;
    const pending = startEngineWorking(original, {...spellEffectMethod(cast.spells), id: cast.id, payer: cast.payer});
    return advanceEngineWorld(pending, 1).engine;
}

const steps = {
    arrival: {
        id: 'look', label: 'Look along the street', detail: 'Try to find the meeting place among the ordinary houses.',
        run(engine) {return record(engine, move(engine, place), 'unseen', false);},
    },
    unseen: {
        id: 'receive', label: 'Read the keeper’s note', detail: 'The keeper has put the address in writing for you.',
        run(engine) {return record(engine, admit(engine, keeper, guest), 'told');},
    },
    told: {
        id: 'enter', label: 'Go in through the revealed door', detail: 'You can now find the meeting place and enter it.',
        run(engine) {return record(engine, move(engine, place), 'inside');},
    },
    inside: {
        id: 'return', label: 'Meet your friend back in the street', detail: 'Your friend is waiting where you first arrived.',
        run(engine) {return record(engine, move(engine, street), 'back');},
    },
    back: {
        id: 'try-telling', label: 'Try giving your friend the address', detail: 'See whether a recipient can pass on the keeper’s secret.',
        run(engine) {return record(engine, admit(engine, guest, friend), 'refused', false);},
    },
    refused: {
        id: 'read-update', label: 'Open the Order’s later message', detail: 'Return to this street after news about the keeper.',
        run(engine) {
            const later = applyEngineOps(engine, [{op: 'property', holder: keeper, property: 'alive', value: false}], 'keeper-death-news');
            return record(later, settleRefugeSuccession(later, place), 'succeeded');
        },
    },
    succeeded: {
        id: 'tell', label: 'Give your friend the address yourself', detail: 'As a new keeper, you can now admit this listener.',
        run(engine) {return record(engine, admit(engine, guest, friend), 'shared');},
    },
    shared: {
        id: 'watch', label: 'Watch your friend find the door', detail: 'See how the newly informed visitor uses the address.',
        run(engine) {return record(engine, approachRefuge(engine, {actor: friend, place}), 'complete');},
    },
};

const results = {
    unseen: 'The houses look ordinary. You cannot find the meeting place.',
    told: 'The keeper’s own note lets you find the door.',
    inside: 'You are inside the protected meeting place.',
    back: 'Your friend sees the same ordinary houses you saw earlier.',
    refused: 'Your friend still cannot find the door. Being told let you enter, while authority to share stayed with the keeper.',
    succeeded: 'The message says the original keeper has died. The people previously told now hold the secret as keepers.',
    shared: 'Your disclosure lets your friend find the door. Your friend can enter as a recipient.',
    complete: 'Your friend finds the door and enters. Your friend learned the location after the keeper changed.',
};

function view(engine) {
    const phase = stage(engine), access = refugeAccess(engine, {actor: guest, place});
    const facts = [
        ['Where you are', position(engine, guest) === place ? 'Inside the meeting place' : 'On the street'],
        ['What you can do', access.keeper ? 'Enter and disclose the secret' : access.admitted ? 'Enter the meeting place' : 'Look along the street'],
    ];
    if (access.admitted) {
        const invited = refugeAccess(engine, {actor: friend, place});
        facts.push(['Your friend', invited.keeper ? 'A keeper' : invited.admitted ? 'An informed recipient' : 'Has yet to hear the secret']);
    }
    const step = steps[phase];
    return {facts, actions: step ? [{id: step.id, label: step.label, detail: step.detail}] : [], result: results[phase]};
}

export const hpFideliusRun = {
    title: 'Hogwarts · A secret entrusted',
    introduction: 'An optional scene from the later books. Take the seat of a visitor on a London street. Progress belongs to this visit.',
    reportResults: false,
    create,
    restore: saved => restoreEngineWorld(saved, config),
    view,
    act(engine, action) {
        const step = steps[stage(engine)];
        if (step?.id !== action) throw Error('That action is unavailable.');
        return step.run(engine);
    },
};
