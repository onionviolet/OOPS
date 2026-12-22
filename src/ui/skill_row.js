import {registerDomain} from '../domain_registry.js';
import {kitChip,kitElement} from './kit.js';
// Skills box row behaviour (round 25, PS281, PS282; proposals). Presentation only, no state, no saved key.
// PS281: in a wide column the percent sits inside the bar's end; in a narrow one it stays beside the name. A CSS
// container query cannot decide this, because .skill_tooltip is position:fixed and container-type would make the row
// its containing block, so the list's own width sets data-skill-wide and styles/shell_layout.css reads it.
// PS282: a name the row cuts with an ellipsis shows in full on hover (the native title is set only while it is cut).
export const WIDE_EM = 22; // the list is wide at this many body-size characters

export function watchSkillColumn(list, win = globalThis) {
    if (!list || !win.ResizeObserver) return null;
    const set = () => {
        const size = parseFloat(win.getComputedStyle(list).fontSize) || 14;
        list.dataset.skillWide = String(list.clientWidth >= WIDE_EM * size);
    };
    const watcher = new win.ResizeObserver(set); watcher.observe(list); set();
    return watcher;
}

export function fullNameOnHover(list) {
    list?.addEventListener('pointerover', event => {
        const name = event.target.closest?.('.skill_bar_name');
        if (!name) return;
        if (name.scrollWidth > name.clientWidth + 1) name.title = name.textContent.trim(); else name.removeAttribute('title');
    });
}

// SKC1 (Weibao 2026-11-22, a one-line skill list as the reference: "Sleeping 19: 4k/7k"): progress counts in short form
// inside the bar. Under 1000 a whole number (one decimal under 10); then k, M and B with one decimal under 10.
export function shortCount(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return String(value);
    const a = Math.abs(n), sign = n < 0 ? '-' : '';
    const one = (x, unit) => sign + (x < 10 ? String(Math.floor(x * 10) / 10) : String(Math.floor(x))) + unit;
    if (a < 1000) return a < 10 ? one(a, '') : sign + String(Math.floor(a));
    for (const [size, unit] of [[1e9, 'B'], [1e6, 'M'], [1e3, 'k']]) if (a >= size) return one(a / size, unit);
}


// Move the one discovered row, including its live XP and Growth controls. Categories
// keep their own saved order and expansion indices even while all their rows are pinned.
const homes = new WeakMap();
export function skillCategories(list) {
    return [...list.children].filter(group => !group.hasAttribute('data-pinned-skills'));
}
function savedSkillPins(list) {
    const group = list.firstElementChild;
    if (!group?.hasAttribute('data-pinned-skills')) return [];
    return [...group.querySelectorAll('.skill_div[data-skill]')]
        .filter(row => !row.hidden).map(row => row.dataset.skill);
}
function moveSkill(list,row,pinned) {
    const home = homes.get(row);
    let group = list.querySelector('[data-pinned-skills]');
    if (pinned && !group) {
        group = kitElement('div','skill_category_div skill_category_expanded','Pinned');
        group.dataset.pinnedSkills = '';
        group.dataset.skill_category = 'Pinned';
        const rows = kitElement('div');
        rows.dataset.skill_category_skills = 'true';
        group.append(rows);
        list.prepend(group);
    }
    const target = pinned ? group.querySelector('[data-skill_category_skills]') : home;
    target.append(row);
    target.parentNode.classList.add('skill_category_expanded');
    if (!group?.querySelector('.skill_div')) group?.remove();
    const button = row.querySelector('[data-skill-pin]');
    button.setAttribute('aria-pressed',String(pinned));
    button.textContent = pinned ? '★' : '☆';
    button.title = pinned ? 'Unpin skill' : 'Pin skill';
}
// The registry loads before XP and unlocks. Resolve saved IDs only against rows
// that survived discovery after the life has finished restoring.
let pendingPins = [];
registerDomain({
    id:'pinned_skills',
    initialState:()=>[],
    load:raw=>{pendingPins=Array.isArray(raw)?raw.filter(id=>typeof id==='string'):[];},
    save:()=>{
        const list=globalThis.document?.getElementById('skill_list');
        const pins=list?savedSkillPins(list):[];
        return pins.length?pins:undefined;
    }
});
export function restoreSkillPins(list) {
    const wanted = new Set(pendingPins);
    pendingPins = [];
    for (const row of list.querySelectorAll('.skill_div[data-skill]')) {
        if (!homes.has(row)) continue;
        const pinned = !row.hidden && wanted.has(row.dataset.skill);
        if (pinned !== !!row.closest('[data-pinned-skills]')) moveSkill(list,row,pinned);
    }
}
export function addSkillPin(list,row,sort) {
    homes.set(row,row.parentNode);
    const button = kitChip({label:'☆',pressed:false,run:()=>{
        moveSkill(list,row,!row.closest('[data-pinned-skills]'));
        sort();
        button.focus();
    }});
    button.dataset.skillPin = '';
    button.title = 'Pin skill';
    button.setAttribute('aria-label','Pin skill');
    row.querySelector('.skill_bar_text').append(button);
}
