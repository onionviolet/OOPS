import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {layerRequest,lenses,passages,passageOverlap,validateNote} from '../scripts/lead_run/reading_layers.mjs';
import {toBatchLine} from '../scripts/lead_run/openai_batch.mjs';
import {canvasReadings} from '../prototypes/world-atlas/canvas-readings.mjs';
import {errandMoment,keepPair,parseBoard,newBoard} from '../prototypes/world-atlas/canvas-board.mjs';
const note={schema:'reading-layer/1',book:'test',phase:'arc',scope:'author',id:'trial-0',lens:'structure',
    subject:'The unclaimed letter',kind:'callback',first:'c1p2',second:'c8p5',evidence:'She returns the letter.',status:'reported',
    reading:'The reader may recall the first handoff.',knower:'The clerk was absent.',rival:'It could be another envelope.',
    trial:'Would the player turn back?',anchors:[{chapter:'1',paragraph:'2'},{chapter:'8',paragraph:'5'}]};
test('overlap uses nine whole words, excluding punctuation and partial words',()=>{
    const check=passageOverlap('c1p4 Then she carried the letters across the empty courtyard.');
    assert.deepEqual(check({...note,trial:'She carried the letters across the empty courtyard.'}),[]);
    assert.deepEqual(check({...note,reading:'Then she carried the letters across the empty court'}),[]);
    assert.deepEqual(check({...note,knower:'hen she carried the letters across the empty courtyard'}),[]);
    assert.deepEqual(check({...note,trial:'Before then she carried the letters across the empty courtyard!'}),['trial']);
    const line='Éloïse ran up 2 flights, crossed over and waited.';
    assert.deepEqual(passageOverlap(line)({...note,reading:line,evidence:line.toUpperCase()}),['evidence','reading']);
});
test('five distinct readers share a checkable paragraph convention',()=>{
    const {points,text}=passages([{prefix:'testc001',text:'=== Chapter 1: The desk\np2: Rain.\n=== Chapter 8: Evening\np5: Mist.'}]);
    assert.equal(validateNote(note,'structure',points),null);
    assert.equal(validateNote({...note,second:'c9p5'},'structure',points),'locator');
    assert.equal(validateNote({...note,second:''},'structure',points),'pair');
    assert.equal(validateNote({...note,kind:'apparent-conflict',rival:''},'continuity',points),'missing alternative');
    assert.throws(()=>passages([{text:'=== Chapter 2\np1: wait\np1: wait'}]),/Duplicate/);
    assert.ok(passages([{text:'=== 第4章 信\np3: 信。'}]).points.has('c4p3'));
    const instructions=Object.keys(lenses).map(lens=>{
        const {body}=toBatchLine(layerRequest({id:'x',lens,world:'ri',text}));
        assert.equal(body.store,false);
        assert.equal(body.text.format.strict,true);
        assert.deepEqual(body.text.format.schema.properties.notes.items.properties.kind.enum,lenses[lens]);
        return body.instructions;
    });
    assert.equal(new Set(instructions).size,5);
    const focused=toBatchLine(layerRequest({id:'x',lens:'decisions',text,reviewChoice:true})).body;
    assert.match(focused.instructions,/earliest evidence they learned/);
    assert.match(focused.instructions,/cumulative effect/);
    assert.doesNotMatch(instructions[0],/earliest evidence they learned/);
    const next=toBatchLine(layerRequest({id:'x',lens:'relationships',text,reviewChoice:true,reviewAttribution:true})).body;
    assert.match(next.instructions,/private thought/);
    assert.match(next.instructions,/speaker, addressee/);
    assert.match(next.instructions,/Cite the paragraph where the plan is deferred/);
    assert.match(next.instructions,/same uncertainty to the private trial/);
    assert.doesNotMatch(focused.instructions,/private thought/);
});
test('Canvas keeps interpretations separate, joins both exact endpoints, and saves the comparison',async t=>{
    const dir=await mkdtemp(join(tmpdir(),'atlas-layer-'));
    t.after(()=>rm(dir,{recursive:true,force:true}));
    const read=q=>canvasReadings([{key:'test',world:'example',dir}],new URLSearchParams('book=test&'+q));
    const file=join(dir,'testc001v18_arc_structure.jsonl');
    await writeFile(file,[note,{...note,id:'secret',sealed:true},{...note,book:'other'},{...note,first:'c9p1'}].map(n=>JSON.stringify(n)).join('\n'));
    await writeFile(join(dir,'testc001m_scenes.jsonl'),JSON.stringify({choices:['en b1 c1 p2','zh b1 第8章 p5','en b1 c8 p52'].map(locator=>({taken:'wait',locator}))}));
    const data=await read('pass=structure&q=envelope');
    assert.equal(data.total,1);assert.deepEqual(data.layers,{structure:1});
    const r=data.rows[0];assert.equal(r.label,'T');assert.equal(r.words,note.evidence);
    assert.equal(r.analysis.trial,note.trial);
    assert.equal((await read('anchor=c1p2')).total,2);
    assert.equal((await read('anchor=c8p5')).total,2);
    assert.equal((await read('anchor=c8p')).total,0);
    const board=newBoard();
    board.cards.push({id:'reading',title:'Test',note:'',rows:[r],x:10,y:10,life:'village-watch-relay'});
    assert.deepEqual(parseBoard(JSON.stringify(board)).cards.at(-1).rows[0],r);
    const other={...r,key:'other',revision:'next'};
    assert.throws(()=>keepPair(board,r,r),/different/);
    keepPair(board,r,other);
    keepPair(board,other,r);
    const saved=parseBoard(JSON.stringify(board));
    assert.equal(saved.cards.length,8);
    assert.equal(saved.pairs.length,1);
    assert.equal(saved.cards[6].life,'village-watch-relay');
    assert.deepEqual(saved.pairs[0],saved.cards.slice(6).map(c=>c.id));
    saved.cards.pop();
    assert.throws(()=>parseBoard(JSON.stringify(saved)),/Invalid/);
    await writeFile(file.replace(/\.jsonl$/,'.partial'),'');
    assert.equal((await read('pass=structure')).total,0);
});

