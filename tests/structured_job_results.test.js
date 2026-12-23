import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {withPanelDom} from './helpers/mini_dom.mjs';
import {fresh, hostOver, run, wait} from './lotm_helpers.js';
import '../src/book_world_lotm_domain.js';
import {awayBankDomain, configureAwayBank, spendAwayBank} from '../src/away_bank_domain.js';
import {createStructuredPackPanel} from '../src/structured_pack_ui.js';
import {createStructuredBeginningChoices} from '../src/structured_beginning_choice.js';
import {createContentRegistry, createExpansionState, advanceSimulation, loadExpansionState} from '../src/expansion_engine.js';
import {compileStructuredPack, mergeStructuredPack} from '../src/structured_pack_definitions.js';
import {beginStructuredCampaign, planStructuredSelection, structuredCampaignView} from '../src/structured_pack_runtime.js';
import {commitSimulationCommand, cancelSimulationJob} from '../src/simulation.js';
import {createHpLifeContent} from '../src/book_world_hp_content.js';
import {publishJobRecords} from '../src/job_records.js';
import {captionOf} from '../src/ui/live_stage.js';
import {onDeed, onLine, readStory, storyOf} from '../src/ui/stage/happenings.js';
import {createFoundationStartContent} from '../src/foundation_start_content.js';
import {createLocalLivelihoodContent} from '../src/local_livelihood_content.js';
import {createWarmHandStartContent} from '../src/warm_hand_start_content.js';
import {everyLife, Life} from './helpers/every_life.mjs';
import {guKeeperLife} from '../src/world_packs/book_gu_keeper.js';
import {guTributary} from '../src/world_packs/book_gu_tributary.js';
import {guLeadLife} from '../src/world_packs/book_gu_lead_life.js';
import {wormLeadLife} from '../src/world_packs/book_worm_lead_life.js';

const hash = raw => 'sha256:' + createHash('sha256').update(JSON.stringify(raw)).digest('hex');
function life(raw) {
    const registry = createContentRegistry({worlds: [{id: 'base.frontier', label: 'Home'}]});
    const pack = compileStructuredPack(raw, registry);
    mergeStructuredPack(pack, registry);
    const d = {...pack.definition, contentHash: hash(raw), starts: raw.starts.map(s => ({...s, snapshotHash: hash(s)}))};
    const initial = {registry, actorId: 'player', worldId: 'base.frontier', nativeAlive: true, nativeReady: true, busy: false,
        nativeBody: {id: 'native.body', ownerId: 'player', controllerId: 'player', form: 'human', lifeStage: 'adult'},
        facts: {location: 'Village'}, external: {money: raw.id === 'reedbank' ? 2 : 0}, equipment: {player: {}},
        gameplay: {player: {inventory: {}, skills: {Literacy: {enabled: true, xp: 0}}, reputation: {}}},
        vitals: {player: {health: 100, max_health: 100, stamina: 100, max_stamina: 100}}};
    const selection = planStructuredSelection(createExpansionState(717), d, initial);
    let {plan, record} = beginStructuredCampaign(selection.plan.state, d, initial, null, selection.selection);
    const context = id => {
        const player = plan.state.simulation.people.player;
        return {...initial, worldId: d.world.id, nativeBody: player.body, facts: {location: player.location},
            gameplay: plan.gameplay, external: plan.external, vitals: plan.vitals || initial.vitals,
            targetId: registry.simulation.commands.get(id)?.targetId, structuredNative: {...record, bound: true, bodyId: player.body.id}};
    };
    return {
        id: name => d.id + '.' + name,
        root: () => plan.state,
        coins: () => plan.external.money,
        stamina: () => plan.vitals.player.stamina,
        stock: name => plan.gameplay.player.inventory[JSON.stringify({id: d.id + '.' + name})] || 0,
        read: () => ({...structuredCampaignView(plan.state, d, record, context()), canWrite: true}),
        command({type, id, jobId}) {
            plan = type === 'cancel' ? cancelSimulationJob(plan.state, registry, jobId, context())
                : commitSimulationCommand(plan.state, registry, {id}, context(id));
            publishJobRecords(plan);
        },
        step(minutes) {
            const ctx = context();
            plan = advanceSimulation(plan.state, registry, minutes, plan.external, plan.gameplay, {player: {...ctx, vitals: ctx.vitals.player}});
            plan.vitals ??= ctx.vitals; publishJobRecords(plan);
        },
        move(name) { plan = structuredClone(plan); plan.state.simulation.people.player.location = d.id + '.' + name; },
        reload() {
            ({plan, record} = JSON.parse(JSON.stringify({plan, record})));
            plan.state = loadExpansionState(plan.state, registry);
        }
    };
}

