import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {canvasReadings,observations,localBatchStages} from '../prototypes/world-atlas/canvas-readings.mjs';
import {connect,loan,newBoard,parseBoard,review,saveBoard} from '../prototypes/world-atlas/canvas-board.mjs';
import {sourcesMatch,playState,matchRecord} from '../prototypes/world-atlas/canvas-play.mjs';
import {sceneChoices,recordedOptions} from '../prototypes/world-atlas/scene-choices.mjs';
import {pinScene} from '../prototypes/world-atlas/scene-collection.mjs';

test('choices survive missing options in both search and pins, without inventing a refusal',()=>{
    const detail={choices:[{text:'hold payment',label:'S',locator:'p74',alternatives:['pay','hold payment']}]};
    const scene={detail};
    assert.equal(sceneChoices([scene],{query:'payment'}).length,1);
    assert.equal(sceneChoices([scene],{untaken:true}).length,0);
    assert.deepEqual(pinScene({scene}).options.map(o=>o.taken),[true,null]);
    assert.equal(recordedOptions({...detail,options:[{text:'pay',taken:false,locator:'p74'}]}).length,2);
});
test('separate passes and A/B sources survive search, refresh and changed source review',async t=>{
    const dir=await mkdtemp(join(tmpdir(),'atlas-evidence-'));
    t.after(()=>rm(dir,{recursive:true,force:true}));
    const books=[{key:'test',world:'example',dir}],read=q=>canvasReadings(books,new URLSearchParams('book=test&'+q));
    const file='testc001_people.jsonl';
    const make=response=>JSON.stringify({id:'person.one',reacts:[{to:'loan',response,label:'S',locator:'p64'},
        {response:'withheld',private:true}]});
    await writeFile(join(dir,file),make('declines'));
    await writeFile(join(dir,'testc001_texture_other.jsonl'),JSON.stringify({about:['person.one'],what:'declines loan',locator:'p64'}));
    for(const lane of ['v17abl','v17abt','']) await writeFile(join(dir,'testc001'+lane+'_rules.jsonl'),
        JSON.stringify({id:'rule.one',results:[{what:'loan changes',label:'U'}]}));
    await writeFile(join(dir,'testc001v17abt_rules.partial'),'');
    await writeFile(join(dir,'testc002_people.jsonl'),JSON.stringify({sealed:true,id:'secret',reacts:[{response:'hidden'}]}));
    const {rows}=await read('q=loan');
    assert.equal(rows.length,4);
    assert.equal((await read('locator=p64')).total,2);
    assert.equal((await read('subject=rule.one')).total,2);
    assert.equal((await read('locator=p6')).total,0);
    assert.equal((await read('q=hidden')).total,0);
    assert.equal((await read('q=withheld')).total,0);
    assert.equal((await read('pass=rules')).total,2);
    const before=rows.find(r=>r.pass==='people');
    await writeFile(join(dir,file),make('accepts'));
    const current=(await read('refresh=1')).rows;
    assert.equal(review(before,current).state,'Possible revision');
    assert.equal(review(before,[]).state,'Source unavailable');
    assert.match(before.words,/declines/);
    assert.equal(await canvasReadings(books,new URLSearchParams('book=other')),null);
});
test('a repeated Canvas search picks up a new story pass and respects partial markers',async t=>{
    const dir=await mkdtemp(join(tmpdir(),'atlas-arrival-'));
    t.after(()=>rm(dir,{recursive:true,force:true}));
    const search=()=>canvasReadings([{key:'test',world:'example',dir}],new URLSearchParams('book=test&q=recipe'));
    await writeFile(join(dir,'testc001m_scenes.jsonl'),JSON.stringify({choices:[{taken:'request recipe'}]}));
    assert.equal((await search()).total,1);
    await writeFile(join(dir,'testc001v17_fights.jsonl'),JSON.stringify({exchanges:[{move:'challenge recipe'}]}));
    assert.deepEqual((await search()).rows.map(r=>r.field),['Choice','Exchange']);
    await writeFile(join(dir,'testc001v17_story.partial'),'');
    assert.equal((await search()).total,1);
});
test('one scene can contain a decision, a choice of unknown status and a separate outcome',()=>{
    const r=observations({beat:'test',choices:[{taken:'wait',options:['ask','wait'],label:'S'}],
        outcomes:[{fact:'letter',value:'returned'}]}, {kind:'scenes'});
    assert.deepEqual(r.map(x=>[x.field,x.label]),[['Choice','S'],['Alternative','U'],['Outcome','U']]);
});
test('the actor can act on advance notice without claiming the reported effect happened',()=>{
    const t=newBoard().trial;
    assert.match(loan(t).next,/two accounts/);
    assert.match(loan({...t,early:false}).next,/examination/);
    assert.match(loan({...t,available:false,observer:'Witness'}).result,/No invitation/);
    assert.match(loan({...t,early:false,observer:'Borrower'},1).reason,/No warning/);
});
test('links, note and viewpoint survive serialization and stale tabs do not overwrite',()=>{
    const board=newBoard();
    connect(board,'refusal','break');
    board.cards[1].note='Voluntary';board.trial.observer='Witness';
    let raw=null;
    const storage={getItem:()=>raw,setItem:(k,v)=>{raw=v;}};
    const saved=saveBoard(storage,board,null);
    assert.deepEqual(parseBoard(saved),board);
    connect(board,'break','refusal');
    assert.deepEqual(board.links,[]);
    assert.throws(()=>saveBoard(storage,board,null),/another tab/);
    assert.throws(()=>parseBoard('{"version":7}'));
});
test('play evidence is matched to a file revision and its exact line, independent of page',async()=>{
    const row={key:'b',prefix:'bc001',pass:'rules',kind:'rules',line:17,revision:'abc'};
    const source={book:'b',prefix:'bc001',pass:'rules',kind:'rules',fileLines:[[17,18]],contentHash:'sha256:abc'};
    assert.ok(sourcesMatch(row,source));
    assert.ok(!sourcesMatch({...row,line:15},source));
    assert.ok(!sourcesMatch({...row,revision:'def'},source));
    const page=await matchRecord(row,async(path,offset)=>({inspected:true,contentHash:source.contentHash,offset,size:1,total:2,
        records:offset?[{fileLines:[[17,18]]}]:[{fileLines:[[4,4]]}]}));
    assert.equal(page.offset,1);
    assert.equal(await matchRecord({...row,revision:'old'},async()=>page),null);
    const report={files:{consumer:{status:'unchanged'},receipt:{status:'unchanged'}},playtests:[{}]};
    const entry={implementationReports:[report]};
    assert.match(playState({},{}),/Proposal/);
    assert.match(playState(entry,{other:1}),/another build/);
    assert.match(playState(entry,{exact:1}),/matches/);
    report.playtests[0].files={proof:{status:'changed'}};
    assert.match(playState(entry,{exact:1}),/changed/);
    report.files.consumer.status='changed';
    assert.match(playState(entry,{exact:1}),/changed/);
});

