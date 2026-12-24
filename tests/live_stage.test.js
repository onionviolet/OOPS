import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Scene, ownPicture, partFor, pictureFor, WORKS, worldStyle} from '../src/ui/stage/scene.js';
import {paintPlace, PLACE_KINDS} from '../src/ui/stage/places.js';
import {relight} from '../src/ui/stage/light.js';
import {creatureOf} from '../src/ui/stage/actors.js';
import {DEED_TIME, deedOf} from '../src/ui/stage/world_air.js';
import {WORLD_KINDS} from '../src/ui/stage/worlds.js';
import {storyOf} from '../src/ui/stage/happenings.js';
import {guKeeperLife} from '../src/world_packs/book_gu_keeper.js';
import {guKeeperLotusRoute} from '../src/world_packs/book_gu_keeper_lotus_route.js';
import {guKeeperRainbow} from '../src/world_packs/book_gu_keeper_rainbow.js';
import {guKeeperStargate} from '../src/world_packs/book_gu_keeper_stargate.js';
import {hpLeadLife, hpLeadSchoolCommands} from '../src/world_packs/book_hp_lead_life_data.js';
import {hpLeadSpellCommands} from '../src/hp_lead_spells.js';
import {captionOf, eventOfLine, momentOfLine, stageClock, stageScale, stageState, stageWords} from '../src/ui/live_stage.js';

const frame = extra => ({worldId: 'base.frontier', place: 'Village', placeTypes: [], people: [], enemies: [], doing: {}, ...extra});
const sky = {hour: 12, season: 'Summer', weather: 'Dry'};

test('the hero plays the most pressing fact: a fight, then sleep, reading, work, and rest', () => {
    const foe = [{id: 'a', name: 'Wolf rat', health: 50}];
    assert.equal(partFor({enemies: foe, asleep: true, work: 'mining'}), 'fight');
    assert.equal(partFor({asleep: true, work: 'mining'}), 'sleep');
    assert.equal(partFor({reading: true, work: 'mining'}), 'read');
    assert.equal(partFor({work: 'mining'}), 'mining');
    assert.equal(partFor({work: 'a job nobody drew'}), 'busy');
    assert.equal(partFor({}), 'idle');
});

test('without its own room the train keeps the departure picture until Harry reaches Hogwarts', () => {
    const train = hpLeadSchoolCommands.find(a => a.id.endsWith('.arrive_school'));
    const place = id => hpLeadLife.locations.find(p => p.id === id).label;
    const picture = (location, jobs) => ownPicture({worldId: train.worldId, place: place(location), ...storyOf({active: true, jobs})}).kind;
    assert.equal(picture(train.location, [train]), picture(train.location, []));
    assert.equal(picture(train.effects.find(e => e.type === 'relocate').location, []), 'greathall');
});

test('keeper walks and flights keep their departure picture until arrival', () => {
    const locations = [...guKeeperLife.locations, ...guKeeperLotusRoute.locations, ...guKeeperStargate.locations];
    const trips = [guKeeperLotusRoute, guKeeperStargate, guKeeperRainbow].flatMap(pack =>
        pack.commands.filter(c => c.duration && c.effects.some(e => e.type === 'relocate')));
    const picture = (location, job) => {
        const state = {worldId: guKeeperLife.world.id, place: locations.find(p => p.id === location).label, job, own: true};
        return (ownPicture(state) || pictureFor(state)).kind;
    };
    assert.deepEqual(trips.filter(c => picture(c.location, c.label) !== picture(c.location)).map(c => c.label), []);
    assert.equal(picture(guKeeperLotusRoute.locations[0].id), 'spring');
    assert.equal(picture(guKeeperLife.starts[0].locationId), 'guhouse');
});

test('a place is drawn from its name, then its world, then open country', () => {
    assert.equal(pictureFor({place: 'Infested field'}).kind, 'field');
    assert.equal(pictureFor({place: 'Some new cavern'}).kind, 'cave');
    assert.equal(pictureFor({place: 'Nowhere named'}).kind, 'meadow');
    assert.equal(pictureFor({worldId: 'book.lotm.tingen', place: 'Iron Cross Street'}).kind, 'gaslight');
    const lotm = place => pictureFor({worldId: 'book.lotm.tingen', place}).kind;
    assert.deepEqual(['Deck of the aging cargo ship', 'Raphael Cemetery', 'Sefirah Castle', 'Backlund Bridge', 'Hornacis ridge'].map(lotm), ['ship', 'grave', 'fog', 'gaslight', 'mountain']);
    assert.equal(pictureFor({worldId: 'book.hp', place: 'Diagon Alley'}).kind, 'gaslight');
    assert.ok(worldStyle('book.lotm.tingen').moon);
    assert.equal(worldStyle('base.frontier'), null);
});