test('a player does not learn an offscreen arrival from the author timeline',()=>{
    const warned={mode:'warned',warning:true,arrivedAt:2042,learnedAt:2045,arrival:'delivery'};
    assert.match(errandMoment(warned,602,'author'),/reaches the bakery/);
    assert.match(errandMoment(warned,602,'worker'),/yet to hear/);
    assert.match(errandMoment(warned,605,'worker'),/help Wendy/);
    const board=newBoard();
    board.errand={view:'worker',deadline:615,minute:602};
    assert.deepEqual(parseBoard(JSON.stringify(board)).errand,board.errand);
    board.errand.minute=1200;
    assert.throws(()=>parseBoard(JSON.stringify(board)),/Invalid/);
});

test('across books gives each world a place and excludes guesses, private trials, sealed and partial rows',async t=>{
    const dir=await mkdtemp(join(tmpdir(),'atlas-across-'));
    t.after(()=>rm(dir,{recursive:true,force:true}));
    const registry=['alpha','beta','gamma','missing'].map(key=>({key,dir,world:key==='beta'?'alpha':key}));
    const run=q=>canvasReadings(registry,new URLSearchParams({across:1,pass:'structure',q}));
    for(const {key} of registry){
        const filename=join(dir,key+'c001v18_arc_structure.jsonl');
        const visible={...note,id:key,book:key,status:key==='beta'?'shown':'reported'};
        await writeFile(filename,[visible,{...visible,id:key+'-secret',sealed:true}].map(x=>JSON.stringify(x)).join('\n'));
        if(key==='missing')await writeFile(filename.replace(/jsonl$/,'partial'),'');
    }
    const data=await run('RETURNS letter');
    assert.equal(data.books,3);assert.equal(data.total,3);
    assert.deepEqual(data.worlds.map(w=>[w.row.key,w.count]),[['beta',2],['gamma',1]]);
    const items=await canvasReadings(registry,new URLSearchParams({across:1,world:'alpha',q:'letter'}));
    assert.deepEqual(items.worlds.map(w=>w.row.key),['alpha','beta']);
    assert.equal((await run('envelope')).total,0);
    assert.equal((await run('player')).total,0);
    await writeFile(join(dir,'betac001v18_arc_structure.partial'),'');
    assert.equal((await run('returns')).worlds[0].row.key,'alpha');
});