function find(el, match) {
    if (match(el.dataset)) return el;
    for (const child of el.children) {
        const found = find(child, match);
        if (found) return found;
    }
}

function play(raw, check) {
    const game = life(raw);
    withPanelDom(({host, tick, document}) => {
        const create = document.createElement;
        document.createElement = tag => Object.assign(create(tag), {ownerDocument: document});
        const mount = () => createStructuredPackPanel({read: game.read, command: request => {game.command(request); panel.render(true);}});
        let panel = mount(), label, caption;
        onDeed(deed => {label = deed.label;});
        onLine(({text}) => {caption = captionOf({label, text});});
        const click = (key, id) => {
            const button = find(host, data => data[key] === id);
            assert.ok(button && !button.disabled && !button.hidden, id);
            button.click();
        };
        try {
            check({...game, caption: () => caption, repeat: name => click('structuredRepeat', game.id(name)),
                act: name => click('structuredAction', game.id(name)),
                stopRepeating: () => click('structuredRepeat', 'stop'), move: game.move,
                cancel: () => click('structuredCancel', game.read().jobs[0].id),
                finish() {game.step(game.read().jobs[0].remaining); tick();},
                reload() {panel.destroy(); game.reload(); panel = mount();},
                notice: () => find(host, data => 'said' in data)?.textContent || ''});
        } finally {onLine(() => {}); onDeed(null); panel.destroy();}
    });
}

async function spend(root, fastForward, bankedMinutes) {
    configureAwayBank({root, fastForward, persist: fn => fn(), tally: () => ({money: 0, level: 0, xp: 0, deaths: 0, skills: {}, items: {}})});
    awayBankDomain.load({schema: 1, bankedMinutes, remainderMs: 0});
    await spendAwayBank('all');
    assert.equal(awayBankDomain.projection().bankedMinutes, 0);
    return awayBankDomain.projection().lastSpendLines.join(' ');
}

async function copyWithBank(minutesToSpend) {
    const {host, box} = hostOver(run(fresh(500, 'probationer'), 'report_in'));
    const copy = host.view().merit.missions.find(m => m.id === 'case_file_copy');
    host.act(copy.repeat.id);
    const result = await spend(() => box.p.state, minutes => {
        const end = box.p.state.clock + minutes;
        while (box.p.state.clock < end) box.p = wait(box.p, end - box.p.state.clock); // wait() publishes, as the game's commit does
    }, minutesToSpend);
    return {host, box, copy, result};
}

test('banked time reports both closed files and the merit actually earned', async () => {
    const {host, box, copy, result} = await copyWithBank(60);
    assert.equal(host.view().merit.balance, 2);
    assert.equal(box.p.state.actors.player.completed[copy.action.id], 2);
    assert.match(result, /2 (?:times|assignments|files)/);
    assert.match(result, /2 merit/);
    assert.doesNotMatch(result, /earns 1 merit/);
});

test('a partial bank spend credits only the first assignment, once', async () => {
    const {host, box, copy, result} = await copyWithBank(45);
    assert.equal(host.view().merit.balance, 1);
    assert.equal(box.p.state.actors.player.completed[copy.action.id], 1);
    assert.equal(result.match(/1 merit/g)?.length, 1);
    assert.doesNotMatch(result, /2 times|2 merit/);
});

test('banked time reports the first full reserve on crossing the flower field', async () => {
    const g = life(guLeadLife);
    g.command({id: g.id('muster')}); g.step(2);
    g.command({id: g.id('cross')});
    const result = await spend(g.root, g.step, 5);
    assert.equal(g.root().simulation.energies.player[g.id('primeval')].reserve, 44);
    assert.match(result, /Green-copper primeval essence.*44\/44/);
    assert.match(result, /Walk into the flower field/);
});

