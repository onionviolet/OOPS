import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeLocalLife,localLifeAction,localLifeWaiting,localLifeView,localLifePeople,advanceLocalLife} from '../src/absorb_c2/local_life.js';
import {neighborWorld,startNeighbors} from '../src/neighbors.js';
import {CHAPTERS} from '../src/neighbors_content.js';
import {ROAD_NEWS} from '../src/absorb_c2/road_runner.js';

const at=(day,more={})=>({worldId:'base.frontier',location:'Village',alive:true,idle:true,clock:(day-1)*1440+750,calendarMinute:(day-1)*1440+750,day,money:100,perception:0,villageReputation:0,...more});
const met=(day=1,more={})=>({...normalizeLocalLife(),encounter:'runner',hubDay:day-1,neighbors:startNeighbors(1),...more});
const reload=s=>normalizeLocalLife(JSON.parse(JSON.stringify(s)));
// Her parcel, if she left one, is collected first: that card stands in front of hers.
const again=(s,day)=>{const p=localLifeAction(reload(s),at(day),'neighbor:claim:parcel');return {...reload(p.ok?p.state:s),encounter:'runner',hubDay:day-1};};
const card=(s,day,more)=>localLifeWaiting(s,at(day,more),()=>{});
const act=(s,day,id,more)=>localLifeAction(s,at(day,more),id);