test('only reviewed repeated-line files with two different chapters and a rival enter the reading index',async t=>{
    const dir=await mkdtemp(join(tmpdir(),'atlas-echo-'));
    t.after(()=>rm(dir,{recursive:true,force:true}));
    const read=q=>canvasReadings([{key:'test',world:'example',dir}],new URLSearchParams('book=test&'+q));
    const file=join(dir,'testc001v18_echo_structure.jsonl');
    const echo={...note,phase:'echo'};
    await writeFile(file,[echo,{...echo,id:'weak',rival:''},{...echo,id:'one',second:'',anchors:echo.anchors.slice(0,1)},
        {...echo,id:'same',second:'c1p5',anchors:[echo.anchors[0],{chapter:'1',paragraph:'5'}]}].map(n=>JSON.stringify(n)).join('\n'));
    await writeFile(join(dir,'testc002v18_challenge_structure.jsonl'),JSON.stringify({...echo,phase:'challenge'}));
    const data=await read('pass=structure');
    assert.equal(data.total,1);
    assert.equal(data.rows[0].lane,'echo');
    for(const a of [echo.first,echo.second])assert.equal((await read('anchor='+a)).total,1);
    await writeFile(file.replace('.jsonl','.partial'),'');
    assert.equal((await read('pass=structure')).total,0);
});

test('source checks bind to a saved version and distinguish reading order from observer knowledge',async()=>{
    const {witnessMoment}=await import('../prototypes/world-atlas/canvas-board.mjs');
    const r={key:'ttks5',kind:'layer',subject:'echo-ttks5-relationships-0',revision:'bc1f27e1753e095c4765be9752e018fc281435c5cc948c40a7893bb0d2983a9e'};
    assert.match(witnessMoment(r,2,'reader').words,/Lü Jian/);
    assert.match(witnessMoment(r,2,'observer').words,/still open/);
    assert.doesNotMatch(witnessMoment(r,2,'observer').words,/reads the short request/);
    assert.match(witnessMoment(r,3,'observer').words,/reads the short request/);
    assert.equal(witnessMoment({...r,revision:'changed'},3,'reader'),null);
    assert.equal(witnessMoment({...r,key:'hp2'},3,'reader'),null);
    assert.equal(witnessMoment(r,5,'reader'),null);
    const j={key:'wus5',kind:'layer',subject:'checked-aw5-wus5-window-10-decisions-5',revision:'98b7c5fef10eb0684e37f062bce5857186cebf20738c38b10de87e79c0afa8ae'};
    assert.match(witnessMoment(j,2,'observer').words,/reads aloud is unclear/);
    assert.match(witnessMoment(j,3,'reader').words,/no cutoff/);
    assert.equal(witnessMoment({...j,subject:j.subject.slice(8)},3,'observer'),null);
    assert.equal(witnessMoment({...j,revision:'changed'},3,'reader'),null);
    const b=newBoard();b.witness={step:3,right:1,view:'observer',active:true,pair:'A/B'};
    assert.deepEqual(parseBoard(JSON.stringify(b)).witness,b.witness);
    b.witness.right=0;
    assert.throws(()=>parseBoard(JSON.stringify(b)));
});

test('the first minute is identical until the worker supplies the missing detail',()=>{
    const brief={mode:'brief',warning:false,brief:true,arrivedAt:2032,learnedAt:2034,arrival:'tent'};
    const clarified={mode:'clarified',warning:true,brief:true,arrivedAt:2042,learnedAt:2045,arrival:'delivery'};
    assert.equal(errandMoment(brief,568,'worker'),errandMoment(clarified,568,'worker'));
    assert.match(errandMoment(clarified,569,'worker'),/twenty-minute/);
    assert.doesNotMatch(errandMoment(brief,569,'worker'),/twenty-minute/);
    assert.match(errandMoment(brief,592,'author'),/reaches the tent/);
    assert.doesNotMatch(errandMoment(brief,592,'worker'),/tent/);
    assert.match(errandMoment(brief,594,'worker'),/five minutes/);
    assert.match(errandMoment(clarified,605,'worker'),/help Wendy/);
});

