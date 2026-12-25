// A visitor's question and the answers to it belong in one place, and "Talk with" goes there.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createDom} from '../scripts/headless/dom.mjs';
import {createLocalLifePanel} from '../src/absorb_c2/panel.js';
import {normalizeLocalLife, localLifeAction} from '../src/absorb_c2/local_life.js';

function setup(t, more = {}) {
    const dom = createDom(), doc = dom.document, prior = globalThis.document;
    dom.loadHTML('<html><body></body></html>');
    globalThis.document = doc;
    t.after(() => {if (prior === undefined) delete globalThis.document; else globalThis.document = prior;});
    const context = {worldId: 'base.frontier', location: 'Village', alive: true, idle: true, day: 1, clock: 15, calendarMinute: 735, money: 102, perception: 0, ...more};
    let state = normalizeLocalLife({schema: 1, encounter: 'runner'});
    const container = doc.createElement('div'), done = [];
    doc.body.append(container);
    const panel = createLocalLifePanel({container, read: () => ({state, context}), act: id => {
        const plan = localLifeAction(state, context, id);
        done.push(id); state = plan.state; context.money += plan.native.money; return plan;
    }});
    return {panel, context, done, body: panel.panel.children[1], reload() {state = normalizeLocalLife(JSON.parse(JSON.stringify(state))); panel.render();}};
}
const ids = node => [...node.querySelectorAll('button')].map(b => b.dataset.localLifeAction);

test('both answers sit straight under what she asks, before anything else to press', t => {
    const f = setup(t), rows = [...f.body.children], asks = rows.findIndex(n => /Could you stand me a meal/.test(n.textContent));
    assert.ok(asks >= 0);
    assert.deepEqual(ids(rows[asks + 1]), ['help', 'decline']);
    assert.deepEqual(ids(f.body).filter(id => id === 'help' || id === 'decline'), ['help', 'decline'], 'and nowhere else in the list');
    assert.equal(ids(f.body)[0], 'help');
    assert.match(f.panel.panel.children[0].textContent, /Corrie is waiting/);
    f.reload();
    assert.equal(ids(f.body)[0], 'help', 'still there after a reload');
});

test('short of coin, both answers still show, with the price you cannot meet greyed', t => {
    const f = setup(t, {money: 4}), [help, decline] = ['help', 'decline'].map(id => f.body.querySelector(`button[data-local-life-action="${id}"]`));
    assert.equal(help.disabled, true);
    assert.equal(decline.disabled, false);
    assert.doesNotMatch(f.body.querySelector('.local-life-later')?.textContent || '', /Corrie/);
});

test('talking to her takes you to the first answer, and pressing it once is enough', t => {
    const f = setup(t), asked = [];
    f.body.querySelector('button').scrollIntoView = o => asked.push(o.block);
    f.panel.answer('visitor_corrie');
    assert.deepEqual([...new Set(asked)], ['center'], 'clear of a phone’s bottom bar');
    assert.equal(f.panel.panel.open, true);
    assert.equal(document.activeElement?.dataset.localLifeAction, 'help');
    document.activeElement.click();
    assert.deepEqual(f.done, ['help']);
    assert.equal(f.context.money, 97);
    assert.match(f.panel.panel.children[2].textContent, /meal/i);
    assert.equal(ids(f.body).includes('help'), false);
});

test('no style rule hides her answers in the middle', () => {
    const css = readFileSync(new URL('../styles/shell_chrome.css', import.meta.url), 'utf8');
    assert.doesNotMatch(css, /data-local-life-action="(help|decline)"\][^{]*\{\s*display:\s*none/);
});