test('every place kind paints at a small and a wide size, in every season, without a hole in it', () => {
    for (const kind of [...PLACE_KINDS, ...WORLD_KINDS]) for (const [w, h] of [[80, 48], [90, 60], [230, 170]]) for (const season of w === 90 ? ['Spring', 'Summer', 'Autumn', 'Winter'] : ['Summer']) {
        const painting = paintPlace({kind, options: {}, season, w, h}), still = relight(painting, {hour: 21, weather: 'Rain', season});
        assert.equal(still.rgba.length, w * h * 4, kind);
        assert.ok(painting.floor > h * .4 && painting.floor < h, `${kind} floor ${painting.floor} of ${h}`);
        for (let i = 3; i < still.rgba.length; i += 4) assert.equal(still.rgba[i], 255, `${kind} ${w}x${h} pixel ${i >> 2}`);
    }
});

test('every work, a fight and a rest draw without error, and the picture moves', () => {
    for (const work of [...WORKS, null]) {
        const scene = new Scene(), state = stageState(frame({doing: {work}}), sky);
        scene.update(state, 140, 97, 0); const first = Uint8ClampedArray.from(scene.draw(5)); scene.update(state, 140, 97, 5.4);
        assert.notDeepEqual(first, scene.draw(5.4), String(work));
    }
    const scene = new Scene(), fight = stageState(frame({place: 'Forest', enemies: [{id: 'a', name: 'Wolf', healthProgress: 40}, {id: 'b', name: 'Something unseen', healthProgress: null}]}), sky);
    scene.update(fight, 140, 97, 0); scene.event({outcome: 'hit', by: 'you', target: 'a', amount: '14.2', critical: true}, 0); scene.draw(.2);
    scene.update({...fight, enemies: []}, 140, 97, 1); scene.draw(1.1);
});

test('a creature the game has not named stays a dark shape', () => {
    assert.notDeepEqual(creatureOf('Wolf'), creatureOf('Something unseen'));
    assert.deepEqual(creatureOf('Something unseen'), creatureOf('???'));
});

test('the hour comes from the life being lived, and only then from home', () => {
    const home = {hour: 8, minute: 30};
    assert.equal(stageClock(frame(), {}, home).hour, 8.5);
    assert.equal(stageClock(frame({calendar: {hour: 22, minute: 15, seasonId: 'winter'}}), {}, home).hour, 22.25);
    assert.equal(stageClock(frame({calendar: {hour: 22, minute: 15, seasonId: 'winter'}}), {}, home).season, 'Winter');
    assert.equal(stageClock(frame({calendar: {hour: 22, minute: 15}}), {hour: 6}, home).hour, 6);
    assert.equal(stageClock(frame(), {weather: 'Light snow'}, home).weather, 'Snow');
    assert.equal(stageClock(frame(), {weather: 'Drizzle'}, home).weather, 'Rain');
});

test('a fight line becomes the blow it reports, and nothing else does', () => {
    assert.deepEqual(eventOfLine({outcome: 'hit', direction: 'dealt', subject: 'a', kind: 'critical', text: 'You hit Wolf for 1,204.5 slashing'}), {outcome: 'hit', by: 'you', target: 'a', amount: '1204.5', critical: true});
    assert.deepEqual(eventOfLine({outcome: 'miss', direction: 'taken', subject: 'a', text: 'Wolf misses you'}), {outcome: 'miss', by: 'a', target: 'you', amount: null, critical: false});
    assert.equal(eventOfLine({outcome: 'hit', direction: 'other', subject: 'a', text: 'Wolf hits Rat for 3'}), null);
    assert.equal(eventOfLine({outcome: undefined, direction: 'dealt', text: 'Unlocked location'}), null);
});

