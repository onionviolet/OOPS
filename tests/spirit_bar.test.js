// Spirituality is a vitals bar beside HP and stamina, not a status-line word (Weibao 2026-12-06).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createDom} from '../scripts/headless/dom.mjs';
import {spiritPool, spiritText, isSpiritEnergy, renderSpiritBar, SPIRIT_ENERGY_IDS} from '../src/ui/spirit_bar.js';
import {statusReserveWords} from '../src/ui/status_line.js';

const energy = (id, label, reserve, capacity) => ({policy: {id, revision: 1, label, capacity, output: 1, control: 1, efficiencyNumerator: 1, efficiencyDenominator: 1, strainLimit: 6, strainPerUse: 1}, reserve, strain: 0});
const stateWith = energies => ({actors: {player: {worldId: 'w'}}, simulation: {energies: {player: energies}, people: {player: {}}, sessions: {}}});

test('the spirituality pool reads in the vitals label format and only for lives that hold it', () => {
    const [tingen, seat] = SPIRIT_ENERGY_IDS;
    assert.equal(spiritText({label: 'Spirituality', reserve: 0, capacity: 3}), '0/3 spirituality');
    assert.equal(spiritPool([]), null);
    assert.equal(spiritPool([{id: 'book.ri.lead.primeval', label: 'Primeval essence', reserve: 4, capacity: 44}]), null, 'other pools are not spirituality');
    assert.equal(spiritPool([{id: seat, reserve: 2, capacity: 3}, {id: tingen, reserve: 1, capacity: 3}]).id, tingen, 'the Tingen pool wins when both exist');
    assert.equal(spiritPool([{id: seat, reserve: 2, capacity: 3}]).id, seat, 'the book-seat Seer pool shows too');
    assert.ok(isSpiritEnergy({id: tingen}) && isSpiritEnergy({id: seat}) && !isSpiritEnergy({id: 'x'}));
});

test('the status line no longer carries spirituality but keeps other pools', () => {
    const [tingen] = SPIRIT_ENERGY_IDS;
    const only = stateWith({[tingen]: energy(tingen, 'Spirituality', 0, 3)});
    assert.equal(statusReserveWords(only), '');
    const both = stateWith({[tingen]: energy(tingen, 'Spirituality', 0, 3), 'book.ri.lead.primeval': energy('book.ri.lead.primeval', 'Primeval essence', 10, 44)});
    assert.equal(statusReserveWords(both), 'Primeval essence 10/44');
});

test('the bar element sits after mana in the vitals block, hidden until a life holds the pool', () => {
    const {document, loadHTML} = createDom();
    loadHTML(readFileSync(new URL('../index.html', import.meta.url), 'utf8'));
    const ids = [...document.getElementById('basic_character_info_div').children].map(c => c.id);
    assert.ok(ids.indexOf('character_spirituality_div') > ids.indexOf('character_mana_div'));
    const host = document.getElementById('character_spirituality_div');
    assert.equal(host.hidden, true, 'hidden by default so other lives look as before');
    const [tingen] = SPIRIT_ENERGY_IDS;
    renderSpiritBar(stateWith({[tingen]: energy(tingen, 'Spirituality', 2, 3)}), document);
    assert.equal(host.hidden, false);
    assert.equal(document.getElementById('character_spirituality_value').innerText, '2/3 spirituality');
    assert.equal(document.getElementById('character_spirituality_bar_current').style.width, `${200 / 3}%`);
    assert.equal(host.getAttribute('role'), 'meter');
    renderSpiritBar(stateWith({}), document);
    assert.equal(host.hidden, true, 'a life without the pool hides it again');
});
