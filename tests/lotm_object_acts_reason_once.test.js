// UIV1: a shut "Things at hand" act prints its reason once. The reason line lives in the button's row, worded as the page sweeper words it, so the sweeper adds no second visible copy.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {boot} from '../scripts/headless/runner.mjs';
// Private research file: untracked, so a linked worktree can point at the main checkout's copy with LOTM_CHECKPOINT.
// Use the end of the newest mounted episode: an earlier checkpoint has the next episode stage ready, and the
// ordered-episode filter then hides every other object act. Move this when a later episode is mounted.
const REL = 'docs/research/novels/lord-of-mysteries/private/kj3bo-maynard-scene-2026-12-05/run3-errata/completed-checkpoint.json';
const SAVE = [process.env.LOTM_CHECKPOINT, new URL('../' + REL, import.meta.url).pathname].find(p => p && fs.existsSync(p)) || '';
test('finished object acts fold away and shut ones show one visible reason per row', {skip: !SAVE && 'private checkpoint not present'}, async t => {
    const game = await boot(JSON.parse(fs.readFileSync(SAVE, 'utf8')), {seed: 7});
    t.after(() => game.close());
    await game.settle(800);
    // Finished once-only acts fold into a closed "Done here" list with no buttons; this checkpoint has two.
    const done = document.querySelector('details[data-lotm-object-acts] details[data-lotm-object-acts-done]');
    assert(done && !done.open, 'finished acts sit in a closed Done here list');
    assert.match(done.querySelector('summary').textContent, /^Done here · [1-9]/);
    assert.equal(done.querySelectorAll('button').length, 0);
    assert(![...document.querySelectorAll('details[data-lotm-object-acts] [data-panel-row]')].some(r => /already been completed/.test(r.textContent)), 'no open row says it is already completed');
    // Any act still shut for another reason prints that reason once.
    const rows = [...document.querySelectorAll('details[data-lotm-object-acts] [data-panel-row]')].filter(r => r.querySelector('button:disabled'));
    for (const row of rows) {
        // The row and any line printed straight after it before the next description.
        const after = []; for (let n = row.nextElementSibling; n && n.tagName !== 'P'; n = n.nextElementSibling) after.push(n);
        const lines = [...row.querySelectorAll('.ui-disabled-reason,span:not(.action-chip)'), ...after].filter(n => !n.hidden);
        assert.equal(lines.length, 1, `one reason line for ${row.querySelector('button').textContent}`);
    }
});
