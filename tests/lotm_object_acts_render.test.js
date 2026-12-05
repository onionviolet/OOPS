// UIV1 and the "Done here" fold, on a synthetic view: needs no private pack or checkpoint, so every checkout runs it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createDom} from '../scripts/headless/dom.mjs';
import {ONCE_DONE_REASON} from '../src/simulation.js';
import {decorateActionComponents} from '../src/ui_components.js';
const dom=createDom();dom.loadHTML('<html><body></body></html>');globalThis.document=dom.document;
globalThis.MutationObserver??=class{observe(){}disconnect(){}};globalThis.IntersectionObserver??=class{observe(){}disconnect(){}};
const {createLotmPanel}=await import('../src/book_world_lotm_ui.js');
const base={enrolled:true,resident:true,entryProfile:'lotm.early_tingen.canon_beside@1',at:'Bakery',atId:'bakery',localClock:'Day 2',actions:[],records:[],places:[],moves:[],jobs:[]};
const act=(id,label,eligible,reasons=[])=>({id,label,description:`About ${label}.`,eligible,reasons,knowledgeKey:`k.${id}`});
const OPEN=act('fixture.open','Sweep the floor',true);
const SHUT=act('fixture.shut','Buy a loaf',false,['Not enough pence.']);
const DONE=act('fixture.done','Read the notice',false,[ONCE_DONE_REASON]);
function mount(objectActs){
 const home=document.createElement('div');document.body.append(home);
 createLotmPanel({read:()=>({...base,objectActs}),observer:()=>({sees:()=>true}),discovered:()=>true,act(){},cancel(){},beginWait(){},move(){},enroll(){},home,readOwed:()=>null});
 // The stub MutationObserver never fires, so run the page-wide disabled-reason sweeper by hand, as the browser would.
 decorateActionComponents(home);
 return home;
}
const visible=n=>!n.hidden&&!n.closest('[hidden]');

test('shut acts print their reason once and finished once-only acts fold into a closed Done here list',()=>{
 const home=mount([OPEN,SHUT,DONE]);
 const block=home.querySelector('details[data-lotm-object-acts]');
 assert.ok(block,'Things at hand renders');
 assert.equal(block.querySelector(':scope > summary').textContent,'Things at hand');
 const rows=[...block.querySelectorAll(':scope > [data-panel-row]')];
 assert.equal(rows.length,2,'open list holds the eligible act and the merely shut one');
 const shutRow=rows.find(r=>r.querySelector('button').textContent.includes('Buy a loaf'));
 assert.ok(shutRow.querySelector('button').disabled);
 // Leaf elements that carry the reason and are not hidden: exactly one copy in the whole block.
 const copies=[...block.querySelectorAll('*')].filter(n=>visible(n)&&n.children.length===0&&/Not enough pence/.test(n.textContent));
 assert.equal(copies.length,1,'one visible copy of the reason');
 assert.ok(shutRow.contains(copies[0])||shutRow.nextElementSibling?.contains(copies[0]),'the copy sits with the shut row');
 assert.ok(!rows.some(r=>/already been completed/.test(r.textContent)),'no open row says it is already completed');
 assert.ok(!/already been completed/.test([...block.querySelectorAll('*')].filter(n=>visible(n)&&!n.closest('details[data-lotm-object-acts-done]')).map(n=>n.children.length?'':n.textContent).join(' ')),'no visible copy of the once-done reason outside Done here');
 const done=block.querySelector('details[data-lotm-object-acts-done]');
 assert.ok(done,'Done here list exists');
 assert.equal(done.open,false);
 assert.equal(done.querySelector(':scope > summary').textContent,'Done here · 1');
 assert.equal(done.querySelectorAll('button').length,0);
 assert.match(done.textContent,/Read the notice/);
});

test('with no finished acts there is no Done here list',()=>{
 const home=mount([OPEN,SHUT]);
 assert.ok(home.querySelector('details[data-lotm-object-acts]'));
 assert.equal(home.querySelector('[data-lotm-object-acts-done]'),null);
});
