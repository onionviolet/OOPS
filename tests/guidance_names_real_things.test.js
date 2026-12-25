// Advice that keeps its own copy of a rule goes stale: a report offered answers the page hid, a pelt's link crafted what the
// button refused, a hint sent players to a lesson behind another button. So anything a hint puts in quotes must exist
// somewhere else as the game's own words. (Who may craft is one rule too: crafting_lesson_gate.test.js.)
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';

const files = readdirSync(new URL('../src/', import.meta.url), {recursive: true}).map(String).filter(f => f.endsWith('.js') && !f.includes('world_packs'));
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const src = [...files.map(name => ({name, text: read('../src/' + name)})), {name: 'locales/english.js', text: read('../locales/english.js')}];
const told = /(?:choose|press|open|use|pick|tick|under)\s+(?:“([^”$]{3,60})”|"([A-Z][^"$\n]{3,60})")/gi;
const code = text => text.split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');

export function strayNames(sources) {
    const all = sources.map(s => code(s.text));
    return sources.flatMap((s, i) => [...all[i].matchAll(told)].map(m => (m[1] || m[2]).replace(/\.+$/, ''))
        .filter(name => all.reduce((n, text) => n + text.split(name).length - 1, 0) < 2)
        .map(name => `${s.name}: “${name}”`));
}

test('every button or topic a hint names in quotes exists in the game', () => {
    assert.deepEqual(strayNames(src), []);
});

test('the check catches a hint for a button that was renamed', () => {
    const hint = {name: 'hint.js', text: 'say(`Open Homes and choose “Start building”.`)'};
    assert.deepEqual(strayNames([hint, {name: 'ui.js', text: "button('Begin work')"}]), ['hint.js: “Start building”']);
    assert.deepEqual(strayNames([hint, {name: 'ui.js', text: "button('Start building')"}]), []);
});
