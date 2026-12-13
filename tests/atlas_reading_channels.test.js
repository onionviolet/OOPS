import test from 'node:test';
import assert from 'node:assert/strict';
import {channelRequest,validateChannel} from '../scripts/lead_run/reading_channels.mjs';
import {passages} from '../scripts/lead_run/reading_layers.mjs';
import {toBatchLine} from '../scripts/lead_run/openai_batch.mjs';
import {squareVisit,squareAt} from '../prototypes/world-atlas/canvas-board.mjs';

const source={...passages([{prefix:'one',text:'=== Chapter 2\np1: At the market she told him she would return soon.\np2: She would never come back.'}]),targets:['c2p1','c2p2']};
const note={subject:'The promise',kind:'belief',first:'c2p1',second:'c2p2',firstChannel:'speech',secondChannel:'narration',
    evidence:'She promises to return. The narrative rules it out.',status:'shown',reading:'The promise may be sincere.',
    knower:'He hears her promise.',rival:'He might have reason to doubt her.',trial:''};
test('the same pair reaches both readers without the proposed answer',()=>{
    const bodies=['gpt-6-luna','gpt-6.1-terra'].map(model=>{
        const request=channelRequest({...source,model,id:'test',claim:'assume she lied'});
        const {model:used,...body}=toBatchLine(request).body;
        assert.equal(used,model);
        assert.equal(body.store,false);
        assert.doesNotMatch(JSON.stringify(body),/assume she lied/);
        const notes=body.text.format.schema.properties.notes;
        assert.equal(notes.maxItems,1);
        assert.deepEqual(notes.items.properties.second.enum,['c2p2']);
        assert.ok(notes.items.required.includes('firstChannel'));
        return body;
    });
    assert.deepEqual(...bodies);
    assert.throws(()=>channelRequest({...source,targets:['c2p2','c2p1']}),/ordered/);
    assert.throws(()=>channelRequest({...source,targets:['c2p1','c2p3']}),/ordered/);
});
test('keep the precise pair, competition and channel, with no private trial or copied lines',()=>{
    assert.equal(validateChannel(note,source),null);
    for(const [changes,error] of [
        [{second:'c2p1'},'focus'],[{firstChannel:'false'},'channel'],[{rival:''},'fields'],[{trial:'try'},'fields'],
        [{reading:'At the market she told him she would return soon.'},'quote']
    ])assert.equal(validateChannel({...note,...changes},source),error);
});
const entry=(at,value)=>({stage:'seen',at:1440+at,value});
const encode=(player,clock=2045)=>'YAIR-UTF8-1:'+Buffer.from(JSON.stringify({
    expansion:{lotm:{initializedAt:0,entryProfile:'lotm.early_tingen.canon_beside@1'},clock,simulation:{knowledge:{
        edwin:{secret:'Hidden outcome'},player:Object.fromEntries(Object.entries(player).map(([id,n])=>['book.lotm.bakery_customer.'+id,n]))
    }}}
})).toString('base64');
test('the player journal can lag arrival, even when the other person knows',()=>{
    const rows={'answer_square.seen':entry(567,'private text'),'caution.seen':entry(568,'private text'),
        observed:entry(594,'Edwin heard your advice but thought he could spare five minutes. He stopped at the tent.')};
    const visit=squareVisit(encode(rows));
    assert.equal(squareAt(visit,567).events.length,1);
    assert.equal(squareAt(visit,592).heard,false);
    assert.doesNotMatch(JSON.stringify(squareAt(visit,592)),/five minutes|Hidden outcome|private text/);
    assert.equal(squareAt(visit,594).heard,true);
    assert.match(squareAt(visit,594).events.at(-1).words,/five minutes/);
    assert.equal(squareAt(visit,593).heard,false);
    const earlier=squareVisit(encode({'warn.seen':entry(569,'private text')},2009));
    assert.deepEqual(squareAt(earlier,605),{at:569,events:earlier.events,heard:false});
});
test('a different game, missing entries and future observations cannot supply an outcome',()=>{
    assert.throws(()=>squareVisit('wrong'));
    assert.throws(()=>squareVisit(encode({})));
    assert.throws(()=>squareVisit(encode({observed:entry(610,'secret')})));
    const unknown=squareVisit(encode({observed:entry(605,'secret')}));
    assert.doesNotMatch(JSON.stringify(unknown),/secret|tent|Wendy/);
    assert.match(unknown.events[0].words,/journal/);
});