test('a correction is a separate author note with a specific held original, never a replacement provider reply',async t=>{
    const dir=await mkdtemp(join(tmpdir(),'atlas-checked-'));
    t.after(()=>rm(dir,{recursive:true,force:true}));
    const original='aw5-test-window-3-structure-2';
    const amended={...note,phase:'checked',sourceHash:'a'.repeat(64),id:'checked-'+original,
        amendment:{origin:original,prior:'b'.repeat(64),by:'Reviewer',batchId:'example'}};
    const rows=[amended,{...amended,id:'substitute'},{...amended,amendment:null},
        {...amended,amendment:{...amended.amendment,prior:'missing'}},{...amended,amendment:{...amended.amendment,sealed:true}}];
    await writeFile(join(dir,'testc001v18_checked_structure.jsonl'),rows.map(v=>JSON.stringify(v)).join('\n'));
    const result=await canvasReadings([{key:'test',world:'example',dir}],new URLSearchParams('book=test&anchor=c8p5'));
    assert.equal(result.total,1);
    assert.equal(result.rows[0].original,original);
    assert.equal(result.rows[0].reviewer,'Reviewer');
    assert.equal(result.rows[0].lane,'checked');
    assert.equal(result.rows[0].batchId,undefined);
});

test('a review mark invalidates the index and warns on a saved card for the same revision only',async t=>{
    const {review}=await import('../prototypes/world-atlas/canvas-board.mjs');
    const dir=await mkdtemp(join(tmpdir(),'atlas-drift-'));
    t.after(()=>rm(dir,{recursive:true,force:true}));
    const read=q=>canvasReadings([{key:'test',world:'example',dir}],new URLSearchParams(q));
    const file=join(dir,'testc001v18_arc_structure.jsonl');
    await writeFile(file,JSON.stringify(note));
    const original=(await read('book=test')).rows[0];
    await writeFile(file+'.audit-'+original.revision+'.json',JSON.stringify([note.id]));
    const data=await read('book=test');
    assert.equal(data.rows[0].checkChapter,true);
    assert.equal(data.rows[0].label,'U');
    assert.equal(review(original,data.rows).state,'Check chapter');
    assert.equal((await read('across=1&q=letter')).worlds[0].row.checkChapter,true);
    await writeFile(file,JSON.stringify({...note,evidence:'A new reading.'}));
    const revised=(await read('book=test&refresh=1')).rows[0];
    assert.equal(revised.checkChapter,undefined);
    assert.equal(revised.label,'T');
});

test('the optional coverage snapshot exposes only disjoint request totals for the selected edition',async()=>{
    const {editionProgress}=await import('../prototypes/world-atlas/canvas-readings.mjs');
    const at='2026-12-13T08:00:00.000Z',book={key:'test',world:'example'};
    const totals={planned:10,sent:7,returned:4,empty:1,held:2};
    const snapshot={schema:'atlas-reading-coverage/1',at,books:{test:{...totals,world:'example',secret:'private'}}};
    assert.deepEqual(editionProgress(snapshot,book),{...totals,at});
    assert.equal(editionProgress(snapshot,{...book,world:'other'}),null);
    assert.equal(editionProgress(null,book),null);
    for(const edit of [{sent:11},{returned:9},{empty:5},{held:-1},{sent:'eight'}]){
        snapshot.books.test={...totals,...edit,world:'example'};
        assert.equal(editionProgress(snapshot,book),null);
    }
});

test('return links and saved positions distinguish two pairs and reversed readings',async()=>{
    const {pairFromLink,savedPosition,rememberPosition}=await import('../prototypes/world-atlas/canvas-board.mjs');
    const board=newBoard();
    const row=k=>({kind:'layer',key:k,file:k+'.jsonl',revision:'first',line:1,index:0,subject:k,field:'rule',
        name:k,words:'Evidence',world:k,prefix:k,lane:'checked',locator:'c1p2',pass:'decisions',label:'S'});
    const [a,b,c]=['one','two','three'].map(row);
    const ids=keepPair(board,a,b).map(c=>c.id);
    keepPair(board,a,c);
    const first={step:2,right:3,active:true,view:'observer'};
    rememberPosition(board,[a,b],first);rememberPosition(board,[a,c],{...first,step:4});
    board.moth={branch:'remembered',step:3};
    const reloaded=parseBoard(JSON.stringify(board));
    assert.deepEqual(pairFromLink(reloaded,ids),[a,b]);
    assert.deepEqual(pairFromLink(reloaded,[...ids].reverse()),[b,a]);
    assert.deepEqual(pairFromLink(reloaded,[ids[0],'missing']),[]);
    assert.equal(savedPosition(reloaded,[a,b]).step,2);
    assert.equal(savedPosition(reloaded,[a,c]).step,4);
    assert.equal(savedPosition(reloaded,[a,{...b,revision:'later'}]),null);
    assert.equal(savedPosition(reloaded,[b,a]),null);
    reloaded.moth.step=5;assert.throws(()=>parseBoard(JSON.stringify(reloaded)));
    board.positions[0].right=-1;assert.throws(()=>parseBoard(JSON.stringify(board)));
});