test('a level and a find show as a gain, with the level the log named', () => {
    assert.deepEqual(momentOfLine({kind: 'skill_raised', text: 'Farming has reached level 12 Thanks to Farming'}), {kind: 'raise', amount: '12'});
    assert.deepEqual(momentOfLine({kind: 'skill_raised', text: 'Unlocked new skill: Farming'}), {kind: 'raise', amount: null});
    assert.deepEqual(momentOfLine({kind: 'combat_loot', text: 'Loot'}), {kind: 'loot'});
    assert.equal(momentOfLine({kind: 'notification', text: 'level 3'}), null);
    const scene = new Scene(), state = stageState(frame({doing: {work: 'fieldwork'}}), sky); scene.update(state, 140, 97, 0); const before = Uint8ClampedArray.from(scene.draw(5));
    scene.moment({kind: 'raise', amount: '12'}, 4.6); scene.moment({kind: 'loot'}, 4.8); assert.notDeepEqual(before, scene.draw(5));
});

test('the picture has words, and a drawn pixel stays a readable size', () => {
    assert.equal(stageWords(stageState(frame(), sky)), 'Village.');
    assert.equal(stageWords(stageState(frame({enemies: [{id: 'a', name: 'Wolf'}, {id: 'b', name: 'Wolf'}]}), sky)), 'Village. You are fighting Wolf.');
    assert.equal(stageWords(stageState(frame({doing: {asleep: true}}), sky)), 'Village. You are asleep.');
    assert.deepEqual([96, 286, 400, 632, 2000].map(stageScale), [2, 2, 2, 4, 5]);
});

test('the stage only borrows spare height: the frame never measures it', async () => {
    const [stage, shell] = await Promise.all(['../src/ui/live_stage.js', '../src/shell_composition.js'].map(f => readFile(new URL(f, import.meta.url), 'utf8')));
    assert.match(stage, /dataset\.spare = ''/); assert.match(shell, /closest\('\[popover\], \[data-spare\]'\)/);
});

test('mixing puts the hero at the counter, and a result plays there', () => {
    const frame = {place: 'Village', enemies: [], people: [], doing: {}}, clock = {hour: 9, season: 'Summer', weather: 'Dry'}, state = stageState(frame, {...clock, task: 'mixing'});
    assert.equal(partFor(state), 'mixing'); assert.match(stageWords(state), /mixing counter/);
    const scene = new Scene(); scene.update(state, 120, 100, 0); scene.moment({kind: 'made'}, 2); const before = scene.draw(1.9).slice(), after = scene.draw(2.3); assert.ok(before.some((v, i) => v !== after[i]));
    for (const task of ['activity', 'crafting']) assert.equal(stageState(frame, {...clock, task}).bench, null, 'other views show the place as it is');
    assert.equal(partFor({...state, work: 'fieldwork'}), 'fieldwork', 'work that is running comes first');
    assert.deepEqual(momentOfLine({kind: 'crafting', text: 'Mixed one vial.'}), {kind: 'made'});
});

test('a conversation shows the person you are talking with, and a new reply is a new picture', () => {
    const people = [{id: 'elder', name: 'Old Hesk', role: 'elder'}, {id: 'trader', name: 'Dunstan', role: 'trader'}], frame = {place: 'Village', enemies: [], people, doing: {talking: 'elder'}}, clock = {hour: 9, season: 'Summer', weather: 'Dry', task: 'dialogue'};
    const state = stageState(frame, {...clock, reply: 'Hello.'}); assert.equal(partFor(state), 'talk'); assert.match(stageWords(state), /talking with Old Hesk/);
    const scene = new Scene(); scene.update(state, 200, 120, 10); const speaking = scene.draw(11).slice(); scene.saidAt = -9; const quiet = scene.draw(11); assert.ok(speaking.some((v, i) => v !== quiet[i]), 'the reply lifts a bubble');
    scene.update({...state}, 200, 120, 20); assert.equal(scene.saidAt, -9, 'the same reply does not speak twice'); scene.update({...state, reply: 'You were hurt.'}, 200, 120, 21); assert.equal(scene.saidAt, 21);
    assert.equal(stageState(frame, {...clock, task: 'activity'}).talking, null); assert.equal(stageState({...frame, doing: {talking: 'well'}}, clock).talking, null, 'a thing you examine is not a person in the scene');
});

