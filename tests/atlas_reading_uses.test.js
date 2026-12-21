import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {boardUses,editDraft,keepPair,libraryVisit,newBoard,parseBoard} from '../prototypes/world-atlas/canvas-board.mjs';
import {useStatus} from '../prototypes/world-atlas/canvas-readings.mjs';
import {NATIVE_EVIDENCE_CARDS} from '../prototypes/world-atlas/atlas-native-evidence.mjs';
const row=key=>({kind:'layer',key,file:key+'.jsonl',revision:'1',line:1,index:0,subject:key,field:'rule',words:'study',name:key,
    pass:'continuity',world:'hp',prefix:key+'c001',label:'S',lane:'window',locator:'c1p2'});
test('a private board can compare each recorded life independently without multiplying readings',()=>{
    const b=newBoard(),a=row('a'),c=row('c'),d=row('d');
    keepPair(b,a,c);keepPair(b,d,a);
    const routes=NATIVE_EVIDENCE_CARDS.map(e=>e.id);
    for(const id of routes)editDraft(b,[a,c],id,'prediction','sooner',routes);
    editDraft(b,[c,a],'harry-library','outcome','one attempt');
    assert.throws(()=>editDraft(b,[c,a],'unlisted-life','outcome','later',routes));
    const saved=parseBoard(JSON.stringify(b)),summary=boardUses(saved);
    assert.equal(summary.experiments,routes.length);
    assert.equal(summary.observations,1);
    assert.equal(summary.predictions,routes.length-1);
    assert.equal(summary.readings.length,3);
    assert.equal(summary.pairs[1].drafts.length,0);
    assert.equal(summary.pairs[0].drafts.find(d=>d.outcome).life,'harry-library');
});
test('a library visit keeps completed action counts separate from success and raw game text',()=>{
    const base='book.hp.lead.library_work', encode=(a,b,c,extensions=[{id:base}])=>'YAIR-UTF8-1:'+Buffer.from(JSON.stringify({
        content_packs:{structured:{extensions}},expansion:{actors:{player:{completed:{[base+'.levitate_book']:a,[base+'.move_ladder']:b,[base+'.copy_chart']:c}},
        another:{secret:'private'}},simulation:{knowledge:{player:{secret:'do not copy'}}}}})).toString('base64');
    assert.deepEqual(libraryVisit(encode(1,0,0)),{casts:1,ladders:0,copies:0});
    assert.deepEqual(libraryVisit(encode(1,1,1)),{casts:1,ladders:1,copies:1});
    for(const bad of [encode(0,0,0),encode(1,0,2),encode(1,0,0,[]),encode(-1,2,0),'bad'])
        assert.throws(()=>libraryVisit(bad));
});
test('a stale comparison identifies the first missing link',()=>{
    const good={receipt:true,sources:true,consumers:true};
    assert.match(useStatus(good),/Dated/);
    assert.match(useStatus({...good,receipt:false}),/missing/);
    assert.match(useStatus({...good,consumers:false}),/replay/);
    assert.match(useStatus({}),/readings/);
});
test('each dated comparison names two precise readings and a real route with a pinned game replay',()=>{
    const pins=JSON.parse(readFileSync('docs/representations/evidence/atlas-reading-uses-2026-12-13.json'));
    const routes=new Set(NATIVE_EVIDENCE_CARDS.map(e=>e.id));
    for(const pin of pins){
        assert.ok(routes.has(pin.life));
        assert.equal(new Set(pin.sources.map(s=>s.subject)).size,2);
        for(const s of pin.sources)assert.match(s.revision,/^[a-f0-9]{64}$/);
        const proof=readFileSync(pin.receipt),result=JSON.parse(proof);
        assert.equal(createHash('sha256').update(proof).digest('hex'),pin.sha);
        assert.equal(result.bundleSha256||result.servedBundleSha256,pin.build);
        assert.deepEqual(result.errors,[]);
        assert.ok(pin.consumers.length);
    }
});
