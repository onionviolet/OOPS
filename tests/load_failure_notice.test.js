import test from 'node:test';
import assert from 'node:assert/strict';
import {loadFailureText, showLoadFailureNotice, importRefusal, recoveryFile, usedAddOns} from '../src/load_failure_notice.js';
import {MissingContentError} from '../src/content_absence.js';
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
