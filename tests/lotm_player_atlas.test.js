import assert from 'node:assert/strict';
import test from 'node:test';
import {knownAddresses, fieldNotes, FLAT_SLEEP, tentWorkWindow, sleepLabel} from '../src/lotm_player_atlas.js';

test('leaving a previously unlisted address retains a route back only after completing the walk', () => {
    const id = 'book.lotm.cast_walk_duty_flat';
    const input = {here:'flat', initial:['flat'], walk:key => key === id && {from:'duty', to:'flat'},
        journeys:[{journey:{from:'station', to:'inn', receiptKey:'journey.arrived.trip'}}]};
    assert.deepEqual([...knownAddresses(input)], ['flat']);
    assert.deepEqual([...knownAddresses({...input, completed:{[id]:0}})], ['flat']);
    const returned = JSON.parse(JSON.stringify({completed:{[id]:1}, knowledge:{'journey.arrived.trip':{stage:'seen'}}}));
    assert.deepEqual([...knownAddresses({...input,...returned})], ['flat','duty','station','inn']);
    assert.equal(knownAddresses({...input, knowledge:{'journey.arrived.trip':{stage:'rumour'}}}).has('inn'), false);
});

test('the Atlas orders the current observer’s earned notes without reading private alternatives', () => {
    const earned = {id:'result', text:'Returned with the inspector.', at:20};
    const receipt = 'body.care.' + FLAT_SLEEP;
    const knowledge = {[receipt]:{at:140, value:'Slept.'}, 'book.lotm.arrived':{at:22, value:'Home.'},
        draft:{at:180, value:'Private alternative'}};
    assert.deepEqual(fieldNotes([earned], knowledge).map(row => row.text), ['Slept.', 'Home.', earned.text]);
    assert.deepEqual(fieldNotes([], {draft:knowledge.draft}), []);
});

test('a local learns about the shorter route only from admitted offers, with a strict closing boundary', () => {
    const ids = {referral:'intro', inquire:'normal'};
    const offers = [{id:'intro', duration:5, eligible:true}, {id:'normal', duration:20, eligible:true}];
    assert.equal(tentWorkWindow(offers.slice(1), 35, ids, 15), null);
    assert.deepEqual(tentWorkWindow(offers, 35, ids, 15),
        {saving:15, minutesLeft:35, workMinutes:15, introduced:true, ordinary:false});
    assert.equal(tentWorkWindow(offers, 20, ids, 15).introduced, false);
    assert.equal(tentWorkWindow(offers, 36, ids, 15).ordinary, true);
});

test('payment leads the local Atlas and old instructions stay in history', async () => {
    const {createDom}=await import('../scripts/headless/dom.mjs');
    const {mountPlayerAtlas}=await import('../src/ui/lotm_player_atlas.js');
    const original=globalThis.document;
    const {document}=createDom();
    try {
        globalThis.document=document;
        let panel;
        const render=mountPlayerAtlas({meters:{after:n=>{panel=n;}}});
        render({at:'Tent',atlas:{local:true,notes:[{text:'Take the agreed round.'}],offers:[]},
            tentIncident:{status:'Already paid.'}},document.createElement('section'));
        assert.equal(panel.querySelector('details p').textContent,'Take the agreed round.');
        assert.equal([...panel.children].find(n=>n.tagName==='P').textContent,'Already paid.');
        assert.equal(panel.querySelectorAll('button').length,0);
    } finally {
        if (original===undefined) delete globalThis.document;
        else globalThis.document=original;
    }
});

test('exhaustion brings home into view once, after the active scene, and respects closing the Atlas', async () => {
    const {createDom}=await import('../scripts/headless/dom.mjs');
    const {mountPlayerAtlas}=await import('../src/ui/lotm_player_atlas.js');
    const previous=globalThis.document;
    globalThis.document=createDom().document;
    try {
        const host=document.createElement('div'), meters=document.createElement('div'), notes=document.createElement('div');
        host.append(meters);
        const update=mountPlayerAtlas({meters});
        const atlas=host.querySelector('details');
        const meter={id:'lotm.rest',stage:'tired',sleepMinutes:550};
        const view={atlas:{notes:[],home:'flat'},moves:[{to:'flat',eligible:true,label:'Walk home · 2 min'}],
            meters:[meter],bodyCare:[],jobs:[],arc:{next:null}};
        update(view,notes);
        assert.ok(!atlas.open);
        meter.stage='exhausted';
        view.arc.next={id:'story'};
        update(view,notes);
        assert.ok(!atlas.open);
        view.arc.next=null;
        update(view,notes);
        assert.ok(atlas.open);
        assert.equal(atlas.querySelector('button').textContent,'Walk home · 2 min');
        atlas.open=false;
        update(view,notes);
        assert.equal(atlas.open,false);
    } finally {globalThis.document=previous;}
});

test('the Sleep button says how much sleep fills Rest, in the same number the Rest bar uses',()=>{
    const label='Sleep at your lodging to recover spirituality and cool strain · 120 min';
    const meters=n=>[{id:'lotm.rest',sleepMinutes:n}];
    assert.equal(sleepLabel(label,meters(550)),'Sleep at your lodging to recover spirituality and cool strain · 120 min, Rest needs 9 h 10 min of sleep');
    assert.equal(sleepLabel(label,meters(90)),'Sleep at your lodging to recover spirituality and cool strain · 120 min, enough to fill Rest');
    assert.equal(sleepLabel(label,meters(0)),label);
    assert.equal(sleepLabel(label,undefined),label);
});
