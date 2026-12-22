// PRS5/PRS6: the engine-word lint in check_player_text.mjs, including text set through UI helper calls.
import test from 'node:test';
import assert from 'node:assert/strict';
import {scanSource} from '../scripts/check_player_text.mjs';

const words = source => scanSource('src/x.js', source).map(hit => hit.word);

test('hover text, spoken labels and panel paragraphs are read, whatever helper sets them', () => {
    assert.deepEqual(words("setProperty(heading,'title','Your native character. Open Stats for more.');"), ['native']);
    assert.deepEqual(words("button.title = busy ? 'Wait a moment before trying.' : 'Open native equipment slots.';"), ['native']);
    assert.deepEqual(words("row.setAttribute('aria-label', 'Every actual thing you carry today');"), ['actual']);
    assert.deepEqual(words("panel.append(node('p', 'Counts finished work; the native clock decides.'));"), ['native'], 'a semicolon inside the sentence does not end the call');
});

test('code inside a template is not text the player reads, but the strings it picks from are', () => {
    assert.deepEqual(words("panel.append(node('p', `${row.label}. ${row.eligible ? 'Ready when you are.' : ''}`));"), []);
    assert.deepEqual(words("panel.append(node('p', `Your roof today: ${dry ? 'it keeps the native weather out' : 'it leaks'}`));"), ['native']);
});

test('one string is counted once, and an allowed line passes', () => {
    assert.deepEqual(words("el.title = 'Open native equipment slots now.'; const row = {label: 'Open native equipment slots now.'};"), ['native', 'native']);
    assert.deepEqual(words("button.title = 'Changes save in this browser.'; // player-text: allow kept per browser"), []);
});
