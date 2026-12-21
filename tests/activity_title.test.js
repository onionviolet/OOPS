import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {activityTitles as worlds,readActivity,scoreActivity,dominantTitle} from '../src/activity_title.js';
test('legacy fixture is empty, recent work overtakes old work and batching preserves the result',()=>{
 const old=JSON.parse(readFileSync(new URL('./fixtures/skill-evolution-legacy.json',import.meta.url)));
 const start=readActivity(old.activity_title),rule=worlds['base.frontier'];
 const fought=scoreActivity(rule,start,'a','combat',720);
 const worked=scoreActivity(rule,fought,'a','work',720);
 assert.equal(dominantTitle(rule,worked),'Village hand');
 assert.equal(dominantTitle(worlds['book.lotm.tingen'],worked),'Office regular');
 const split=scoreActivity(rule,scoreActivity(rule,fought,'a','work',360),'a','work',360);
 assert.ok(Math.abs(split.scores.work-worked.scores.work)<1e-8);
 assert.deepEqual(readActivity(JSON.parse(JSON.stringify(worked))),worked);
 assert.equal(scoreActivity(rule,worked,'b','rest',1).scores.work,undefined);
 assert.throws(()=>readActivity({...worked,revision:2}));
});
test('a first brush with an activity names no title; sustained practice does',()=>{
 const rule=worlds['base.frontier'];
 let state=scoreActivity(rule,readActivity(),'a','combat',1);
 assert.equal(dominantTitle(rule,state),undefined);
 state=scoreActivity(rule,state,'a','combat',200);
 assert.equal(dominantTitle(rule,state),undefined,'under the bar, scores are kept but unnamed');
 assert.ok(state.scores.combat>100);
 state=scoreActivity(rule,state,'a','combat',400);
 assert.equal(dominantTitle(rule,state),'Field veteran');
 assert.equal(dominantTitle(worlds['book.lotm.tingen'],scoreActivity(worlds['book.lotm.tingen'],readActivity(),'a','work',480)),'Office regular');
});