import {observations} from '../prototypes/world-atlas/canvas-readings.mjs';
test('only a checked pair of independent readings can produce a channel card',()=>{
    const inputs=['a','b'].map(x=>({id:x,batchId:'batch-'+x,sha:x.repeat(64)}));
    const channels={from:'Speech',to:'Private motive',by:'Reviewer',inputs};
    const row={...note,schema:'reading-layer/1',id:'channel-test-c2p1-c2p2',book:'test',lens:'relationships',phase:'channel',
        scope:'author',sourceHash:'c'.repeat(64),anchors:[...source.points.values()],channels};
    const src={kind:'layer',lane:'channel',key:'test',pass:'relationships'};
    const [card]=observations(row,src);
    assert.equal(card.channel,'Speech → Private motive');
    assert.equal(card.analysis.knower,note.knower);
    assert.doesNotMatch(JSON.stringify(card),/batch-|sourceHash/);
    for(const invalid of [{channels:null},{channels:{...channels,sealed:true}},{channels:{...channels,inputs:[inputs[0],inputs[0]]}},
        {channels:{...channels,inputs:[inputs[0],{...inputs[1],private:true}]}},{knower:''},{sourceHash:'stale'},
        {second:'c2p1'},{trial:'hand the note to the witness'}])
        assert.deepEqual(observations({...row,...invalid},src),[]);
});

test('keep old payloads reproducible and ask about silent reading in new requests',()=>{
    const request={...source,id:'check',model:'gpt-6-luna'};
    const before=channelRequest({...request,version:1}),after=channelRequest(request);
    assert.doesNotMatch(before.params.system[0].text,/audible cue/);
    assert.match(after.params.system[0].text,/audible cue/);
    assert.match(after.params.system[0].text,/guessed English name/);
    assert.deepEqual(before.params.messages,after.params.messages);
    assert.throws(()=>channelRequest({...request,version:3}),/Unknown/);
});

import {newBoard,keepPair,pairDraft,editDraft,pruneDrafts,parseBoard} from '../prototypes/world-atlas/canvas-board.mjs';
const snapshot=k=>({key:k,kind:'layer',world:k,prefix:k+'c001',file:k+'.jsonl',revision:'1',subject:k,field:'belief',
    name:'Passage '+k,words:'An observation',locator:'c1p1',pass:'relationships',label:'S',lane:'channel',index:0,line:1});
test('a private experiment stays with both stored readings and one playable life',()=>{
    const b=newBoard(),a=snapshot('a'),c=snapshot('c'),d=snapshot('d'),life='tingen-local';
    assert.throws(()=>editDraft(b,[a,c],life,'prediction','late'),/Invalid/);
    keepPair(b,a,c);keepPair(b,a,d);
    editDraft(b,[a,c],life,'prediction','late');
    editDraft(b,[c,a],life,'outcome','on time');
    editDraft(b,[a,c],'ri-gu-keeper-launch','change','cancel');
    const recovered=parseBoard(JSON.stringify(b));
    assert.equal(pairDraft(recovered,[a,c],life).outcome,'on time');
    assert.equal(pairDraft(recovered,[c,a],life).prediction,'late');
    assert.equal(pairDraft(recovered,[a,c],'ri-gu-keeper-launch').change,'cancel');
    assert.equal(pairDraft(recovered,[a,d],life),undefined);
    assert.equal(pairDraft(recovered,[a,{...c,revision:'2'}],life),undefined);
    assert.doesNotMatch(JSON.stringify(b.cards),/on time|late|cancel/);
    b.pairs.shift();assert.throws(()=>parseBoard(JSON.stringify(b)),/Invalid/);
    pruneDrafts(b);assert.deepEqual(parseBoard(JSON.stringify(b)).experiments,[]);
});
test('clearing the last field removes a draft and invalid content cannot replace it',()=>{
    const b=newBoard(),rows=[snapshot('a'),snapshot('c')],life='tingen-local';
    keepPair(b,...rows);
    editDraft(b,rows,life,'change','sooner');
    assert.throws(()=>editDraft(b,rows,life,'change','a'.repeat(1001)),/Invalid/);
    assert.throws(()=>editDraft(b,rows,life,'source','other'),/Invalid/);
    assert.throws(()=>editDraft(b,rows,'elsewhere','prediction','test'),/Invalid/);
    assert.equal(pairDraft(b,rows,life).change,'sooner');
    const broken=structuredClone(b);broken.experiments.push(broken.experiments[0]);
    assert.throws(()=>parseBoard(JSON.stringify(broken)),/Invalid/);
    editDraft(b,rows,life,'change','');assert.deepEqual(b.experiments,[]);
});

import {unmatchedNames} from '../scripts/lead_run/reading_channels.mjs';
test('flag a repeated unsupported transliteration in a translated selection without auto-correcting it',()=>{
    const observed={...note,evidence:'Aria met Mila and Jin.',knower:'The visitor told Mila about Jin.',reading:'Someone asked June.',rival:'Aria may know more.'};
    const hits=[{label:'Aria',kind:'person'},{label:'Mila',kind:'place'}];
    assert.deepEqual(unmatchedNames(observed,'小金 Jin',hits),['Mila']);
    assert.deepEqual(unmatchedNames(observed,'Jin',hits),[]);
    assert.deepEqual(unmatchedNames(observed,'小金 Jin',[...hits,{label:'Mila Grey',kind:'person'}]),[]);
    assert.match(observed.evidence,/Mila/);
});
