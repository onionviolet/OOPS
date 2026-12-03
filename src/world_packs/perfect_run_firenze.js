// The Perfect Run ch50, Firenze 2018. A separate past fragment. The
// accelerator and the unexpected return point are sourced. The fatal test
// outcome and choices are authored. The change's cause remains unresolved.
import {advanceEngineWorld, applyEngineOps, createEngineWorld, restoreEngineWorld, serializeEngineWorld} from '../engine_world.js';
import {contestBody} from '../contest_bodies.js';
import {RYAN, ATTEMPT, MEMORY, attempt, memory, stateOp} from './perfect_run_state.js';

const LAB = 'firenze.lab', BENCH = 'firenze.bench', CHAMBER = 'firenze.chamber';
const ALCHEMO = 'alchemo', PROBE = 'rabbit_probe';
const ANCHOR = 'perfect_run.anchor', TRIAL = 'perfect_run.accelerator', OBSERVATION = 'perfect_run.lab_observation';
const config = {packs: ['c.contest']};
const state = (holder, pack, value) => ({op: 'state', holder, pack, value});
const move = (holder, to) => ({op: 'move', holder, to});
const vitality = (holder, amount) => ({op: 'set', holder, quantity: 'vitality', amount});
const trial = e => e.world.holders[LAB].state[TRIAL];
const alchemo = e => e.world.holders[ALCHEMO].state[OBSERVATION];
const anchor = e => e.world.holders[RYAN].state[ANCHOR];
const op = (e, id, ops) => applyEngineOps(e, ops, 'perfect_run_firenze:' + id);
const stable = {phase: 'ready', power: false, hatchOpen: false, alarm: false};
const witness = {stableReadings: false, sawBreach: false, checkedProbe: false};

function rememberPoint(e, name) {
    // Capture the whole engine world once. Strip the previous snapshot before
    // serializing so a second point actually replaces it without nesting.
    const snapshot = serializeEngineWorld(op(e, 'replace_point', [stateOp(ANCHOR, null)]));
    return op(e, 'save_point', [stateOp(ANCHOR, {name, snapshot})]);
}

function create() {
    const initialized = op(createEngineWorld({...config, holders: [
        {id: LAB, kind: 'place'}, {id: BENCH, kind: 'place'}, {id: CHAMBER, kind: 'place'},
        contestBody(RYAN, LAB, {vitality: 1}), contestBody(ALCHEMO, LAB, {vitality: 1}),
        {id: PROBE, kind: 'thing', place: BENCH},
    ]}), 'starting_point', [
        stateOp(ATTEMPT, {result: 'Alchemo sets the accelerator up beside the Chronoradio. The rabbit probe waits on the workbench.'}),
        stateOp(MEMORY, {loops: 0, sawBreach: false, learnedPoint: false, history: []}),
        state(LAB, TRIAL, stable), state(ALCHEMO, OBSERVATION, witness),
    ]);
    const saved = rememberPoint(initialized, 'Before the trial');
    return advanceEngineWorld(saved, 720).engine;
}

const choice = (id, label, detail) => ({id, label, detail});

function actions(e) {
    if(e.world.holders[RYAN].quantities.vitality === 0) return [
        choice('reload', 'Return to the save point', 'Return after the fatal breach. What you saw stays with you.'),
    ];
    const t = trial(e);
    if(t.phase === 'ready') return [
        choice('arm', 'Load the rabbit probe', 'Set it inside the closed accelerator. Alchemo waits at the controls.'),
    ];
    if(t.phase === 'armed') return [
        choice('cancel', 'Cancel before the pulse', 'Give the probe back to the workbench. Leave the accelerator off.'),
        choice('energize', 'Ask Alchemo to start the trial', 'Wait for the reading to stabilize while the probe stays inside.'),
    ];
    if(t.phase === 'live') {
        if(memory(e).sawBreach) return [
            choice('freeze', 'Stop time and cut the power', 'Reach the switch before the hatch opens. You remember how the last trial went.'),
            choice('open', 'Lift the hatch again', 'Expose the probe again while the machine is live.'),
        ];
        return [choice('open', 'Lift the hatch', 'Check the probe after the pulse while Alchemo reads the instrument.')];
    }
    if(t.phase === 'breach') return [
        choice('read', 'Stay to read the second pulse', 'The probe has moved on its own. Stay within its reach to read the instrument.'),
        choice('withdraw', 'Back away and cut the power', 'Step out of the probe’s reach and have Alchemo shut the machine down.'),
    ];
    if(t.phase === 'off') return [
        choice('verify', 'Check the probe with Alchemo', 'Check what the two of you can actually observe with the circuit off.'),
    ];
    return [];
}

function reload(e) {
    const currentAnchor = anchor(e), restored = restoreEngineWorld(currentAnchor.snapshot, config);
    const m = memory(e);
    const result = 'You are back at the live accelerator. Its hatch is shut and Alchemo is reading the instrument. He remembers the stable readings. You remember the breach.';
    return op(restored, 'reload', [
        stateOp(ANCHOR, currentAnchor), stateOp(ATTEMPT, {result}),
        stateOp(MEMORY, {...m, loops: m.loops + 1, learnedPoint: true, history: [...m.history.slice(-11), result]}),
        state(PROBE, OBSERVATION, {turnedBeforeHatch: true}),
    ]);
}

