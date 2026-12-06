// The Spirituality pool as a vitals bar, beside HP and stamina (Weibao 2026-12-06: "spirituality can be a separate bar
// along the hp and stuff rather than some odd place"). A view of the existing energy record (energy_resources.js
// energyView); nothing is stored. A life holds one spirituality pool: the Tingen Seer's, or the book-seat Seer's own
// (same label and shape, own id, never together). Other pools (Gu essence, mana-style reserves) stay in the status line.
import {energyView} from '../energy_resources.js';
import {observerView} from '../observer_view.js';
import {LOTM_IDS} from '../book_world_lotm_ids.js';
import {BE_SEER_ENERGY_ID} from '../book_world_lotm_be_seer.js';
import {mark_vital_meter} from './bar_semantics.js';

export const SPIRIT_ENERGY_IDS = Object.freeze([LOTM_IDS.energy, BE_SEER_ENERGY_ID]);
export const isSpiritEnergy = e => SPIRIT_ENERGY_IDS.includes(e?.id);
// The pool this life holds, from a list of energy views, or null.
export function spiritPool(energies = []) {
    return SPIRIT_ENERGY_IDS.map(id => energies.find(e => e?.id === id && e.capacity > 0 && Number.isFinite(e.reserve))).find(Boolean) || null;
}
// Same label format as the other vitals: "0/3 spirituality".
export const spiritText = pool => `${pool.reserve}/${pool.capacity} ${String(pool.label || 'spirituality').toLowerCase()}`;

export function renderSpiritBar(state, doc = document) {
    const host = doc.getElementById('character_spirituality_div');
    if (!host) return;
    const {actorId} = state ? observerView(state) : {};
    const pool = state ? spiritPool(energyView(state, actorId)) : null;
    if (!pool) { if (!host.hidden) host.hidden = true; return; }
    if (host.hidden) host.hidden = false;
    const text = spiritText(pool), value = doc.getElementById('character_spirituality_value'), fill = doc.getElementById('character_spirituality_bar_current');
    if (value && value.innerText !== text) value.innerText = text;
    if (fill) fill.style.width = `${(pool.reserve * 100 / pool.capacity).toString()}%`;
    mark_vital_meter(host, {label: pool.label, value: pool.reserve, max: pool.capacity, unit: 'spirituality', low: .25});
}