for (const [name, minutes, result] of [['study_notes', 30, /3 sheets/], ['wait_hour', 180, /3 h passed/]]) {
    test('school Repeat ×3 reports the whole batch for ' + name, () => play(createHpLifeContent('school'), g => {
        const start = g.root().clock;
        assert.equal(g.stock('paper'), 6);
        g.repeat(name);
        for (let i = 0; i < 3; i++) g.finish();
        assert.equal(g.stock('paper'), name === 'study_notes' ? 3 : 6);
        assert.equal(g.root().clock - start, minutes);
        assert.equal(g.root().actors.player.completed[g.id(name)], 3);
        assert.match(g.notice(), result);
        assert.match(g.caption(), result);
    }));
}

test('glass trade Repeat ×2 reports the pane after reload halfway through the second repair', () => play(createHpLifeContent('trade'), g => {
    g.repeat('repair'); g.finish(); g.step(5);
    assert.equal(g.stock('glass_pane'), 1);
    g.reload();
    assert.equal(g.read().jobs[0].remaining, 5);
    g.finish();
    assert.equal(g.stock('glass_pane'), 2);
    assert.equal(g.root().actors.player.completed[g.id('repair')], 2);
    assert.match(g.notice(), /Done: .*pane.*usable ordinary pane/);
    assert.match(g.caption(), /2 times in total/);
    assert.match(g.caption(), /usable ordinary pane/);
}));

test('Taylor only sees directions from her current side of the door', () => play(wormLeadLife, g => {
    g.act('leave'); g.finish();
    assert.doesNotMatch(g.read().description, /door is in front/);
    assert.match(g.notice(), /door is behind/);
    g.act('return'); g.finish();
    assert.doesNotMatch(g.read().status.map(row => row.value).join(' '), /door is behind/);
}));

test('Taylor sees the door behind her and no stale timers after a round trip', () => play(wormLeadLife, g => {
    g.act('disperse'); g.finish();
    const journey = ['leave', 'return', 'leave'].map(name => {
        g.act(name); g.finish();
        assert.equal(g.read().jobs.length, 0);
        return {description: g.read().description, notice: g.notice()};
    });
    assert.deepEqual(journey.map(row => /^Done: /.test(row.notice)), [true, true, true]);
    assert.doesNotMatch(journey[2].description, /door is in front/);
    assert.match(journey[1].description, /insects are outside/);
}));

test('the disabled beginning selector on Forest road explains where to begin', () => withPanelDom(({host, text, tick}) => {
    const d = {...wormLeadLife, contentHash: hash(wormLeadLife)};
    const choices = createStructuredBeginningChoices(new Map([[d.id, d]]));
    choices.register({packId: d.id, label: d.title, arrival: d.description, means: 'Supplies'});
    const ctx = {worldId: 'base.frontier', facts: {location: 'Village'}};
    const read = () => choices.preview({title: d.title, available: true, canWrite: ctx.facts.location === 'Village'}, {});
    const panel = createStructuredPackPanel({read, command: cmd => choices.handle(cmd, {}, ctx)});
    try {
        const selector = () => find(host, data => data.structuredChoice === 'life');
        assert.equal(selector().disabled, false);
        ctx.facts.location = 'Forest road'; tick();
        assert.equal(selector().disabled, true);
        assert.throws(() => choices.handle({type: 'select-beginning', packId: d.id}, {}, ctx), /Village/);
        assert.doesNotMatch(text(host), /You stay in Village/);
        assert.match(text(host), /begin in Village/i);
    } finally {panel.destroy();}
}));

test('two jig jobs count both blanks, both clasps and six minutes', () => play(createFoundationStartContent(), g => {
    assert.equal(g.stock('wood_blank'), 2);
    g.repeat('jig_shape'); g.finish(); g.finish();
    assert.equal(g.stock('wood_blank'), 0);
    assert.equal(g.stock('clasp'), 2);
    assert.match(g.caption(), /2 times in 6 min/);
    assert.match(g.caption(), /Wood blank −2/);
    assert.match(g.caption(), /Wooden clasp \+2/);
    assert.doesNotMatch(g.notice(), /1 blank|3 min/);
}));

