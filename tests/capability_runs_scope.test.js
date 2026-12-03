import test from 'node:test';
import assert from 'node:assert/strict';
import {runShows, RUN_WORLDS} from '../src/capability_runs_domain.js';

test('Capability runs lists every run for the home hero and only a lead\'s own world runs in that lead\'s life (G6)', () => {
    const ids = Object.keys(RUN_WORLDS), shown = world => ids.filter(id => runShows(id, world));
    assert.deepEqual(shown('base.frontier'), ids);
    assert.deepEqual(shown(undefined), ids, 'before a world is known nothing is hidden');
    assert.deepEqual(shown('book.ri.lead.world'), ['fang']);
    assert.deepEqual(shown('book.lotm.tingen'), ['klein', 'lotm_utopia']);
    assert.deepEqual(shown('book.hp.lead.world'), ['harry', 'hp_fidelius', 'hp_evidence']);
    assert.deepEqual(shown('book.omniscient_reader.world'), ['orv_chungmuro', 'orv_story_cost']);
    assert.deepEqual(shown('book.paradise.lead.world'), ['su'], 'a life lists its own run and no other lives');
});
