import test from 'node:test';
import assert from 'node:assert/strict';
import {travelerTalk} from '../src/generated_people.js';
import {villageActions} from '../src/village_content.js';
import {ROAD_ADVICE,AFTERMATH_ID} from '../src/story_aftermath.js';
import {readFileSync} from 'node:fs';
const people=['kind','curious','patient','practical','sociable','reserved'];
test('talking with a traveler gives you their words, and the trait you then know',()=>{
 const lines=new Set();
 for(const trait of people){
  const said=travelerTalk({name:'Ada',knownTraits:[trait]});
  assert.match(said,/^Ada: “.+”/);assert.match(said,new RegExp(trait));lines.add(said);
 }
 assert.equal(lines.size,people.length);
});
test('where a traveler is from is said once, and only when the game knows it',()=>{
 const p={name:'Ada',knownTraits:['kind'],origin:{kind:'refugee',faction:'northern'}};
 assert.match(travelerTalk(p),/northern reach when the war came/);
 assert.match(travelerTalk({...p,origin:{kind:'settler',faction:'northern'}}),/from the northern reach/);
 assert.doesNotMatch(travelerTalk({...p,knownTraits:['kind','patient']}),/reach/);
 assert.doesNotMatch(travelerTalk({name:'Ada',knownTraits:['kind']}),/reach|undefined/);
});
test('road advice and the route briefings say what the route is',()=>{
 for(const id of ['village.morning_circle','village.chalk_copy'])assert.match(JSON.stringify(villageActions.find(a=>a.id===id).outcomes),/drainage cuts/);
 assert.match(ROAD_ADVICE,/drainage cuts/);
 const src=readFileSync(new URL('../src/simulation.js',import.meta.url),'utf8');
 assert.match(src,/AFTERMATH_ID[^\n]*ROAD_ADVICE/);
});