test('receipt-only, summary and locally unconfirmed plans stay separate from searchable evidence',()=>{
    assert.deepEqual(localBatchStages({plans:9,submitted:5,collected:3}),{planned:4,receipt:2,summary:3});
    assert.deepEqual(localBatchStages({plans:2,submitted:0,collected:0}),{planned:2,receipt:0,summary:0});
});

test('an exported play question recovers a second pass, preserves scope and flags changed evidence',async t=>{
    const {reviewQuestion}=await import('../scripts/atlas/review_canvas_feedback.mjs');
    const dir=await mkdtemp(join(tmpdir(),'atlas-questions-'));
    t.after(()=>rm(dir,{recursive:true,force:true}));
    const books=[{key:'novel',world:'example',dir}];
    const file='novelc011_people.jsonl', make=response=>JSON.stringify({id:'person',reacts:[{response,locator:'p21'}]});
    await writeFile(join(dir,file),make('wait'));
    await writeFile(join(dir,'novelc011_texture_other.jsonl'),JSON.stringify({what:'waiting',locator:'p21'}));
    const {rows:[r]}=await canvasReadings(books,new URLSearchParams('book=novel&pass=people'));
    const packet={schema:'atlas-canvas-question/1',key:r.key,pass:r.pass,prefix:r.prefix,locator:r.locator,
        body:'What changes if the messenger leaves?',context:{life:'messenger',evidence:r}};
    const check=()=>reviewQuestion(packet,books,async()=>({entries:[{id:'messenger',playStatus:'Partial'}]}));
    const answer=await check();
    assert.equal(answer.status,'matched');
    assert.equal(answer.comparison.playStatus,'Partial');
    assert.deepEqual(answer.related.map(x=>x.pass),['texture']);
    await writeFile(join(dir,file),make('depart'));
    const revised=await check();
    assert.equal(revised.status,'review revision');
    assert.equal(revised.observation,null);
    packet.context={search:'wait',filter:{locator:'p21'}};
    assert.equal((await check()).total,0);
    packet.pass=null;
    assert.equal((await check()).total,1);
    packet.key='other';
    await assert.rejects(check(),/registered/);
});

test('a negotiation keeps the original deciding observation and exposes its moves and outcome separately',()=>{
    const source={kind:'fights'};
    const rows=observations({id:'test',decider:'prior knowledge',locator:'p12',label:'I',
        exchanges:[{by:'world.person.merchant',move:'objects to price',answer:'waits',label:'S',locator:'p10'},
            {move:'private move',sealed:['secret']}],outcome:'offer revised'},source);
    assert.deepEqual(rows.map(r=>[r.index,r.field,r.words,r.locator,r.label]),[
        [0,'fights','prior knowledge','p12','I'],[1,'Exchange','merchant · objects to price → waits','p10','S'],
        [2,'Outcome','offer revised','p12','I']]);
    const actions=observations({beat:'one',steps:[{actor:'book.person.maker',verb:'checks the offer',locator:'p7',label:'S'}],
        anchors:[{fact:'paid',value:0,unit:'soli',locator:'p8'}],motives:[{tag:'curiosity',locator:'p6'}]}, {kind:'scenes'});
    assert.deepEqual(actions.map(r=>[r.field,r.words,r.label]),[
        ['Action','maker · checks the offer','S'],['Amount','paid 0 soli','U'],['Motive','curiosity','U']]);
});
