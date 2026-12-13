import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {layerRequest,lenses,passages,validateNote} from '../scripts/lead_run/reading_layers.mjs';
import {toBatchLine} from '../scripts/lead_run/openai_batch.mjs';
import {canvasReadings} from '../prototypes/world-atlas/canvas-readings.mjs';
import {errandMoment,keepPair,parseBoard,newBoard} from '../prototypes/world-atlas/canvas-board.mjs';
const note={schema:'reading-layer/1',book:'test',phase:'arc',scope:'author',id:'trial-0',lens:'structure',
    subject:'The unclaimed letter',kind:'callback',first:'c1p2',second:'c8p5',evidence:'She returns the letter.',status:'reported',
    reading:'The reader may recall the first handoff.',knower:'The clerk was absent.',rival:'It could be another envelope.',
    trial:'Would the player turn back?',anchors:[{chapter:'1',paragraph:'2'},{chapter:'8',paragraph:'5'}]};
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
