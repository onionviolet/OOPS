import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fresh,run,wait,at,save} from './lotm_helpers.js';
import {LOTM_LOCATIONS as L} from '../src/book_world_lotm_ids.js';
import {validateLotmState} from '../src/book_world_lotm_state.js';
import {validateLotmEnvelope} from '../src/book_world_lotm_envelope.js';
import {NIGHTHAWKS} from '../src/book_world_lotm_merit.js';
import {LOTM_FORMULA_ROWS} from '../src/lotm_formula_rows.js';

// Notes for the people who make the game: where a fact came from, and what we made up.
const workshop=/\[[STWI] |\bauthored\b|\btable \d/;
test('the bench, the evidence store and the districts keep workshop notes to themselves',()=>{
 for(const r of [...NIGHTHAWKS.missions,...NIGHTHAWKS.store])assert.doesNotMatch(`${r.label} ${r.risk||r.text}`,workshop,r.id);
 for(const r of LOTM_FORMULA_ROWS)assert.doesNotMatch(r.ritual?.text||'',workshop,r.id);
 const panel=readFileSync(new URL('../src/book_world_lotm_ui.js',import.meta.url),'utf8');
 assert.doesNotMatch(panel,/\$\{[a-z.]*evidence\}\]/,'the bench prints no source tags');
});
const pass=(p,n)=>{const end=p.state.clock+n;while(p.state.clock<end)p=wait(p,end-p.state.clock);return p;};
const reload=p=>{const q=JSON.parse(JSON.stringify(p));assert.ok(validateLotmState(q.state));assert.ok(validateLotmEnvelope(save(q)));return q;};
const note=(p,key)=>p.state.simulation.knowledge.player['book.lotm.'+key].value;
const begun=()=>{let p=run(fresh(500),'report_in');for(const k of ['accept_allocation','ingest'])p=run(p,k);return p;};
test('a watch can be stood in the morning, so what is written down says nothing about lamps, even from a save made halfway',()=>{
 const half=reload(pass(run(begun(),'merit_cold_room_watch'),30));
 assert.match(JSON.stringify(half.state.simulation.jobs),/lamps burned low/,'the saved work keeps its own words');
 const done=reload(pass(half,30));
 assert.match(note(done,'merit.cold_room_watch'),/^You sat with the covered dead until the hour was up\. .*Merit earned: 2\.$/);
});
test('arriving at the university says when the gatehouse is manned and not who made that up',()=>{
 const there=reload(pass(run(at(begun(),L.workroom),'walk_workroom_university'),25));
 assert.match(note(there,'arrived'),/first 16 hours of each branch day\)/);assert.doesNotMatch(note(there,'arrived'),workshop);
});