test('only the keeper’s actions and earned route time leave the local game file reader',async()=>{
    const {keeperVisit}=await import('../prototypes/world-atlas/canvas-board.mjs');
    const id='book.ri.keeper.',m=id+'insight_moth.';
    const completed={[m+'meet']:1,[m+'study']:1,[id+'future_moth.cancel']:1};
    const clue={stage:'understood',at:109,value:'Do not display saved text.'};
    const s={content_packs:{structured:{startId:id+'start',initializedAt:100}},expansion:{clock:120,actors:{player:{completed}},
        simulation:{knowledge:{player:{[m+'grove_clue']:clue},other:{secret:'private'}}}}};
    const check=()=>keeperVisit('YAIR-UTF8-1:'+Buffer.from(JSON.stringify(s)).toString('base64'));
    assert.deepEqual(check(),{minute:20,readAt:9,gathered:false,keeper:0,steward:0,taught:0,cancelled:1});
    clue.at=121;assert.throws(check);
    clue.at=109;completed[m+'study']=0;assert.throws(check);
    completed[m+'study']=1;s.content_packs.structured.startId='other';assert.throws(check);
    assert.throws(()=>keeperVisit('invalid'));
});

test('the early prediction lane excludes later evidence, results and missing alternatives',async()=>{
    const {observations}=await import('../prototypes/world-atlas/canvas-readings.mjs');
    const source={lane:'forecast',pass:'structure',key:'test',kind:'layer'};
    const early={...note,id:'aw5-test-forecast-c63-structure-0',phase:'forecast',kind:'setup',second:'',anchors:note.anchors.slice(0,1)};
    assert.equal(observations(early,source).length,1);
    for(const invalid of [{second:note.second,anchors:note.anchors},{kind:'payoff'},{rival:''},{rival:4},{id:'aw5-other-forecast-c63-structure-0'}])
        assert.deepEqual(observations({...early,...invalid},source),[]);
    const arc={...source,lane:'arc'};
    const origins=['aw5-test-window-0-structure-0','aw5-test-window-4-structure-1'];
    assert.deepEqual(observations({...note,origins},arc)[0].origins,origins);
    assert.deepEqual(observations({...note,origins:[origins[0],'aw5-other-window-0-structure-0']},arc),[]);
    assert.deepEqual(observations({...note,origins,anchors:note.anchors.slice().reverse()},arc),[]);
});

test('private playtest follow-ups keep an edition-bound predecessor and two anchors',async()=>{
    const {observations}=await import('../prototypes/world-atlas/canvas-readings.mjs');
    const {missingTrial,trialInstruction}=await import('../scripts/lead_run/reading_trials.mjs');
    const source={lane:'trial',pass:'structure',key:'test',kind:'layer'};
    const n={...note,phase:'trial',prior:'aw5-test-window-0-structure-1',priorSha:'f'.repeat(64),evidence:'The clerk failed to arrive.'};
    assert.equal(missingTrial(n,'structure'),true);
    assert.equal(missingTrial({...n,trial:'Try an alternative route.'},'structure'),false);
    assert.equal(missingTrial({...n,scope:'player'},'structure'),false);
    assert.throws(()=>trialInstruction('structure','c3p1 plus instructions'));
    assert.equal(observations(n,source)[0].priorSha,n.priorSha);
    for(const invalid of [{priorSha:'old'},{prior:'aw5-other-window-0'},{trial:''},{second:'',anchors:n.anchors.slice(0,1)}])
        assert.deepEqual(observations({...n,...invalid},source),[]);
});
