// W-OOPS3 (Dec 14) copy fixes: the opening names the button the player sees, the fitting summary agrees in number,
// and a long "from ..." chip in Learning now cannot squeeze the skill name to one letter per line.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {FIRST_HOUR_STEPS} from '../src/first_hour.js';
import {placeExits} from '../src/nearby_context_view.js';

test('the opening steps name the button each row shows: Enter for the unsafe field, Go for the cave', () => {
    // Seen on the Dec 14 save: "Infested field ... Not safe Enter" and "Nearby cave ... Go".
    const how = FIRST_HOUR_STEPS.map(s => s.how || '').join(' ');
    assert.match(how, /press the Enter button beside Infested field/);
    assert.match(how, /press Go beside Nearby cave/);
    const row = safe => placeExits({id: 'v', connected_locations: [{location: {id: 'x', name: 'X', tags: safe ? {safe_zone: true} : {}, canBeStarted: () => true}}]}, {})[0];
    assert.match(row(false).act, /^Enter /);
    assert.match(row(true).act, /^Go to /);
});
test('the fitting summary agrees in number for both treatments', () => {
    const src = readFileSync(new URL('../src/material_apprentice.js', import.meta.url), 'utf8');
    assert.doesNotMatch(src, /pieces'\} is consumed/);
    assert.match(src, /Two smoke-set pieces are'\} consumed/);
});
test('Learning now keeps the skill name at its own width beside a long chip', () => {
    const css = readFileSync(new URL('../styles/ui_extras.css', import.meta.url), 'utf8');
    // A percentage min-width resolves against the squeezed grid track, so the label column itself must not shrink below its words.
    assert.match(css, /\.learning-now \.ui-row \{grid-template-columns: minmax\(min-content, max-content\) minmax\(0, 1fr\);/);
    assert.match(css, /\.learning-now \.ui-row-chips \{flex-wrap: wrap;/);
});