function act(e, id) {
    if(!actions(e).some(row => row.id === id)) return e;
    if(id === 'reload') return reload(e);
    const t = trial(e), m = memory(e);
    let update = {}, ops = [], result, learned = m;
    switch(id) {
    case 'arm':
        update = {phase: 'armed'};
        result = 'The probe is behind the hatch. Alchemo’s hand is still off the switch.';
        ops = [move(PROBE, CHAMBER)];
        break;
    case 'cancel':
        update = stable;
        result = 'You take the probe back out. Alchemo leaves the accelerator off.';
        ops = [move(PROBE, BENCH)];
        break;
    case 'energize':
        update = {phase: 'live', power: true};
        result = 'The accelerator steadies. Alchemo reads the power out loud. The rabbit is still inside the chamber.';
        ops = [state(ALCHEMO, OBSERVATION, {...alchemo(e), stableReadings: true})];
        break;
    case 'open':
        update = {phase: 'breach', hatchOpen: true, alarm: true};
        result = 'A violet flash crosses the hatch. The rabbit climbs onto the bench on its own. Alchemo sees it move and calls to you over the alarm.';
        ops = [move(PROBE, BENCH), state(ALCHEMO, OBSERVATION, {...alchemo(e), sawBreach: true})];
        break;
    case 'read':
        update = {phase: 'fatal'};
        result = 'You stay by the open chamber. The probe turns on Alchemo, then on you. Neither of you survives the breach.';
        learned = {...m, sawBreach: true};
        ops = [vitality(ALCHEMO, 0), vitality(RYAN, 0)];
        break;
    case 'withdraw':
    case 'freeze':
        update = {phase: 'off', power: false, alarm: false};
        result = id === 'freeze'
            ? 'In stopped time, you reach the switch before anyone opens the hatch. When time resumes, the accelerator is quiet and the rabbit is still inside.'
            : 'You back away. Alchemo cuts the power. The alarm falls quiet and the rabbit stops moving on the bench.';
        break;
    case 'verify':
        update = {phase: 'settled'};
        result = alchemo(e).sawBreach
            ? 'Alchemo confirms that the rabbit moved before the power went off. The camera gives you no readable record.'
            : 'Alchemo confirms stable readings and a clean shutdown. He saw no breach. There is no readable footage on the probe’s camera.';
        ops = [state(ALCHEMO, OBSERVATION, {...alchemo(e), checkedProbe: true})];
        break;
    default: return e;
    }
    const next = op(advanceEngineWorld(e, e.world.clock + 1).engine, id, [
        ...ops, state(LAB, TRIAL, {...t, ...update}), stateOp(ATTEMPT, {result}),
        stateOp(MEMORY, {...learned, history: [...learned.history.slice(-11), result]}),
    ]);
    return id === 'energize' ? rememberPoint(next, 'Inside the live trial') : next;
}

function view(e) {
    const t = trial(e), m = memory(e), npc = alchemo(e);
    const inside = e.world.holders[PROBE].place === CHAMBER;
    return {facts: [
        ['Era', 'Spring 2018 · farm near Firenze'],
        ['Last known save point', m.learnedPoint ? anchor(e).name : 'Before the trial'],
        ['Returns', String(m.loops)],
        ['Ryan', e.world.holders[RYAN].quantities.vitality > 0 ? 'Alive' : 'Dead in the breach'],
        ['Accelerator', `${t.power ? 'Live' : 'Off'} · hatch ${t.hatchOpen ? 'open' : 'closed'} · alarm ${t.alarm ? 'on' : 'quiet'}`],
        ['Rabbit probe', inside ? 'Inside the chamber' : 'On the workbench'],
        ['Alchemo', e.world.holders[ALCHEMO].quantities.vitality > 0 ? 'Alive' : 'Dead in the breach'],
        ['Alchemo remembers', npc.sawBreach ? 'Stable readings, then the probe moving on its own'
            : npc.stableReadings ? 'Stable readings. He has seen no breach.' : 'The preparation'],
        ...(m.sawBreach ? [['You remember', 'The probe moving, the alarm and the fatal breach']] : []),
        ...(t.phase === 'live' && e.world.holders[PROBE].state[OBSERVATION]?.turnedBeforeHatch
            ? [['Through the hatch', 'The rabbit turns toward you early. You cannot tell what it remembers.']] : []),
        ...(npc.checkedProbe ? [['Camera', 'Checked with Alchemo · no readable footage']] : []),
    ], actions: actions(e), result: attempt(e).result, history: m.history};
}

export const ryanFirenzeRun = {reportResults: false, title: 'Ryan Romano · Firenze, 2018',
    introduction: 'A separate past fragment. Run the accelerator trial with Alchemo and see what survives a return.',
    create, restore: saved => restoreEngineWorld(saved, config), act, view};