test('every centre view with a picture has its layout, and the column clips what the view keeps off screen', async () => {
    const js = await readFile(new URL('../src/ui/live_stage.js', import.meta.url), 'utf8'), css = await readFile(new URL('../styles/live_stage.css', import.meta.url), 'utf8');
    const tasks = JSON.parse(js.match(/const TASKS = new Set\((\[[^\]]*\])\)/)[1].replaceAll("'", '"')).sort();
    const rules = css.split('\n').filter(l => l.includes('data-center-task=')); assert.ok(rules.length > 3);
    for (const rule of rules) assert.deepEqual([...rule.matchAll(/data-center-task="(\w+)"/g)].map(m => m[1]).sort(), tasks);
    assert.ok(rules.some(r => /\[data-region="actions"\] \{position:relative;overflow:clip;\}$/.test(r)), 'the hidden talk rows once made the whole page scroll');
    assert.ok(!css.includes('&'), 'scripts/headless/css.mjs reads flat rules only');
});

test('an indoor place of the fog city is a room when asked, and the street of today when not', () => {
    for (const place of ['Tingen supervised workroom', 'Tingen probationer lodging', 'School corridor']) { assert.equal(pictureFor({worldId: 'book.lotm.tingen', place, own: true}).kind, 'room', place); assert.equal(pictureFor({worldId: 'book.lotm.tingen', place}).kind, 'gaslight', place); }
});

test('a world keeps its own rooms only when the player asks for them', () => {
    const own = (worldId, place, job) => ownPicture({worldId, place, job})?.kind ?? null, hp = 'book.hp.lead.world';
    assert.deepEqual(['Hogwarts, the Great Hall', 'Gryffindor first-year dormitory', 'Your room under the stairs', 'Your guardians\' kitchen', 'Front door and hall'].map(p => own(hp, p)), ['greathall', 'dormitory', 'cupboard', 'suburb', 'suburb']);
    assert.deepEqual(['Attend Potions', 'Read up a hex in the library', 'Sit with Ron in the common room', 'Something else'].map(j => own(hp, 'Hogwarts, the Great Hall', j)), ['dungeon', 'library', 'commonroom', 'greathall']);
    assert.equal(own('book.lotm.tingen', 'Tingen docks'), null); assert.equal(own('base.frontier', 'Great Hall'), null);
    const scene = new Scene(), state = {...stageState(frame({worldId: hp, place: 'Hogwarts, the Great Hall'}), sky)};
    scene.update(state, 90, 60, 0); const plain = Uint8ClampedArray.from(scene.draw(5)); scene.update({...state, own: true}, 90, 60, 5); assert.notDeepEqual(plain, scene.draw(5));
});

test('an act plays as the game told it, plays once, and an unknown one plays nothing', () => {
    assert.deepEqual(deedOf({label: 'Cast the levitation charm on a feather', text: 'Done: Cast the levitation charm on a feather. You made the motion and said the words, and the feather rose off the desk.'}), {kind: 'lift', ok: true, label: 'Cast the levitation charm on a feather'});
    assert.equal(deedOf({label: 'Cast the levitation charm on a feather', text: 'Done: Cast the levitation charm on a feather. You made the motion and said the words, and the feather only shivered. You noticed what you did wrong.'}).ok, false);
    assert.equal(deedOf({label: 'Simmer the nettles', text: 'Started: Simmer the nettles. 30 min to go.'}), null);
    assert.equal(deedOf({label: 'Cast the levitation charm on a feather', text: 'Done: Cast the levitation charm on a feather.'}), null, 'an outcome nobody read is not shown');
    assert.equal(deedOf({label: 'Practise the levitation charm in Charms · 30 min', text: 'Done: Practise the levitation charm in Charms · 30 min.'}), null);
    assert.equal(deedOf({label: 'Practise Locomotor Mortis on Ron', text: 'Done: Practise Locomotor Mortis on Ron. The jinx went wide. Ron\'s legs stayed his own.'}).ok, false);
    for (const [label, kind] of [['Take in a Moonlight Gu · issued free, 1 essence', 'gu-in'], ['Feed the Moonlight Gu: 4 Moon Orchid petals', 'gu-feed'], ['Buy 8 Moon Orchid petals · 1 stone', 'buy'], ['Sit and gather essence · 60 min, up to 3 units', 'essence']]) assert.equal(deedOf({label, text: `Done: ${label}.`}).kind, kind, label);
    assert.equal(deedOf({label: 'Walk to the gate', text: 'Done: Walk to the gate.'}), null);
    const state = {...stageState(frame({worldId: 'book.ri.keeper.world', place: 'Clan Gu house'}), {...sky, story: {job: '', gu: [{name: 'Moonlight Gu', hungry: false}]}})};
    assert.equal(state.own, true);
    for (const kind of ['lift', 'spell', 'brew', 'gu-in', 'gu-feed', 'buy', 'essence']) for (const ok of [true, false]) {
        const scene = new Scene(), quiet = new Scene(); for (const s of [scene, quiet]) s.update(state, 140, 97, 0);
        scene.deed({kind, ok, label: 'Moonlight Gu'}, 5); assert.notDeepEqual(Uint8ClampedArray.from(scene.draw(5.7)), Uint8ClampedArray.from(quiet.draw(5.7)), `${kind} ${ok}`);
        const late = 5 + DEED_TIME + .1; assert.deepEqual(Uint8ClampedArray.from(scene.draw(late)), Uint8ClampedArray.from(quiet.draw(late)), `${kind} is over`);
    }
});

