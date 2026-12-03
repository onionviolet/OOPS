import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {NATIVE_WORLD_ENTRIES,withNativeWorldEntries,worldEntryRole,worldEntryAvailability,worldEntryStatus,
    worldRoster,overviewSummary,overviewRows,worldNodeLabel} from '../prototypes/world-atlas/world-entry-inventory.mjs';
import {loadNativePlayEvidence} from '../prototypes/world-atlas/atlas-native-evidence.mjs';
import {registerBookBeginnings} from '../src/book_world_beginning_registration.js';
import {CAPABILITY_RUNS} from '../src/capability_runs/index.js';
import {runShows} from '../src/capability_runs_domain.js';

const source=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
const byId=id=>NATIVE_WORLD_ENTRIES.find(entry=>entry.id===id);

test('every typed entry matches the actual registration and has a physical spawn',async t=>{
    const initialFetch=globalThis.fetch;
    t.after(()=>{globalThis.fetch=initialFetch;});
    globalThis.fetch=async()=>new Response(null,{status:404});
    const owners=new Map(),choices=new Map();
    await registerBookBeginnings(async raw=>{owners.set(raw.id,raw);return raw;},{register:row=>choices.set(row.packId,row)});
    for(const entry of NATIVE_WORLD_ENTRIES.filter(row=>row.kind==='typed-beginning')){
        assert.equal(choices.get(entry.packId)?.label,entry.choice,entry.id);
        const owner=owners.get(entry.packId);
        assert.ok(owner?.starts.some(start=>owner.locations.some(place=>place.id===start.locationId)),entry.id);
    }
    assert.match(await source('src/main.js'),/await registerBookBeginnings\(registerStructuredNative,beginningChoices/);
    assert.match(await source('src/structured_beginning_choice.js'),/context.worldId !== 'base.frontier'.*context.facts\?\.location !== 'Village'.*context.busy/);
});

test('independent runs match their source labels and appear to a fresh Village life',()=>{
    for(const entry of NATIVE_WORLD_ENTRIES.filter(row=>row.kind==='capability-run')){
        assert.equal(CAPABILITY_RUNS.find(run=>run.id===entry.runId)?.run.title,entry.choice);
        assert.equal(runShows(entry.runId,'base.frontier'),true,entry.id);
        assert.match(entry.route,/Capability runs.*Begin this run/);
    }
    assert.equal(runShows(byId('pr').runId,'book.sup.lead.world'),false);
});

test('title-screen and Notebook routes use the actual public hosts and disclose private alternatives',async()=>{
    const [mol,start,tinge]=await Promise.all([source('src/book_world_mol_host.js'),source('src/main.js'),source('src/book_world_lotm_cast_days.js')]);
    assert.ok(mol.includes(byId('mol').choice));
    assert.match(byId('mol').route,/meet the elder.*Notebook.*read the Cyoria chart/);
    assert.match(byId('mol').scope,/source cast archive uses local private assets/);
    assert.match(byId('lotm').route,/Choose a different life.*clerk.*PLAY/);
    assert.match(start,/register.*lotm|lotm.*register/i);
    assert.match(tinge,/private_packs\/manifest.json/);
    assert.match(byId('lotm').scope,/developer campaign.*require local private assets/);
    assert.match(byId('hp').scope,/summer bridge.*private cast supplement/);
    for(const entry of NATIVE_WORLD_ENTRIES)assert.equal(worldEntryAvailability(entry),'Distributable game entry',entry.id);
});

test('reader shelves share native world IDs, without turning reader records or source maps into entries',()=>{
    const base=[{id:'village',views:['places']},{id:'twi',readOnly:true,views:['things','reading']},
        {id:'reader-only',readOnly:true,views:['things']},{id:'yair',source:'yair',views:['source']},
        {id:'frontier',registeredOnly:true,views:['locations']}];
    const rows=withNativeWorldEntries(base);
    assert.equal(base[1].readOnly,true);
    assert.deepEqual(rows.filter(x=>x.id==='twi').map(x=>x.views),[['things','reading','entry']]);
    assert.equal(rows.find(x=>x.id==='twi').readOnly,false);
    assert.equal(rows.find(x=>x.id==='reader-only').readOnly,true);
    assert.equal(overviewSummary(rows,[{}]),NATIVE_WORLD_ENTRIES.length+' worlds with native routes listed in this Atlas · 1 source-game reference · 1 reading world without a listed native entry');
    assert.equal(overviewSummary([{id:'village'}],[]),'0 worlds with native routes listed in this Atlas · 0 source-game references · 0 reading worlds without a listed native entry');
    assert.equal(worldEntryRole(rows.find(x=>x.id==='worm')),'Native Beginning · bounded opening');
    assert.equal(worldEntryRole(rows.find(x=>x.id==='pr')),'Independent capability run');
    assert.equal(worldEntryRole(base[3]),'Source game · reference');
    assert.equal(worldEntryRole(base[4]),'Registered content · entry not listed');
    assert.equal(worldEntryRole(base[2]),'Reader findings · no native entry listed');
});

test('world map and direct entry use the same directions and scoped receipt',async()=>{
    const [index,serve]=await Promise.all([source('prototypes/world-atlas/index.html'),source('prototypes/world-atlas/serve.mjs')]);
    const ids=overviewRows.flat();
    const roster=worldRoster({});
    const report=await loadNativePlayEvidence(fileURLToPath(new URL('..',import.meta.url)));
    for(const entry of NATIVE_WORLD_ENTRIES){
        const world=roster.find(row=>row.id===entry.id);
        assert.equal(ids.filter(id=>id===entry.id).length,1);
        assert.ok(world.views.includes('entry'),entry.id);
        assert.equal(worldEntryStatus(world,{}).playStatus,'Partial',entry.id);
        const status=worldEntryStatus(world,report);
        assert.equal(status.playStatus,'Playable',entry.id);
        if(status.playStatus==='Playable')assert.match(status.playReceipt.build,/^[a-f0-9]{64}$/);
        assert.ok(report.entries.some(row=>entry.evidenceHref.endsWith('/'+row.id)),entry.id);
        assert.equal(worldNodeLabel(world,2),entry.label+' · 2');
    }
    assert.equal(worldNodeLabel({label:'Registered reference'},0),'Registered reference · 0');
    assert.match(index,/WORLDS=worldRoster\(loaded,worldTitle\)/);
    assert.match(index,/appendWorldEntry\(side,w\)/);
    assert.match(index,/appendWorldEntry\(entry,w\)/);
    assert.doesNotMatch(index,/read but not used by the game yet|reading worlds have no game consumer yet/);
    assert.match(serve,/'\/world-entry-inventory.mjs':\['.\/world-entry-inventory.mjs'/);
    for(const id of ['proto23','testpacks','frontier'])assert.equal(roster.find(w=>w.id===id).registeredOnly,true);
});
