import assert from 'node:assert/strict';
import test from 'node:test';
import {housingBalance, housingSource, studySource, assumptions} from '../prototypes/world-atlas/scene-collection.mjs';
import {studyReplay} from '../prototypes/world-atlas/hp-study-replay.mjs';
import {LOTM_MOVED_FACT, LOTM_RENT, lotmRentDefs} from '../src/book_world_lotm_duties.js';
import {LOTM_PENCE} from '../src/book_world_lotm_ids.js';

const option = (text, taken, locator) => ({text, taken, locator, label:'S', needs:[]});
const p29 = 'zh 第30章 p29', p38 = 'zh 第30章 p38';
const home = {world:'lotm', id:'lr.lotm.main.1106', shards:['w1s11'],
    options:[option('rent weekly and haggle down',true,p38),option('buy outright',false,p29)],
    amounts:[['full purchase price','850 pound',p29], ['deposit','2 pound',p38],
        ['weekly rent agreed','12 soli',p38],['furniture fee agreed','3 penny',p38]]
        .map(([fact,text,locator])=>({fact,text,locator,scope:'household'}))};
const school = {world:'hp', id:'lr.hp.main.501404', shards:['hp5c014'],
    options:[option('do homework before practice',false,'en b5 c14 p94'),option('practise Quidditch with Ron',true,'en b5 c14 p95')],
    amounts:[{fact:'practice before lunch',text:'about 2 hour',locator:'en b5 c14 p98',scope:'lead'}]};

test('a different reading cannot borrow the private replay on a shared scene id',()=>{
    for (const [source,match] of [[home,housingSource],[school,studySource]]) {
        assert.equal(assumptions(source)[match(source).basis].text,source.options.find(o=>!o.taken).text);
        for (const change of [s=>s.shards=[],s=>s.world='other',s=>s.options.find(o=>!o.taken).label='I',
            s=>s.options.find(o=>o.taken).taken=false,s=>s.amounts[0].text='unknown',s=>s.amounts[0].locator=null]) {
            const copy=structuredClone(source);
            change(copy);
            assert.equal(match(copy),null);
        }
    }
});

test('private purchase threshold and rent use the moved household duty without charging a character',()=>{
    const [rent]=lotmRentDefs(LOTM_RENT,{actors:{player:{facts:{[LOTM_MOVED_FACT]:true}}}});
    const rules={...LOTM_PENCE,weekly:rent.dues.amount}, source=housingSource(home);
    assert.deepEqual(housingBalance(source,850,rules),{purchase:0,rental:850*240-480-147});
    assert.equal(housingBalance(source,849,rules).purchase,-240);
    assert.equal(housingBalance(source,2,rules).rental,-147);
    assert.throws(()=>housingBalance(source,-1,rules));
    assert.throws(()=>housingBalance(source,850,{...rules,weekly:66}));
});

test('only the prepared run fits practice before the invented deadline, each assignment settles once',()=>{
    const {practiceMinutes}=studySource(school);
    const ordinary=studyReplay(false), prepared=studyReplay(true);
    assert.equal(ordinary.minutes+practiceMinutes-150,30);
    assert.equal(prepared.minutes+practiceMinutes-150,0);
    assert.equal(ordinary.marked,1);
    assert.equal(prepared.marked,1);
    assert.deepEqual(studyReplay(false),ordinary);
});