test('the picture reads a life only from what its panel already shows', () => {
    assert.equal(storyOf({active: false, jobs: []}), null);
    assert.deepEqual(storyOf({active: true, jobs: [{label: 'Attend Potions'}], house: {gu: [{label: 'Moonlight Gu', kept: true, alive: true, willEat: false}, {label: 'Moth', kept: false, alive: true}]}}),
        {job: 'Attend Potions', act: '', progress: 0, done: {}, stock: {}, offers: [], people: [], gu: [{name: 'Moonlight Gu', hungry: true}]});
    assert.equal(WORLD_KINDS.length, 10);
    assert.equal('own' in stageState(frame(), sky), false);
});

test('named beasts and the fort\'s dead have their own shapes only with other worlds in view', () => {
    const unknown = JSON.stringify(creatureOf('Something unseen'));
    for (const name of ['Alligator', 'Snapping turtle', 'Giant snake', 'Fort skeleton', 'Fort chained skeleton', 'Fort skeleton guard']) assert.notEqual(JSON.stringify(creatureOf(name, true)), unknown, name);
    for (const name of ['Alligator', 'Snapping turtle', 'Giant snake', 'Fort skeleton']) assert.equal(JSON.stringify(creatureOf(name)), unknown, name);
    assert.equal(creatureOf('Giant crab').size, 1); assert.equal(creatureOf('Giant crab', true).size, 1.22);
    assert.equal(worldStyle('book.su.lead.world'), null); assert.equal(worldStyle('book.su.lead.world', true).look, 'modern');
    assert.equal(creatureOf('Fort skeleton guard', true).person, 'skeleton'); assert.equal(creatureOf('Fort skeleton guard').person, 'guard');
});

test('fog fills the city street only in its own hours, and only when asked', () => {
    const shot = extra => { const scene = new Scene(); scene.update({...stageState(frame({worldId: 'book.lotm.tingen', place: 'Iron Cross Street'}), sky), ...extra}, 90, 60, 0); return Uint8ClampedArray.from(scene.draw(5)); };
    assert.deepEqual(shot({own: true, hour: 12}), shot({hour: 12})); assert.notDeepEqual(shot({own: true, hour: 22}), shot({hour: 22}));
});

test('the caption leads with what came of an act, and keeps a bare result whole', () => {
    assert.equal(captionOf({label: 'Cast it', text: 'Done: Cast it. The feather rose.'}), 'The feather rose.');
    assert.equal(captionOf({label: 'Buy oil', text: 'Done: Buy oil.'}), 'Done: Buy oil.'); assert.equal(captionOf({}), '');
    assert.equal(captionOf({label: 'Ride · 8 h', text: 'Started: Ride · 8 h. 8 h to go.'}), 'Started: Ride · 8 h.', 'the caption never goes stale');
});

