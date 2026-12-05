// UIV1: a shut "Things at hand" act prints its reason once. The reason line lives in the button's row, worded as the page sweeper words it, so the sweeper adds no second visible copy.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {boot} from '../scripts/headless/runner.mjs';
// Private research file: untracked, so a linked worktree can point at the main checkout's copy with LOTM_CHECKPOINT.
const REL = 'docs/research/novels/lord-of-mysteries/private/kj3bn-promotion-2026-12-05/run4-late-rent/completed-checkpoint.json';
const SAVE = [process.env.LOTM_CHECKPOINT, new URL('../' + REL, import.meta.url).pathname].find(p => p && fs.existsSync(p)) || '';
test('shut object acts show one visible reason per row', {skip: !SAVE && 'private checkpoint not present'}, async t => {
    const game = await boot(JSON.parse(fs.readFileSync(SAVE, 'utf8')), {seed: 7});
    t.after(() => game.close());
    await game.settle(800);
    const rows = [...document.querySelectorAll('details[data-lotm-object-acts] [data-panel-row]')].filter(r => r.querySelector('button:disabled'));
    assert(rows.length > 5, 'the checkpoint has shut object acts');
    for (const row of rows) {
        // The row and any line printed straight after it before the next description.
        const after = []; for (let n = row.nextElementSibling; n && n.tagName !== 'P'; n = n.nextElementSibling) after.push(n);
        const lines = [...row.querySelectorAll('.ui-disabled-reason,span:not(.action-chip)'), ...after].filter(n => !n.hidden);
        assert.equal(lines.length, 1, `one reason line for ${row.querySelector('button').textContent}`);
    }
});
