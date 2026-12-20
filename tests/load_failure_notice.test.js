import test from 'node:test';
import assert from 'node:assert/strict';
import {loadFailureText, showLoadFailureNotice, importRefusal, recoveryFile, usedAddOns} from '../src/load_failure_notice.js';
import {MissingContentError} from '../src/content_absence.js';
import {unreadParts, inWords, UnreadPartsError, hearLoad, heardParts, doneHearing, acceptedLoss, acceptLoss, mustHold, probing, missingTemplate} from '../src/unread_parts.js';
import {readFileSync} from 'node:fs';
import {returnCard} from '../src/return_notice.js';

// PS303: a failed load says what is safe, why, and what to do, with the game's reason under Details.
test('a failed load says the save is kept and saving is paused, whatever went wrong', () => {
    for (const error of [new Error('Presentation profile: invalid effects'), new Error('Optional registration needs an explicit migration.'), new Error('Save is from a newer version.'), undefined]) {
        const t = loadFailureText(error);
        assert.match(t.safe, /kept exactly as it was/);
        assert.match(t.safe, /saving is paused/);
        assert.ok(t.reason && t.fix && !/migration|schema|registration/i.test(t.title + t.reason + t.fix), 'no developer words on the screen');
        assert.equal(t.home, null);
    }
    assert.equal(loadFailureText(new Error('Presentation profile: invalid effects')).details, 'Presentation profile: invalid effects');
    assert.equal(loadFailureText(undefined).details, 'No reason was given.');
    assert.match(loadFailureText(new Error('Optional registration needs an explicit migration.')).fix, /private_packs/);
});

test('standing somewhere missing offers the way home and says what waits', () => {
    const t = loadFailureText(new MissingContentError({title: 'Story tale', place: 'tale.loft', canGoHome: true}));
    assert.match(t.reason, /Story tale/);
    assert.equal(t.home.label, 'Wake in the Village');
    assert.match(t.home.keeps, /belongings, skills, work and neighbours/);
});

test('the missing folder is blamed only on evidence', () => {
    const cut = new SyntaxError('Unexpected end of JSON input');
    for (const options of [{}, {noFiles: true}, {noFiles: true, usedFiles: true}]) {
        const t = loadFailureText(cut, options);
        assert.equal(t.title, 'This save is damaged');
        assert.doesNotMatch(t.reason + t.fix, /private_packs|story|add-on/);
    }
    const odd = new Error('Unsupported persistent person.');
    assert.doesNotMatch(loadFailureText(odd, {noFiles: true}).reason, /private_packs/, 'nothing shows this life used add-ons');
    assert.match(loadFailureText(odd, {noFiles: true, usedFiles: true}).reason, /has used add-on content, and this copy has no private_packs folder/);
    assert.doesNotMatch(loadFailureText(new Error('Unsupported optional content state.'), {noFiles: true}).reason, /private_packs/);
    assert.equal(usedAddOns('{"truncated":'), false);
    assert.equal(usedAddOns(JSON.stringify({'current location': 'Village', content_packs: {packs: {}}})), false);
    assert.equal(usedAddOns(JSON.stringify({'current location': 'lotm.place.cast-1'})), true);
});

test('the kept copy is an export when the save can be read, and the raw text when it cannot', () => {
    const good = recoveryFile('{"a":"é"}');
    assert.equal(Buffer.from(good.body.split(':')[1], 'base64').toString('utf8'), '{"a":"é"}');
    for (const broken of ['{"truncated":', '"not an object"', 'garbage \u0000 bytes']) {
        const raw = recoveryFile(broken);
        assert.equal(raw.body, broken);
        assert.match(raw.name, /raw-recovery/);
        assert.match(raw.said, /raw recovery file/);
    }
});

test('a refused import keeps the current save and blames nothing it cannot show', async () => {
    const missing = async () => ({ok: false});
    const garbage = await importRefusal(new Error('The file is not a valid save.'), {file: 'garbage', fetchFile: missing});
    assert.match(garbage, /^That save was not opened, and the one you have is kept\./);
    assert.doesNotMatch(garbage, /private_packs|add-on|story|cut off/);
    assert.match(garbage, /not a readable save/);
    const standing = await importRefusal(new Error('This life is inside Story tale, whose files are not installed.'), {fetchFile: missing});
    assert.match(standing, /no private_packs folder/);
});

test('the notice draws nothing without a page', () => {
    assert.equal(showLoadFailureNotice(new Error('x'), {doc: null}), null);
});

test('the welcome card names only what this life had, and says when it comes back', () => {
    const row = (id, over = {}) => ({id, title: `Story ${id}`, belongings: 0, visited: false, stood: null, touched: true, ...over});
    assert.equal(returnCard([], [row('a', {touched: false})]), null);
    const away = returnCard([], [row('a', {belongings: 2, visited: true}), row('b', {touched: false})]);
    assert.deepEqual(away.rows, [{title: 'Story a', text: '2 belongings and your visit'}]);
    assert.equal(away.title, 'Waiting for their files');
    assert.match(away.note, /missing the files\. Nothing was lost/);
    assert.equal(returnCard([], [row('a', {stood: 'a.loft', belongings: 1})]).title, 'You woke in the Village');
    const back = returnCard([row('a', {belongings: 1})], []);
    assert.equal(back.title, 'Your things are back');
    assert.deepEqual(back.rows, [{title: 'Story a', text: '1 belonging'}]);
    assert.notEqual(back.signature, away.signature);
    const unnamed = returnCard([], [row('p07', {title: 'an add-on', belongings: 3, visited: true}), row('p08', {title: 'an add-on', belongings: 1})]);
    assert.deepEqual(unnamed.rows, [{title: '2 add-ons', text: '4 belongings and your visit'}]);
});