test('keeper chores show all three payments and six hours on the panel and stage', () => play(guKeeperLife, g => {
    const stones = g.stock('stone');
    g.repeat('chores'); g.finish(); g.finish(); g.finish();
    assert.equal(g.stock('stone') - stones, 3);
    for (const line of [g.notice(), g.caption()]) {
        assert.match(line, /3 times in 6 h/);
        assert.match(line, /Primeval stone \+3/);
        assert.doesNotMatch(line, /120 min/);
    }
}));

test('three rounds of warming practice report the stamina spent and the full duration', () => play(createWarmHandStartContent(), g => {
    const stamina = g.stamina();
    g.repeat('practice'); g.finish(); g.finish(); g.finish();
    assert.equal(stamina - g.stamina(), 6);
    assert.match(g.caption(), /3 times in 9 min/);
    assert.match(g.caption(), /6 stamina/);
}));

test('three spillway watches count outside minutes, even with a one-minute action name', () => play(guTributary, g => {
    g.act('fill');
    g.repeat('watch'); g.finish(); g.finish(); g.finish();
    assert.equal(g.root().actors.player.resources[g.id('outside')], 3);
    assert.match(g.caption(), /3 times in 3 min/);
    assert.doesNotMatch(g.caption(), /Last result: The pool is full/);
}));

test('Reedbank repeat pays four coins for two fittings after the joint repair', () => play(createLocalLivelihoodContent(), g => {
    for (const name of ['access', 'take_basket', 'repair_basket', 'deliver_basket', 'take_crate', 'learn',
        'joint_crate', 'deliver_crate_joint', 'leave', 'return', 'remember']) {
        g.act(name);
        if (g.read().jobs.length) g.finish();
    }
    const coins = g.coins();
    assert.equal(g.stock('wood'), 2);
    g.repeat('routine'); g.finish(); g.finish();
    assert.equal(g.stock('wood'), 0);
    assert.equal(g.coins() - coins, 4);
    assert.match(g.caption(), /Coins \+4/);
    assert.match(g.caption(), /Repair offcut −2/);
    assert.match(g.caption(), /2 times in 4 min/);
}));

test('a reload during the first study job finishes just that sheet', () => play(createHpLifeContent('school'), g => {
    g.repeat('study_notes'); g.step(5); g.reload(); g.finish();
    assert.equal(g.stock('paper'), 5);
    assert.equal(g.read().jobs.length, 0);
    assert.equal(g.root().actors.player.completed[g.id('study_notes')], 1);
    assert.match(g.caption(), /spent a sheet/);
}));

test('uninterrupted glass repairs count both panes and both stamina charges', () => play(createHpLifeContent('trade'), g => {
    g.repeat('repair'); g.finish(); g.finish();
    assert.equal(g.stock('glass_pane'), 2);
    assert.match(g.caption(), /2 times in 20 min/);
    assert.match(g.caption(), /2 stamina/);
    assert.match(g.caption(), /pane \+2/i);
    assert.match(g.caption(), /usable ordinary pane/);
}));

test('three keeper hunts charge essence even though the reserve refills during each hunt', () => play(guKeeperLife, g => {
    g.act('take_moon'); g.act('feed_moon');
    const reserve = () => g.root().simulation.energies.player[g.id('primeval')].reserve;
    const before = reserve(), stones = g.stock('stone');
    g.repeat('km.use.moonblade__moon__own'); g.finish(); g.finish(); g.finish();
    assert.equal(reserve(), before);
    assert.equal(g.stock('stone') - stones, 3);
    assert.match(g.caption(), /3 times in 3 h/);
    assert.match(g.caption(), /spent 3 Rank-one primeval essence/);
    assert.match(g.caption(), /Primeval stone \+3/);
}));

test('cancelling a reloaded second repair returns the shards without claiming a second pane', () => play(createHpLifeContent('trade'), g => {
    g.repeat('repair'); g.finish(); g.step(5); g.reload(); g.cancel();
    assert.equal(g.read().jobs.length, 0);
    assert.equal(g.stock('glass_pane'), 1);
    assert.equal(g.stock('glass_shards'), 1);
    assert.equal(g.root().actors.player.completed[g.id('repair')], 1);
    assert.match(g.caption(), /^Stopped/);
    assert.doesNotMatch(g.notice(), /Done:|2 times/);
}));