test('the feather and the jinxes follow the words the game itself draws', () => {
    const drawn = hpLeadSpellCommands.flatMap(c => (c.outcomes || []).map(o => deedOf({label: c.label, text: `Done: ${c.label}. ${o.effects.find(e => e.type === 'knowledge')?.value}`})));
    assert.ok(drawn.length >= 8 && drawn.every(d => d?.kind === (/feather/.test(d?.label) ? 'lift' : 'spell')), JSON.stringify(drawn)); assert.ok(drawn.some(d => d.ok) && drawn.some(d => !d.ok));
});

test('a still picture that changed while the tab was hidden is painted when the tab comes back', async () => {
    const {Picture} = await import('../src/ui/live_stage.js'), saved = {document: globalThis.document, ResizeObserver: globalThis.ResizeObserver, matchMedia: globalThis.matchMedia}, listeners = new Set(); let painted = 0, resize;
    const canvas = {width: 0, height: 0, setAttribute() {}, getAttribute: () => null, getContext: () => ({createImageData: (w, h) => ({data: new Uint8ClampedArray(w * h * 4)}), putImageData() { painted++; }})}, host = {dataset: {}, querySelector: () => canvas, remove() {}};
    globalThis.document = {hidden: false, addEventListener: (_, f) => listeners.add(f), removeEventListener: (_, f) => listeners.delete(f), getElementById: () => null, documentElement: {dataset: {}}};
    globalThis.matchMedia = q => ({matches: /reduced-motion/.test(q)}); globalThis.ResizeObserver = class { constructor(f) { resize = f; } observe() {} disconnect() {} };
    try {
        const picture = new Picture(host), at = place => ({...stageState({worldId: 'base.frontier', place, placeTypes: [], people: [], enemies: [], doing: {}}, {hour: 12, season: 'Summer', weather: 'Dry'})});
        resize([{contentRect: {width: 400, height: 200}}]); picture.show(at('Village')); assert.equal(painted, 1); picture.show(at('Village')); assert.equal(painted, 1, 'nothing changed');
        document.hidden = true; picture.show(at('Forest')); assert.equal(painted, 1); document.hidden = false; for (const f of listeners) f(); assert.equal(painted, 2); for (const f of listeners) f(); assert.equal(painted, 2); picture.close();
    } finally { Object.assign(globalThis, saved); }
});

test('the phone picture folds the description only where its reopening button shows', async () => {
    const css = await readFile(new URL('../styles/live_stage.css', import.meta.url), 'utf8'), folds = css.split('\n').filter(l => /#location_description_div:not\(\[data-prose-open="true"\]\) \{max-height:0/.test(l));
    assert.equal(folds.length, 1); assert.match(folds[0], /#main_content\[data-workspace-mode="dock"\]/);
});

test('the living scene starts off, an old stored default does not count as a choice, and a real choice is kept', async () => {
    const {FEEL_SETTINGS} = await import('../src/ui/feel_finish.js');
    const {normalizeDisplaySettings, registerPanelSettings} = await import('../src/display_settings.js');
    const row = FEEL_SETTINGS.find(s => s.key === 'stage');
    assert.equal(row.default, 'off');
    registerPanelSettings({id: 'feel', title: 'Feel', settings: FEEL_SETTINGS});
    const read = stored => normalizeDisplaySettings(stored)['panel.feel.stage'];
    assert.equal(read({}), 'off');
    assert.equal(read({'panel.feel.stage': 'on'}), 'off', 'on was the old default');
    for (const chosen of ['moving', 'still', 'off']) assert.equal(read({'panel.feel.stage': chosen}), chosen);
});

test('with the living scene off, its start screen, result line and page rules all stand down', async () => {
    const {readFileSync} = await import('node:fs');
    const rules = file => readFileSync(new URL(`../styles/${file}`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').split('}').map(r => r.split('{').at(-2)?.trim()).filter(Boolean);
    const shown = /\[data-feel-stage="moving"\]/;
    for (const selector of rules('title_screen.css')) if (!selector.startsWith('@')) assert.ok(shown.test(selector) || /^#title_(scene|left_off)/.test(selector), selector);
    for (const selector of rules('shell_layout.css')) if (selector.includes('.talk-view')) assert.match(selector, shown, 'columns stay put while you talk');
    for (const selector of rules('live_stage.css')) if (selector.includes('data-feel-worlds')) assert.match(selector, shown);
});