test('a load that skipped something says nothing is saved and names what can and cannot be kept', () => {
    const parts = unreadParts(['Location "Old mill" couldn\'t be found!',
        'Inventory item "{"id":"Old ration tin"}" from save on version "v0.6 couldn\'t be found!',
        'Saved favourite locations included "Old mill", which is not a valid location id',
        'Saved XP for "Literacy skill" was less than it should be based on progress with books (1 vs 2), so it was adjusted to match it!']);
    assert.deepEqual(parts.kept.map(r => [r.kind, r.name]), [['place', 'Old mill'], ['belonging', 'Old ration tin']]);
    assert.deepEqual(parts.dropped.map(r => r.kind), ['favourite place']);
    assert.deepEqual(unreadParts(['Saved XP for "Literacy skill" was less than it should be']), {kept: [], dropped: []});
    assert.equal(inWords(parts.kept.slice(0, 1)), 'the place “Old mill”');
    const t = loadFailureText(new UnreadPartsError(parts));
    assert.equal(t.kind, 'unread');
    assert.match(t.safe, /Nothing is being saved yet/);
    assert.match(t.aside.words, /Your next hour will save/);
    assert.match(t.aside.words, /stays only in your copy: the favourite place “Old mill”/);
});

test('hearing the loader restores the console and forgets the choice afterwards', () => {
    const said = [], target = {warn: m => said.push(m)}, original = target.warn;
    hearLoad(target);
    target.warn('Location "X" couldn\'t be found!');
    assert.deepEqual(heardParts().kept, [{kind: 'place', name: 'X'}]);
    doneHearing();
    assert.equal(target.warn, original);
    assert.equal(said.length, 1, 'the warning still reaches the console');
    assert.equal(acceptedLoss(), '');
});

test('every warning the loader can raise is named, apart from the correction that loses nothing', () => {
    const source = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8').split('\n');
    const templates = [];
    source.forEach((line, i) => {
        if (!/any_warnings = true/.test(line)) return;
        for (let j = i; j > i - 4; j--) {
            const found = /console\.warn\(`(.*?)`[,)]/.exec(source[j]);
            if (found) { templates.push(found[1].replace(/\$\{[^}]*\}/g, 'X')); return; }
        }
        assert.fail(`no warning text above main.js line ${i + 1}: ${line.trim()}`);
    });
    assert.ok(templates.length > 40, String(templates.length));
    for (const message of templates) {
        const parts = unreadParts([message]);
        assert.equal(parts.kept.length + parts.dropped.length, /Literacy/.test(message) ? 0 : 1, message);
    }
});

test('a chosen load stops again if something promised was skipped, and the check frame is not the player', () => {
    assert.equal(mustHold(['Location "X" couldn\'t be found!']), true, 'no choice made');
    assert.equal(probing('http://x/index.html?import_probe=abc'), true);
    assert.equal(probing('http://x/index.html?test_hooks=1'), false);
});

test('something promised that is skipped again is offered once more as not carried forward, then stops holding', () => {
    const kept = new Map(), before = globalThis.sessionStorage;
    globalThis.sessionStorage = {getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: k => kept.delete(k)};
    const said = 'Inventory item "{"id":"Old tin"}" from save on version "v0.6 couldn\'t be found!';
    const open = () => { const target = {warn() {}}; hearLoad(target); target.warn(said); };
    try {
        open(); assert.equal(mustHold(), true); assert.deepEqual(heardParts().kept.map(r => r.name), ['Old tin']);
        acceptLoss(heardParts(), () => {});
        open(); doneHearing();
        assert.equal(mustHold(), true, 'it was promised and skipped anyway');
        assert.deepEqual([heardParts().kept.length, heardParts().dropped.map(r => r.name)], [0, ['Old tin']]);
        acceptLoss(heardParts(), () => {});
        open(); doneHearing();
        assert.equal(mustHold(), false, 'the player has now agreed to leave it in the copy');
    } finally { globalThis.sessionStorage = before; hearLoad({warn() {}}); doneHearing(); }
});

test('a worn item is only set aside when a part of it really is missing', () => {
    const has = id => ['Old axe', 'Iron head', 'Ash handle'].includes(id);
    assert.equal(missingTemplate({id: 'Old test charm'}, has), 'Old test charm');
    assert.equal(missingTemplate({id: 'Iron spear', components: {head: 'Iron head', handle: 'Ash handle'}}, has), null, 'the built name has no template of its own');
    assert.equal(missingTemplate({id: 'Lost spear', components: {head: 'Lost head', handle: 'Ash handle'}}, has), 'Lost head');
    assert.equal(missingTemplate({id: 'Old axe', inventory_key: '{"id":"Old axe","lineage":{"family":"broken"}}'}, has), null, 'a broken history is a refusal, not an absence');
});