test('F1: a hunt that failed promises neither its pay nor its hour in the bank report', async () => {
    const lives = await everyLife(), keeper = lives.get('book.ri.keeper'), hunt = keeper.simulation.commands.find(c => c.id === 'book.ri.keeper.km.use.moonblade__moon__own');
    for (const [outcome, worked] of hunt.outcomes.map((o, i) => [o, i === 0])) {
        let now = Life.begin(keeper, 1).within(hunt, outcome.id).start(hunt.id);
        const stones = life => life.plan.gameplay.player.inventory['{"id":"book.ri.keeper.stone"}'] || 0, before = stones(now);
        const result = await spend(() => now.plan.state, minutes => {now = now.step(minutes);}, 60);
        assert.equal(stones(now) - before, worked ? 1 : 0);
        if (worked) assert.match(result, /Finished: Moonblade: hunt boars · 60 min, 1 essence, 1 stone\./);
        else { assert.match(result, /Finished: Moonblade: hunt boars\. \w/); assert.doesNotMatch(result, /1 stone|60 min/); }
    }
});

test('F2: a stipend that lands during the chores gets its own line and stays out of the wages', () => play(guKeeperLife, g => {
    g.step(7 * 1440 - 200 - g.root().clock);
    const stones = g.stock('stone');
    g.repeat('chores'); g.finish(); g.finish(); g.finish();
    assert.equal(g.stock('stone') - stones, 9);
    const [wages, stipend, ...more] = g.notice().split('\n');
    assert.match(wages, /Completed 3 times in 6 h\. Primeval stone \+3\./);
    assert.match(stipend, /stipend.*: Primeval stone \+6\.$/i);
    assert.deepEqual(more, []);
}));

test('F3: a repeat cut off in its second repair says one was finished', () => play(createHpLifeContent('trade'), g => {
    g.repeat('repair'); g.finish(); g.step(5); g.move('counter'); g.finish();
    assert.equal(g.stock('glass_pane'), 1);
    assert.match(g.notice(), /Stopped after 1 of [23]\./);
    assert.doesNotMatch(g.notice(), /2 times|after 2/);
}));

test('F4: Potions says whether this brew worked, not what the first one did', async () => {
    const lead = (await everyLife()).get('book.hp.lead'), lesson = lead.simulation.commands.find(c => c.id === 'book.hp.lead.lesson_potions');
    let now = Life.begin(lead, 1); const lines = [];
    for (const outcome of lesson.outcomes) {
        now = now.within(lesson, outcome.id);
        withPanelDom(({host, tick, document}) => {
            const make = document.createElement; document.createElement = tag => Object.assign(make(tag), {ownerDocument: document}); document.createElementNS = (_, tag) => document.createElement(tag);
            const panel = createStructuredPackPanel({read: () => now.view(), command: r => {now = now.start(r.id);}});
            find(host, data => data.structuredAction === lesson.id).click(); now = now.step(45); tick();
            lines.push(find(host, data => 'said' in data).textContent); panel.destroy();
        });
    }
    assert.equal(new Set(lines).size, lesson.outcomes.length, lines.join('\n'));
});

test('F5: stopping the repeats still reports the job that then finishes', () => play(createHpLifeContent('school'), g => {
    g.repeat('study_notes'); g.finish(); g.step(5); g.stopRepeating();
    assert.match(g.notice(), /Further repetitions stopped/);
    g.finish();
    assert.equal(g.stock('paper'), 4);
    assert.match(g.notice(), /2 sheets/);
    assert.doesNotMatch(g.notice(), /Current work is unchanged/);
}));

test('the picture is told everything the life itself knows: what is in the bag, what was done, who is here', async () => {
    const life = (await everyLife()).get('book.ss.apprentice'), study = life.simulation.commands.find(c => c.id === 'book.ss.apprentice.study');
    const before = Life.begin(life, 1), after = before.start(study.id).step(5);
    for (const now of [before, after]) withPanelDom(({document}) => {
        const make = document.createElement; document.createElement = tag => Object.assign(make(tag), {ownerDocument: document}); document.createElementNS = (_, tag) => document.createElement(tag);
        const panel = createStructuredPackPanel({read: () => now.view(), command() {}}); assert.deepEqual(readStory(), storyOf(now.view())); panel.destroy();
    });
    assert.deepEqual([storyOf(before.view()).stock.coat, storyOf(after.view()).done.study], [1, 1]);
});