test('the runner has a name and asks in her own words',()=>{
 const row=card(met(),1);
 assert.equal(row.who,'Corrie, supply runner');
 assert.match(row.reason,/^“.*Corrie.*”$/);
 for(const text of [localLifeView(met(),at(1)).encounter,...row.actions.map(a=>a.label)])assert.doesNotMatch(text,/\bthe runner\b|A supply runner/);
});
test('feed her and you hear the road news, and it is something the game goes on to record',()=>{
 const p=act(met(),1,'help'),said=p.messages.join(' ');
 assert.match(said,/tracks.*mill/);assert.match(said,/tell Harl/);assert.doesNotMatch(said,/account of the road/);
 assert.equal(p.native.money,-5);assert.equal(p.native.skillXp.Perception,2);assert.equal(p.state.runnerMealsIssued,1);
 const later=neighborWorld(p.state.neighbors,8);
 assert.match(later.news.find(n=>n.who==='runner').text,/Corrie.*warned Harl about tracks by the mill/);
 assert.match(later.news.find(n=>n.chapter==='harl.prowler').text,/warning/);
});
test('every piece of road news is about a trouble that is open when she says it',()=>{
 for(const id of Object.keys(ROAD_NEWS))assert.ok(CHAPTERS[id],id);
 let s=met(1),heard=new Set();
 for(let day=1;day<=60;day++){
  s=again(s,day);
  const world=neighborWorld(s.neighbors,day),p=act(s,day,'help'),said=p.messages.join(' ');
  const topics=Object.entries(ROAD_NEWS).filter(([,line])=>said.includes(line));
  assert.ok(topics.length<=1);
  for(const [id] of topics){heard.add(id);assert.ok(Object.values(world.open).some(o=>o.id===id)||id==='harl.prowler'&&!world.news.some(n=>n.chapter===id),id+' on day '+day);}
  if(!topics.length)assert.match(said,/Nothing new|nothing to tell/);
  s=p.state;
 }
 assert.ok(heard.size>=4,[...heard].join());
});
test('she does not tell the same news twice while it lasts',()=>{
 const p=act(met(),1,'help'),q=act(again(p.state,3),3,'help');
 assert.doesNotMatch(q.messages.join(' '),/tracks/);
});
test('she only promises to warn Harl when she will',()=>{
 const no=act(met(),1,'decline'),yes=act(again(no.state,3),3,'help');
 assert.match(yes.messages.join(' '),/tracks/);assert.doesNotMatch(yes.messages.join(' '),/I’ll tell Harl/);
});
test('next time she starts from what you did, through a reload',()=>{
 const fed=card(again(act(met(),1,'help').state,4),4).reason;
 const sent=card(again(act(met(),1,'decline').state,4),4).reason;
 const short=card(again(act(met(),1,'decline',{money:2}).state,4),4).reason;
 assert.match(fed,/told Harl/);assert.match(sent,/Pennicks’ loft/);assert.match(short,/nothing to spare/);
 assert.equal(new Set([fed,sent,short,card(met(),1).reason]).size,4);
 // The latest answer counts, not the first.
 const turned=act(again(act(met(),1,'decline').state,4),4,'help').state;
 assert.doesNotMatch(card(again(turned,5),5).reason,/loft|no last time/);
});
test('two of the same answer running do not get the same words',()=>{
 for(const [id,more] of [['help',{}],['decline',{}],['decline',{money:0}]]){
  let s=act(met(),1,id,more).state;const seen=[];
  for(const day of [6,7,8]){s=again(s,day);seen.push(card(s,day).reason);s=act(s,day,id,more).state;}
  assert.notEqual(seen[0],seen[1]);assert.notEqual(seen[1],seen[2]);
 }
});
test('with too little money you can say so, and she takes it well',()=>{
 const row=card(met(),1,{money:4});
 assert.equal(row.actions[0].disabled,true);assert.equal(row.actions[1].disabled,false);assert.match(row.actions[1].label,/can’t spare/);
 const p=act(met(),1,'decline',{money:4});
 assert.equal(p.native.money,0);assert.match(p.messages.join(' '),/“.*”/);
 assert.doesNotMatch(card(met(),1,{money:5}).actions[1].label,/can’t spare/);
});
test('she is not at the well while the game has her up the road',()=>{
 const s={...act(met(),1,'help').state,lastLocation:'Village',lastClock:at(2).clock-60,lastHubAttempt:at(2).clock-60,visitorMet:true};
 assert.equal(advanceLocalLife(s,at(2),()=>0).state.encounter,null);
 const back={...s,lastClock:at(4).clock-60,lastHubAttempt:at(4).clock-60};
 assert.equal(advanceLocalLife(back,at(4),()=>0).state.encounter,'runner');
});
test('a save from before her name still works, and claims only what it can know',()=>{
 const old={schema:3,homeMinutes:0,itemsBought:0,watchMinutes:0,watchShifts:0,parcelStep:0,runnerMealsIssued:0,runnerMealsUsed:0,encounter:'runner',hubDay:0};
 assert.match(card(reload(old),1).reason,/I’m Corrie/);
 assert.equal(act(reload(old),1,'help').ok,true);
 const mixed=reload({...old,helped:3,declined:2,runnerMealsIssued:3});
 assert.doesNotMatch(card(mixed,9).reason,/last time|you said|you fed/i);
 assert.match(card(reload({...old,helped:2,runnerMealsIssued:2}),9).reason,/last time/);
 assert.equal(reload({...old,runner:{last:'nonsense',told:7}}).runner,undefined);
});
test('late news from her does not warn Harl about a badger already dealt with',()=>{
 const start={...startNeighbors(1),acts:[{d:3,t:'harl.prowler',c:'trap'},{d:9,t:'runner',c:'fed'}]};
 const text=neighborWorld(start,12).news.find(n=>n.who==='runner').text;
 assert.match(text,/parcel/);assert.doesNotMatch(text,/tracks/);
});
test('the courier with the pamphlet has the name the game says it has',()=>{
 const seen=advanceLocalLife({...normalizeLocalLife(),lastClock:0},at(1),()=>0);
 const said=seen.messages.find(m=>/pamphlet/.test(m));assert.match(said,/Pask/);assert.doesNotMatch(said,/Their name now stays/);
 assert.match(localLifeView(seen.state,at(1)).rows.find(r=>r.id==='pamphlet').label,/Pask/);
});
test('while she waits she is listed with the people here, and only here',()=>{
 assert.deepEqual(localLifePeople(met(),at(1)).map(p=>[p.name,p.role]),[['Corrie','supply runner']]);
 assert.deepEqual(localLifePeople(met(),at(1,{location:'Infested field'})),[]);
 assert.deepEqual(localLifePeople(act(met(),1,'help').state,at(1)),[]);
});
