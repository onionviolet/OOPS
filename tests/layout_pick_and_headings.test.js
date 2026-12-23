import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {boot} from '../scripts/headless/runner.mjs';
import {createDom} from '../scripts/headless/dom.mjs';

test('Classic is chosen the first time you pick it, from the layout the game opens in', async t => {
    const game = await boot(null, {seed: 3}); t.after(() => game.close());
    const page = game.document, root = page.querySelector('#main_content'), picker = page.querySelector('[data-workspace-action="preset"]');
    assert.equal(page.querySelector('[data-workspace-action="presentation"]').value, 'proto23-parity');
    const pick = name => { picker.value = name; picker.dispatchEvent(new Event('change', {bubbles: true})); return [picker.value, root.dataset.workspaceMode]; };
    assert.deepEqual(pick('Classic'), ['Classic', 'classic']);
    assert.deepEqual(pick('Workspace'), ['Workspace', 'dock']); assert.deepEqual(pick('Classic'), ['Classic', 'classic']);
});

test('a panel opened in Classic shows its contents, and they go home when you close it', async t => {
    const game = await boot(null, {seed: 3}); t.after(() => game.close());
    const page = game.document, picker = page.querySelector('[data-workspace-action="preset"]'), panel = page.querySelector('#structured_pack_panel');
    const nav = async () => { const go = page.querySelector('#workspace_navigation select'); go.value = 'beginning'; go.dispatchEvent(new Event('change', {bubbles: true})); };
    const back = async () => { await game.click('#center_mode_back'); };
    picker.value = 'Classic'; picker.dispatchEvent(new Event('change', {bubbles: true})); const home = panel.parentElement;
    await nav(); assert.ok(panel.closest('.expanded-panel-view'), 'opened from Classic');
    picker.value = 'Workspace'; picker.dispatchEvent(new Event('change', {bubbles: true})); picker.value = 'Classic'; picker.dispatchEvent(new Event('change', {bubbles: true}));
    assert.ok(panel.closest('.expanded-panel-view'), 'still open after the layout changes');
    await back(); assert.equal(panel.closest('.expanded-panel-view'), null); assert.equal(panel.parentElement, home);
});

// Which background wins on one element, by the page's own rules: important first, then the most specific, then the latest.
const weight = selector => { const s = selector.replace(/:where\([^)]*\)/g, ''), n = re => (s.match(re) || []).length; return n(/#[\w-]+/g) * 1e4 + n(/\.[\w-]+|\[[^\]]+\]|:(?!not|is|has|:)[\w-]+/g) * 100 + n(/(?:^|[\s>+~])[a-z][\w-]*/g); };
function fillOf(el) {
    const sheets = readFileSync('styles/manifest.txt', 'utf8').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#')); let best = null, order = 0;
    for (const sheet of sheets) for (const [, heads, body] of readFileSync(sheet, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        order++; if (!/workspace-module-header|expanded-panel-heading/.test(heads)) continue; const fill = body.match(/(?:^|;)\s*background(?:-color)?\s*:\s*([^;]+)/)?.[1]; if (!fill) continue;
        for (const head of heads.split(/,(?![^(]*\))/)) { let hit = false; hit = el.matches(head.trim()); if (!hit) continue; const rank = [/!important/.test(fill) ? 1 : 0, weight(head), order]; if (!best || rank.some((r, i) => r > best.rank[i] && rank.slice(0, i).every((q, j) => q === best.rank[j]))) best = {rank, fill: fill.replace(/\s*!important/, '').trim()}; }
    }
    return best?.fill;
}
test('an opened panel’s heading covers what scrolls under it, in the phone layout and on the desktop', () => {
    for (const data of ['data-presentation="proto23-shell"', 'data-presentation="proto23-shell" data-parity="r3"', '']) {
        const {document, loadHTML} = createDom(); loadHTML(`<html><body><div id="main_content" class="workspace-active" ${data}><section class="workspace-module expanded-panel-view" data-module="beginning"><div class="workspace-module-header expanded-panel-heading">Your beginning</div></section></div></body></html>`);
        const fill = fillOf(document.querySelector('.expanded-panel-heading')); assert.ok(fill && !/transparent|none/.test(fill), `${data || 'no shell'}: ${fill}`);
    }
});

test('the page itself tells the picture what the hero has on', () => {
    assert.match(readFileSync('src/main.js', 'utf8'), /worn:wornBy\(character\.getEquipment\(\)\)/);
});
