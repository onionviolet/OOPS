import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createContentRegistry,createExpansionState,loadExpansionState} from '../src/expansion_engine.js';
import {createStructuredNativeRegistration,structuredContentHash} from '../src/structured_native_registration.js';
import {adoptStructuredExtension,beginStructuredCampaign,planStructuredSelection,structuredCampaignView} from '../src/structured_pack_runtime.js';
import {prepareStructuredContent,requireStructuredContent,validateStructuredEnvelope} from '../src/structured_pack_state.js';
import {registerHpBeginnings} from '../src/book_world_hp_content.js';
import {packNative} from '../src/world_pack_registry.js';
import {advanceSimulationBoundary,commitSimulationCommand,previewSimulationCommand} from '../src/simulation.js';
import {hpLeadDayExtension} from '../src/world_packs/book_hp_lead_day.js';
import {towerExtension,TOWER} from '../src/hp_tower.js';
import {hpLeadLibraryExtension,HP_LIBRARY_ACTIONS} from '../src/hp_library_work.js';
import {xorshift32} from '../src/hash_rng.js';
import {domainRegistry} from '../src/domain_registry.js';
import {createDom} from '../scripts/headless/dom.mjs';
import {createSpellbookPanel} from '../src/spellbook_ui.js';
import {unregisterWorkspaceModule} from '../src/workspace_layout.js';
import {nativeSpellbook} from '../src/spellbook_host.js';
import {attempt,key,release,snapshot} from '../src/spell_bench_rules.js';
import {optionsFor,ordinary,registerSpellBench} from '../src/spell_bench.js';
import {configureInquiry} from '../src/inquiry.js';
import {hpStudyRows,hpStudyStart} from '../src/book_world_hp_inquiry.js';
import {HP_LEAD_IDENTITY_ALIASES} from '../src/book_world_hp_lead_pack.js';
import {hpLeadPracticeExtension,HP_SPELL_PRACTICE as P,HP_LIFT_BOARD_COMMAND,HP_EXPERIMENT,hpExperimentExtension,hpExperimentPrevious,
    benchSources,benchThing,weightPathOpen,personCharmMinutes,HP_FEATHER_CAST,castWorked,joinedPractice,joinedResult,joinedCommand} from '../src/hp_lead_spells.js';

const registry=createContentRegistry({worlds:[{id:'base.frontier',label:'Frontier'}]});
const definitions=new Map();
const register=createStructuredNativeRegistration({registry,definitions,locations:{},items:{},inventories:{},
    availabilities:{},makeLocation:x=>x,makeItem:x=>x,makeInventory:x=>x});
const base=await register(packNative('book.hp.lead'));
const practice=await register.bundledInstantExtension(hpLeadPracticeExtension(base),base);
const timetable=await register.bundledInstantExtension(hpLeadDayExtension(base),base);
const library=await register.bundledInstantExtension(hpLeadLibraryExtension(base),base);
const tower=await register.bundledInstantExtension(towerExtension(base),base);
await registerSpellBench(register,base,domainRegistry);
const experiments=base.extensions.find(e=>e.id===HP_EXPERIMENT);
const context={registry,actorId:'player',worldId:'base.frontier',external:{money:0},
    gameplay:{player:{inventory:{},skills:{},reputation:{}}},vitals:{player:{health:100,stamina:100,max_health:100,max_stamina:100}},
    nativeAlive:true,nativeReady:true,nativeBody:{form:'human',ownerId:'player',controllerId:'player',lifeStage:'adult',hands:2,mobile:true}};
const selection=planStructuredSelection(createExpansionState(123),base,context);
const start=beginStructuredCampaign(selection.plan.state,base,context,null,selection.selection);
const at=f=>({...context,worldId:base.world.id,structuredNative:{...f.record,bound:true},
    gameplay:f.plan.gameplay,external:f.plan.external,vitals:f.plan.vitals,facts:{location:f.plan.state.simulation.people.player.location}});
const preview=(f,id)=>previewSimulationCommand(f.plan.state,registry,id,at(f));
function run(f,id) {
    f.plan=commitSimulationCommand(f.plan.state,registry,{id},at(f));
    const [job]=f.plan.state.simulation.jobs;
    if(job){
        f.plan.state.clock=job.due;
        advanceSimulationBoundary(f.plan,registry,{player:at(f)});
    }
}
const adopt=(f,extension)=>Object.assign(f,adoptStructuredExtension(f.plan.state,base,f.record,extension,at(f)));
const host=f=>nativeSpellbook({read:()=>({state:f.plan.state,record:f.record,place:at(f).facts.location,canWrite:true}),
    structuredContext:()=>at(f),assertWriter:()=>{},lifeEnded:()=>false,registry,structuredPacks:definitions,persist:plan=>{f.plan=plan;}});
const act=(f,action,fields)=>host(f).command({world:'hogwarts',action,...fields});
const view=(f,choice)=>host(f).read(true,choice).bench;
const cast=(f,source,target,index)=>act(f,'try-charm',{source,target,index});
const end=(f,target)=>act(f,'end-charm',{target});
const thing=(f,id)=>benchThing(f.plan.state,id);
const stamina=f=>f.plan.vitals.player.stamina;
const accio=f=>run(f,P+'.accio.summon_weight');
const inventoryKey=JSON.stringify({id:P+'.brass_weight'});

// Same earned start for every comparison. Skip the clock to the next class.
const opening=start.plan.state.clock;
start.plan.state.clock=opening+32*1440-480+10;
run(start,'book.hp.lead.arrive_school');
run(start,'book.hp.lead.sorting');
for(let day=33;day<41;day++){
    start.plan.state.clock=opening+day*1440+60;
    if(preview(start,'book.hp.lead.lesson_charms').eligible) break;
}
run(start,'book.hp.lead.lesson_charms');
adopt(start,practice);
run(start,P+'.take_class_wand');
const old=structuredClone(start);
adopt(start,experiments);
const first=structuredClone(start);
run(start,P+'.accio.study');
run(start,'book.hp.lead.jinx.body_bind.read');
run(start,P+'.accio.step_back');
start.plan.state.simulation.seed=141; // five low draws for the success and changed-order comparisons
const fresh=()=>structuredClone(start);

test('an issued bench keeps its pin and adopts experiments separately, without exposing an unpaid cast',async()=>{
    const hash=await structuredContentHash(hpLeadPracticeExtension({...base,contentHash:'sha256:'+'1'.repeat(64)}));
    assert.equal(hash,'sha256:41d663f954dd667c8bb19b5064bed8251a87b26bfab1902ed8e239e0aab40121');
    const f=structuredClone(old);
    f.plan.state=loadExpansionState(JSON.parse(JSON.stringify(f.plan.state)),registry);
    requireStructuredContent(f.record,definitions,f.plan.state);
    assert.throws(()=>cast(f,'levitation','board'),/experiments/);
    assert.ok(structuredCampaignView(f.plan.state,base,f.record,at(f)).extensions.find(e=>e.id===HP_EXPERIMENT).eligible);
    adopt(f,experiments);
    assert.deepEqual(view(f).sources.map(s=>s.id),['levitation']);
    assert.throws(()=>cast(f,'summoning','board'),/Study/);
    assert.throws(()=>cast(f,'body-bind','board'),/Study/);
    assert.ok(experiments.commands.every(c=>!preview(f,c.id).visible));
    assert.deepEqual(view(start).sources.map(s=>s.id),['levitation','summoning','body-bind']);
});

test('summon the board and ordinary Accio takes exactly one weight from the rail',()=>{
    const f=fresh();
    assert.equal(view(f,{source:'summoning',target:'board'}).spell.match,'');
    cast(f,'summoning','board');
    assert.equal(thing(f,'board').place,'hand');
    assert.ok(weightPathOpen(f.plan.state));
    accio(f);
    assert.equal(f.plan.gameplay.player.inventory[inventoryKey],1);
    assert.throws(()=>cast(f,'summoning','weight'),/You have the brass weight/);
    assert.throws(()=>accio(f));
});

test('a hold leaves the path shut and refuses both kinds of lift until released',()=>{
    const f=fresh();
    cast(f,'body-bind','board');
    assert.ok(thing(f,'board').held);
    assert.equal(weightPathOpen(f.plan.state),false);
    accio(f);
    assert.ok(f.plan.state.simulation.knowledge.player[P+'.trial.accio.weight.failed']);
    const before=stamina(f);
    cast(f,'levitation','board');
    assert.match(view(f).message,/End hold/);
    assert.equal(thing(f,'board').place,'desk');
    assert.throws(()=>run(f,HP_LIFT_BOARD_COMMAND),/hold/);
    run(f,P+'.start_draft');
    assert.throws(()=>run(f,P+'.try.spoken.standard.raise'),/hold/);
    assert.equal(stamina(f),before-1);
    end(f,'board');
    assert.ok(preview(f,HP_LIFT_BOARD_COMMAND).eligible);
    cast(f,'levitation','board');
    assert.equal(thing(f,'board').place,'air');
    run(f,P+'.release_board');
    assert.equal(thing(f,'board').place,'desk');
});

test('the covered weight cannot rise or reach the hand, even on a direct cast',()=>{
    const f=fresh();
    for(const source of ['levitation','summoning']){
        const before=stamina(f);
        cast(f,source,'weight');
        assert.match(view(f).message,/board covers/);
        assert.equal(stamina(f),before-1);
    }
    assert.equal(thing(f,'weight').place,'under');
    accio(f);
    assert.equal(f.plan.gameplay.player.inventory[inventoryKey],undefined);
    cast(f,'levitation','board');
    cast(f,'summoning','weight');
    assert.equal(f.plan.gameplay.player.inventory[inventoryKey],1);
    assert.equal(preview(f,P+'.accio.summon_weight').eligible,false);
});

test('Ron comes down, the path stays shut, and recall uses the paid sentence by value',()=>{
    const f=fresh(),source='levitation',target='ron',choice={source,target};
    const before=stamina(f),quote=view(f,choice).spell;
    assert.equal(quote.match,'');
    cast(f,source,target);
    assert.equal(stamina(f),before-quote.cost);
    assert.equal(thing(f,target).place,'air');
    accio(f);
    assert.equal(thing(f,'weight').place,'under');
    end(f,target);
    assert.equal(thing(f,target).place,'desk');
    assert.throws(()=>act(f,'keep-charm',{...choice,name:'aCCio'}),/name/);
    act(f,'keep-charm',{...choice,name:'Up you go'});
    const restored=restore(f);
    const saved=view(restored,{index:0}).spell;
    assert.deepEqual(saved,{...quote,name:'Up you go'});
    const available=stamina(restored);
    restored.plan.state.simulation.seed=1;
    cast(restored,source,target,0);
    assert.equal(stamina(restored),available-saved.cost);
    assert.equal(thing(restored,target).place,'air');
    assert.equal(weightPathOpen(restored.plan.state),false);
});

test('a fizzle costs stamina, improves the same motion and cannot be written up',()=>{
    const f=structuredClone(first),source=benchSources[0];
    const before=stamina(f),chance=source.failure(f.plan.state);
    f.plan.state.simulation.seed=12345;
    cast(f,source.id,'player');
    assert.equal(stamina(f),before-1);
    assert.ok(source.failure(f.plan.state)<chance);
    assert.match(view(f).message,/Practise/);
    assert.equal(thing(f,'player').place,'hand');
    assert.throws(()=>act(f,'keep-charm',{source:source.id,target:'player',name:'Rise'}),/successfully/);
    f.plan.vitals.player.stamina=0;
    assert.throws(()=>cast(f,source.id,'player'),/stamina/);
});

const older=['.local','../../.local'].map(path=>path+'/lesson-method-1214/method4-glass/saves/practice.json').find(path=>existsSync(path));
test('December school save retains its original structured life and extension pins',{skip:!older},async()=>{
    await registerHpBeginnings(register,{register(){}});
    const save=JSON.parse(readFileSync(older,'utf8'));
    const prepared=prepareStructuredContent(save,definitions);
    validateStructuredEnvelope(prepared);
    assert.equal(loadExpansionState(prepared.expansion,registry).actors.player.worldId,'book.hp.school.world');
    assert.deepEqual(prepared.content_packs.structured,save.content_packs.structured);
    assert.equal(prepared.content_packs.structured.packId,'book.hp.school');
});

test('the mounted spellbook changes target, names a success, sets down and recalls it',()=>{
    const f=fresh(),dom=createDom(),previous=globalThis.document;
    dom.loadHTML('<html><body></body></html>');
    dom.setWindow(new dom.classes.EventTarget());
    globalThis.document=dom.document;
    const {panel,stop}=createSpellbookPanel(host(f));
    try {
        dom.document.body.append(panel);
        panel.open=true;
        panel.ontoggle();
        const field=id=>panel.querySelector('[data-bench-field="'+id+'"]');
        const select=(key,value)=>{const el=field(key);el.value=value;el.onchange();};
        select('target','weight');
        assert.equal(field('try-charm').disabled,false);
        select('target','ron');
        assert.doesNotMatch(panel.textContent,/Levicorpus|Same effect as/);
        const costs=panel.querySelector('.kit-row__fact');
        assert.equal(costs.textContent,'2 stamina · about 40% to lift · '+personCharmMinutes+' min');
        field('try-charm').focus();
        field('try-charm').click();
        assert.equal(thing(f,'ron').place,'air');
        assert.equal(dom.document.activeElement,field('target'));
        assert.equal(field('end-charm').textContent,'Set down');
        assert.match(panel.textContent,/Ron rose\./);
        assert.doesNotMatch(panel.textContent,/already/,'the result is not contradicted by the next refusal');
        // A second page over the same life stands in for a reload.
        const again=createSpellbookPanel(host(f)),later=id=>again.panel.querySelector('[data-bench-field="'+id+'"]');
        again.panel.open=true;
        again.panel.ontoggle();
        assert.equal(later('target').value,'ron');
        assert.ok(later('keep-charm'),'an unnamed success can still be named');
        again.stop();
        field('name').value='Up you go';
        field('keep-charm').click();
        field('end-charm').click();
        assert.equal(thing(f,'ron').place,'desk');
        select('target','board');
        const controls=['index','source','target'].map(key=>field(key).parentElement);
        assert.equal(new Set(controls).size,3);
        assert.ok(controls.every(label=>label.classList.contains('ui-control-field')&&label.querySelectorAll('select').length===1));
        select('index','0');
        assert.equal(field('target').value,'ron');
        field('try-charm').click();
        assert.equal(thing(f,'ron').place,'air');
        assert.match(panel.textContent,/You cast Up you go\. Ron rose\./);
        assert.equal(thing(f,'board').place,'desk');
        select('source','body-bind');
        select('target','board');
        assert.doesNotMatch(panel.textContent,/Permanent Sticking Charm/);
        field('try-charm').focus();
        field('try-charm').click();
        assert.equal(field('end-charm').textContent,'End hold');
        assert.match(panel.textContent,/froze in place/);
        assert.equal(dom.document.activeElement,field('target'));
    } finally {
        stop();
        unregisterWorkspaceModule('spellbook');
        globalThis.document=previous;
    }
});

test('the old working and the new page can be recalled independently',()=>{
    const f=fresh();
    act(f,'append',{step:{method:'hp.levitation',revision:1,bindings:{target:'board'}}});
    act(f,'test');
    act(f,'record');
    run(f,P+'.release_board');
    cast(f,'body-bind','board');
    act(f,'keep-charm',{source:'body-bind',target:'board',name:'Stay put'});
    act(f,'recall',{index:0});
    assert.match(host(f).read(true).quote.reasons.join(' '),/hold/);
    end(f,'board');
    act(f,'test');
    assert.equal(host(f).read(true).status,'worked');
    assert.equal(view(f,{index:0}).spell.name,'Stay put');
});

test('a weight held in the open resists retrieval until freed',()=>{
    const f=fresh();
    cast(f,'levitation','board');
    cast(f,'body-bind','weight');
    assert.ok(weightPathOpen(f.plan.state));
    assert.throws(()=>accio(f),/hold/);
    cast(f,'summoning','weight');
    assert.match(view(f).message,/End hold/);
    assert.equal(thing(f,'weight').place,'under');
    end(f,'weight');
    accio(f);
    assert.equal(f.plan.gameplay.player.inventory[inventoryKey],1);
});

test('every learned motion has a live use on each target and no repeated cast charges for a no-op',()=>{
    const learned=fresh();
    run(learned,'book.hp.lead.jinx.leg_lock.read');
    for(const {id:source} of view(learned).sources)for(const target of ['ron','board','player','weight']){
        const f=structuredClone(learned);
        if(target==='weight') cast(f,'levitation','board');
        if(view(f,{source,target}).reason)cast(f,'levitation',target);
        const {spell,reason}=view(f,{source,target});
        assert.equal(reason,undefined,source+' '+target);
        const before=stamina(f),prior=thing(f,target);
        cast(f,source,target);
        assert.notDeepEqual(thing(f,target),prior,source+' '+target);
        assert.equal(stamina(f),before-spell.cost);
        assert.throws(()=>cast(f,source,target));
        assert.equal(stamina(f),before-spell.cost);
    }
});

const dorm='book.hp.lead.go_dormitory';
function restore(f){
    const copy=JSON.parse(JSON.stringify(f));
    copy.plan.state=loadExpansionState(copy.plan.state,registry);
    requireStructuredContent(copy.record,definitions,copy.plan.state);
    return copy;
}
function wait(f,minutes){
    f.plan.state.clock+=minutes;
    advanceSimulationBoundary(f.plan,registry,{player:at(f)});
}

test('a held Harry cannot cast or leave the hall and waiting frees him across reload without Ron',()=>{
    const f=fresh();
    adopt(f,timetable);
    adopt(f,tower);
    adopt(f,library);
    f.plan.state.clock=opening+67*1440+23*60-480; // stairs open for Wednesday Astronomy
    run(f,P+'.start_draft');
    const controls=[dorm,TOWER+'.climb',HP_LIFT_BOARD_COMMAND,P+'.try.spoken.standard.raise',
        P+'.accio.summon_weight',P+'.accio.return_to_desk',HP_FEATHER_CAST,
        'book.hp.lead.sp.use.pass_feather','book.hp.lead.jinx.use.body_bind',HP_LIBRARY_ACTIONS.cast];
    for(const id of controls)assert.ok(preview(f,id).eligible,id+' '+preview(f,id).reasons);
    cast(f,'body-bind','player');
    const before=stamina(f);
    assert.ok(thing(f,'player').held);
    const {reason}=view(f,{source:'levitation',target:'ron'});
    assert.throws(()=>cast(f,'levitation','ron'),/held fast.*min/);
    assert.match(reason,/held fast.*min/);
    assert.equal(view(f,{target:'player'}).endLabel,'');
    assert.throws(()=>end(f,'player'),{message:reason});
    for(const id of controls){
        assert.throws(()=>run(f,id),{message:reason},id);
        assert.deepEqual(preview(f,id).reasons,[reason],id);
    }
    assert.equal(stamina(f),before);
    assert.equal(thing(f,'ron').place,'desk');
    assert.equal(at(f).facts.location,'book.hp.lead.school_hall');
    f.plan.state.simulation.people['book.hp.lead.ron'].location='book.hp.lead.dormitory';
    wait(f,1);
    const loaded=restore(f);
    wait(loaded,personCharmMinutes-2);
    assert.throws(()=>run(loaded,dorm),/held fast.*1 min/);
    wait(loaded,1);
    assert.equal(thing(loaded,'player').held,false);
    assert.ok(preview(loaded,HP_LIFT_BOARD_COMMAND).eligible);
    run(loaded,dorm);
    assert.equal(at(loaded).facts.location,'book.hp.lead.dormitory');
});

test('a held Harry cannot start any act in the hall, library study included, and a floating Harry cannot walk out',()=>{
    const f=fresh();
    adopt(f,timetable);
    adopt(f,tower);
    adopt(f,library);
    const hall=[...base.simulation.commands,...base.extensions.flatMap(e=>e.commands)]
        .filter(c=>c.actorId==='player' && c.location==='book.hp.lead.school_hall');
    const open=copy=>hall.filter(c=>preview(copy,c.id).eligible).map(c=>c.id);
    const study=()=>{
        configureInquiry({plan:()=>structuredClone(f.plan),commit:()=>assert.fail('a quote never commits'),writable:()=>true});
        return hpStudyRows(domainRegistry);
    };
    const before=open(f);
    assert.ok(before.includes('book.hp.lead.jinx.leg_lock.read') && before.includes(dorm));
    assert.deepEqual(study().map(row=>row.eligible),[true,true]);
    const aloft=structuredClone(f);
    cast(aloft,'levitation','player');
    assert.throws(()=>run(aloft,dorm),/in the air.*Set down/);
    end(aloft,'player');
    run(aloft,dorm);
    cast(f,'body-bind','player');
    assert.deepEqual(open(f),[]);
    for(const row of study()){
        assert.match(row.reason,/held fast/);
        assert.throws(()=>hpStudyStart(domainRegistry,row.id),/held fast/);
    }
    wait(f,personCharmMinutes);
    assert.ok(open(f).includes('book.hp.lead.jinx.leg_lock.read'));
    assert.deepEqual(study().map(row=>row.eligible),[true,true]);
});

test('Ron comes down while Harry is away, even after reload, and objects stay put',()=>{
    const f=fresh();
    cast(f,'body-bind','board');
    cast(f,'levitation','ron');
    run(f,dorm);
    wait(f,1);
    const away=restore(f);
    wait(away,personCharmMinutes-2);
    assert.equal(thing(away,'ron').place,'air');
    wait(away,1);
    assert.equal(thing(away,'ron').place,'desk');
    assert.ok(thing(away,'board').held);
    run(away,'book.hp.lead.leave_dormitory');
    assert.throws(()=>run(away,HP_LIFT_BOARD_COMMAND),/End hold/);
    end(away,'board');
    cast(away,'levitation','board');
    wait(away,personCharmMinutes*2);
    assert.equal(thing(away,'board').place,'air');
});

test('holding Ron does not extend a lift, and an old untimed self-bind cannot trap Harry',()=>{
    const f=fresh();
    cast(f,'levitation','ron');
    wait(f,1);
    cast(f,'body-bind','ron');
    wait(f,personCharmMinutes-1);
    assert.ok(thing(f,'ron').held);
    assert.equal(thing(f,'ron').place,'desk');
    end(f,'ron');
    assert.equal(thing(f,'ron').held,false);
    const facts=f.plan.state.worlds[base.world.id].facts;
    facts[HP_EXPERIMENT+'.held.player']=true;
    assert.ok(preview(restore(f),dorm).eligible);
});

test('spell comparisons hide guesses, unknown book forms, and repeats even on older pages',()=>{
    const f=fresh();
    for(const [source,target] of [['body-bind','board'],['levitation','ron'],['levitation','board'],['summoning','weight']]){
        assert.equal(view(f,{source,target}).spell.match,'');
    }
    cast(f,'body-bind','board');
    const choice={source:'body-bind',target:'board'};
    assert.throws(()=>act(f,'keep-charm',{...choice,name:'Permanent Sticking Charm'}),error=>
        /name/.test(error.message)&&!error.message.includes('Sticking'));
    act(f,'keep-charm',{...choice,name:'Hold still'});
    const facts=f.plan.state.actors.player.facts,key='spellbook.hogwarts.workings';
    const page=JSON.parse(facts[key]);
    page.experiments.kept[0].match='Permanent Sticking Charm';
    facts[key]=JSON.stringify(page);
    assert.equal(view(restore(f),{index:0}).spell.match,'');
});

test('a save from the one-motion bench loads with its charm, its room and unrelated work intact',async()=>{
    // The earlier content was this one without the joined commands, for the
    // school with the private cast and for the one without.
    for (const contentHash of [HP_LEAD_IDENTITY_ALIASES[0].to,base.contentHash]) {
        const school={...base,contentHash},earlier=hpExperimentExtension(school);
        earlier.commands=earlier.commands.filter(c=>!c.id.startsWith(HP_EXPERIMENT+'.joined.'));
        assert.equal(await structuredContentHash(earlier),hpExperimentPrevious(school).contentHash);
    }
    const f=fresh();
    cast(f,'levitation','ron');
    act(f,'keep-charm',{source:'levitation',target:'ron',name:'Up you go'});
    const facts=f.plan.state.actors.player.facts,key='spellbook.hogwarts.workings',page=JSON.parse(facts[key]);
    page.experiments.schema=1;
    delete page.experiments.seen;
    facts[key]=JSON.stringify(page);
    const pin=f.record.extensions.find(e=>e.id===HP_EXPERIMENT);
    Object.assign(pin,hpExperimentPrevious(base));
    const saved=JSON.parse(JSON.stringify({content_packs:{structured:f.record},expansion:f.plan.state}));
    assert.throws(()=>requireStructuredContent(saved.content_packs.structured,definitions,saved.expansion),/exact school extension/);
    const working=structuredClone(saved);
    working.expansion.simulation.jobs.push({commandId:'base.frontier.other_work'});
    assert.equal(prepareStructuredContent(working,definitions).expansion.simulation.jobs.length,1);
    const loaded=prepareStructuredContent(saved,definitions);
    assert.deepEqual(loaded.content_packs.structured.extensions.find(e=>e.id===HP_EXPERIMENT),
        {id:HP_EXPERIMENT,revision:experiments.revision,contentHash:experiments.contentHash});
    assert.deepEqual(loaded.expansion,saved.expansion);
    Object.assign(f,{record:loaded.content_packs.structured,plan:{...f.plan,state:loadExpansionState(loaded.expansion,registry)}});
    assert.equal(thing(f,'ron').place,'air');
    end(f,'ron');
    cast(f,'levitation','ron',0);
    assert.equal(thing(f,'ron').place,'air');
    assert.equal(pageOf(f).schema,2);
    assert.equal(pageOf(f).kept[0].name,'Up you go');
    pin.contentHash='sha256:'+'0'.repeat(64);
    assert.throws(()=>prepareStructuredContent({content_packs:{structured:{...f.record,extensions:[...f.record.extensions.filter(e=>e.id!==HP_EXPERIMENT),pin]}},expansion:f.plan.state},definitions),/exact school extension/);
});

test('the quoted odds bracket the native roll before and after practice for each learned motion',()=>{
    const trained=fresh();
    run(trained,'book.hp.lead.jinx.leg_lock.read');
    for(const {id:source,label} of view(trained).sources){
        const f=structuredClone(trained),target='board';
        for(let attempt=0;attempt<2;attempt++){
            const {odds,spell}=view(f,{source,target});
            const pct=Number(odds.match(/(\d+)%/)[1]);
            assert.equal(odds,'about '+pct+'% to '+label.split(' ')[0].toLowerCase());
            // Pick actual draws within 0.1 percentage point of the displayed threshold.
            for(const succeeds of [true,false]){
                let seed=1;
                while(seed<20000){
                    const diff=xorshift32(seed)/2**32-pct/100;
                    if(Math.abs(diff)<0.001 && (diff<0)===succeeds)break;
                    seed++;
                }
                assert.ok(seed<20000);
                const copy=structuredClone(f),before=stamina(copy);
                copy.plan.state.simulation.seed=seed;
                cast(copy,source,target);
                assert.equal(copy.plan.state.actors.player.facts[castWorked],succeeds,odds);
                assert.equal(stamina(copy),before-spell.cost);
                if(!succeeds)f.plan=copy.plan;
            }
            assert.notEqual(view(f,{source,target}).odds,odds);
        }
    }
});

const lift='levitation', summon='summoning', bind='body-bind';
const pair=(source,target,second,other)=>({source,target,second,other});
const fetchToken=pair(lift,'latch',summon,'token');
const openBox=pair(lift,'latch',bind,'latch');
const fillPan=pair(lift,'water',summon,'water');
const catchDrop=pair(lift,'water',lift,'dipper');
const join=(f,c,seed=1)=>{
    f.plan.state.simulation.seed=seed;
    act(f,'try-charm',c);
};
const pageOf=f=>host(f).read(true).experiments;
const mastery=(f,source)=>f.plan.state.simulation.powers.player[benchSources.find(s=>s.id===source).power].mastery??0;

test('the second motion reads the open lid, the latch snaps back, and a named pair survives a round trip',()=>{
    const f=fresh(), before=stamina(f), quote=view(f,fetchToken);
    join(f,fetchToken);
    assert.equal(stamina(f),before-quote.spell.cost);
    assert.equal(thing(f,'token').place,'hand');
    assert.equal(thing(f,'latch').place,'shut');
    assert.match(view(f).message,/latch rose.*token flew.*latch snapped/);
    assert.deepEqual(view(f,fetchToken).keep.steps,quote.spell.steps);
    assert.throws(()=>act(f,'keep-charm',{...fetchToken,name:'Accio'}),/name/);
    act(f,'keep-charm',{...fetchToken,name:'Quick fingers'});
    const copy=restore(f);
    assert.equal(pageOf(copy).schema,2);
    assert.deepEqual(view(copy,{index:0}).spell,{...quote.spell,name:'Quick fingers'});
    end(copy,'token');
    assert.match(view(copy).message,/in the box/);
    const available=stamina(copy);
    join(copy,{...fetchToken,index:0});
    assert.equal(stamina(copy),available-quote.spell.cost);
    assert.equal(thing(copy,'token').place,'hand');
    assert.deepEqual(copy.plan.gameplay.player.inventory,start.plan.gameplay.player.inventory);
    end(copy,'token');
    join(copy,{source:bind,target:'latch'});
    join(copy,{...fetchToken,index:0});
    assert.match(view(copy).message,/held fast/);
    assert.equal(thing(copy,'token').place,'box');
});

test('pinning the raised latch survives leaving and resting, reversing the pair stops at the hold',()=>{
    const f=fresh();
    join(f,openBox);
    run(f,dorm);
    wait(f,10);
    const copy=restore(f);
    run(copy,'book.hp.lead.leave_dormitory');
    assert.equal(thing(copy,'latch').place,'air');
    assert.equal(thing(copy,'latch').held,true);
    join(copy,{source:summon,target:'token'});
    assert.equal(thing(copy,'token').place,'hand');
    end(copy,'latch');
    assert.equal(thing(copy,'latch').place,'shut');
    join(copy,pair(bind,'latch',lift,'latch'));
    assert.match(view(copy).message,/froze.*held fast/);
    assert.equal(thing(copy,'latch').place,'shut');
    assert.equal(view(copy,openBox).keep,null);
    join(copy,{source:bind,target:'board'});
    assert.throws(()=>run(copy,HP_LIFT_BOARD_COMMAND),/End hold/);
    end(copy,'board');
    join(copy,{source:lift,target:'board'});
    join(copy,{source:bind,target:'weight'});
    assert.throws(()=>accio(copy),/End hold/);
});

test('a closed box teaches on contact, a slip teaches nothing and choosing an idea is free',()=>{
    const f=fresh(), wish={wishTarget:'token',wish:'In my hand'};
    const ideas=()=>view(f,wish).ideas;
    assert.deepEqual(ideas(),[]);
    join(f,{source:lift,target:'latch'});
    join(f,{source:summon,target:'token'},12345);
    assert.deepEqual(ideas(),[]);
    const before=stamina(f);
    join(f,{source:summon,target:'token'});
    assert.equal(stamina(f),before-1);
    assert.match(view(f).message,/knocked against the lid/);
    assert.match(ideas()[0].label,/Lift the latch, then summon the token/);
    assert.match(ideas()[0].fact,/stamina.*%/);
    assert.deepEqual(ideas()[0].choice,fetchToken);
    assert.equal(stamina(f),before-1);
    join(f,fetchToken);
    assert.ok(!view(f,wish).goals.includes(wish.wish));
});

test('water clears the rim, pulls up the latch or lands in the dipper, and can be set down',()=>{
    const f=fresh(), before=key(snapshot(f.plan.state));
    join(f,{source:summon,target:'water'});
    assert.match(view(f).message,/rim/);
    join(f,fillPan);
    assert.match(view(f).message,/rose.*flew.*pan.*latch/);
    assert.equal(thing(f,'water').place,'pan');
    assert.equal(thing(f,'latch').place,'air');
    end(f,'water');
    assert.equal(key(snapshot(f.plan.state)),before);
    const prior=mastery(f,lift);
    join(f,catchDrop);
    assert.equal(mastery(f,lift),prior+1);
    assert.equal(thing(f,'water').place,'bowl');
    assert.equal(thing(f,'dipper').place,'hook');
    assert.match(view(f).message,/dipper caught.*swung back/);
    join(f,{source:summon,target:'water'});
    assert.equal(thing(f,'water').place,'pan');
    end(f,'water');
    assert.equal(key(snapshot(f.plan.state)),before);
    const scene={bob:{place:'air',held:false}};
    release(scene,{bob:{returns:true,home:'rest',rebound:'It dropped.'}});
    assert.equal(scene.bob.place,'rest');
});

test('one native roll pays the sum, practises only reached sources and preserves the first landing on a slip',()=>{
    assert.deepEqual(experiments.commands.filter(c=>c.id===joinedCommand(-c.costs[0].amount))
        .map(c=>-c.costs[0].amount).sort(),[2,3,4,5,6,8]);
    const c=pair(lift,'board',summon,'weight');
    for(const [draw,steady] of [[0.15,2],[0.17,1],[0.39,1],[0.41,0]]){
        const f=fresh(), before=stamina(f), prior=mastery(f,lift);
        const q=view(f,c);
        assert.match(q.odds,/about 16% both land · 24% only the first · 60% neither/);
        let seed=1;
        while(seed<20000 && Math.abs(xorshift32(seed)/2**32-draw)>0.001)seed++;
        assert.ok(seed<20000);
        join(f,c,seed);
        assert.equal(f.plan.state.simulation.seed,xorshift32(seed));
        assert.equal(stamina(f),before-q.spell.cost);
        assert.equal(f.plan.state.actors.player.completed[joinedCommand(q.spell.cost)],1);
        assert.equal(f.plan.state.actors.player.facts[joinedResult],steady);
        assert.equal(mastery(f,lift),prior+1);
        assert.equal(f.plan.state.actors.player.facts[joinedPractice]??0,steady?1:0);
        assert.equal(thing(f,'board').place,steady?'air':'desk');
        assert.equal(thing(f,'weight').taken,steady===2);
        assert.equal(pageOf(f).seen.length,steady);
        assert.equal(view(f,c).keep,null);
        if(steady===2)assert.match(view(f).message,/in turn/);
        if(steady===1){
            assert.match(view(f).message,/board rose.*second motion/);
            const g=fresh();
            join(g,fetchToken,seed);
            assert.match(view(g).message,/latch rose.*second motion.*snapped shut/);
            assert.equal(thing(g,'latch').place,'shut');
            assert.equal(thing(g,'token').place,'box');
        }
    }
    const f=fresh(), expensive=pair(bind,'ron',bind,'player');
    assert.equal(view(f,expensive).spell.cost,6);
    const initial=stamina(f);
    join(f,expensive);
    assert.equal(stamina(f),initial-6);
    assert.equal(thing(f,'player').held,true);
    assert.equal(thing(f,'ron').held,true);
});

test('a reverse ordinary run, a single cast and an unchanged arrangement all rule out Keep',()=>{
    const f=fresh();
    join(f,catchDrop);
    join(f,catchDrop);
    assert.equal(view(f,catchDrop).keep,null);
    assert.match(view(f).message,/back where/);
    join(f,{source:lift,target:'latch'});
    assert.equal(view(f,{source:lift,target:'latch'}).keep,null);
    assert.match(view(f).message,/snapped shut\. Everything is back/);
    join(f,fillPan);
    assert.equal(view(f,fillPan).keep,null);
    const reverse=pair(lift,'water',summon,'token');
    join(f,reverse);
    assert.equal(thing(f,'token').place,'hand');
    assert.equal(view(f,reverse).keep,null);
    assert.match(view(f).message,/\. You can do the same .* in turn/);
});

test('a schema one page retains single charms and upgrades on the next edit',()=>{
    const f=fresh(), facts=f.plan.state.actors.player.facts;
    const kept={...view(f).spell,name:'Old lift'};
    facts['spellbook.hogwarts.workings']=JSON.stringify({schema:1,draft:[],records:[],trial:null,
        experiments:{schema:1,kept:[kept],message:''}});
    const oldPage=restore(f);
    assert.equal(view(oldPage,{index:0}).spell.name,'Old lift');
    join(oldPage,fetchToken);
    assert.equal(pageOf(oldPage).schema,2);
    assert.deepEqual(pageOf(oldPage).kept,[kept]);
    assert.ok(pageOf(oldPage).seen.includes('levitation.board'));
});

test('the shipped bench preserves all four shapes across the four round-one censuses',()=>{
    const options=optionsFor(benchSources);
    assert.equal(options.length,32);
    const move=s=>s.sentence.direction??s.sentence.verb;
    const names=([a,b])=>[move(a),a.target,move(b),b.target].join('.');
    // Singles, joined end states (including interruptions), pairs differing
    // in order by source / motion, pairs beyond all singles and doubles, outcomes.
    for(const [setup,expected] of [
        [null,[14,101,11,8,11,8,7]],
        [openBox,[15,111,7,5,7,5,4]],
        [catchDrop,[16,126,15,10,10,6,6]],
        [fillPan,[17,140,11,8,6,4,3]],
    ]){
        const f=fresh();
        run(f,'book.hp.lead.jinx.leg_lock.read');
        if(setup)join(f,setup);
        const scene=snapshot(f.plan.state), singles=new Set(), pairs=new Set(), separate=new Set([key(scene)]);
        const different=[],results=[];
        for(const a of options){
            const first=attempt(scene,[a]).scene;
            singles.add(key(first));
            separate.add(key(first));
            for(const b of options){
                const result=attempt(scene,[a,b]), end=key(result.scene);
                const apart=key(attempt(first,[b]).scene);
                pairs.add(end);
                separate.add(apart);
                if(result.ok && end!==apart)different.push({steps:[a,b],end});
            }
        }
        assert.deepEqual(ordinary(scene,options),separate);
        results.push(...different.filter(r=>!separate.has(r.end)));
        const motions=list=>new Set(list.map(r=>names(r.steps)));
        assert.deepEqual([singles.size,pairs.size,different.length,motions(different).size,
            results.length,motions(results).size,new Set(results.map(r=>r.end)).size],expected);
        if(!setup){
            const unique=motions(results);
            for(const example of ['up.latch.toward_caster.token','up.latch.bind.latch',
                'up.water.toward_caster.water','up.water.up.dipper'])assert.ok(unique.has(example),example);
        }
    }
});

test('the mounted wish fills two controls without casting, then names, resets and recalls the pair',()=>{
    const f=fresh(),dom=createDom(),previous=globalThis.document;
    dom.loadHTML('<html><body></body></html>');
    dom.setWindow(new dom.classes.EventTarget());
    globalThis.document=dom.document;
    join(f,{source:lift,target:'latch'});
    join(f,{source:summon,target:'token'});
    const {panel,stop}=createSpellbookPanel(host(f));
    try {
        dom.document.body.append(panel);
        panel.open=true;
        panel.ontoggle();
        const field=id=>panel.querySelector('[data-bench-field="'+id+'"]');
        const select=(key,value)=>{const el=field(key);el.value=value;el.onchange();};
        select('wishTarget','token');
        select('wish','In my hand');
        const before=stamina(f);
        assert.equal(field('idea0').textContent,'Lift the latch, then summon the token');
        field('idea0').click();
        assert.equal(stamina(f),before);
        assert.equal(thing(f,'token').place,'box');
        for(const [k,v] of Object.entries(fetchToken))assert.equal(field(k).value,v);
        f.plan.state.simulation.seed=1;
        field('try-charm').focus();
        field('try-charm').click();
        assert.equal(dom.document.activeElement,field('target'));
        assert.equal(thing(f,'token').place,'hand');
        field('name').value='Out you come';
        field('keep-charm').click();
        field('end-other').click();
        assert.equal(thing(f,'token').place,'box');
        select('second','');
        assert.ok(!field('other'));
        select('index','0');
        for(const [k,v] of Object.entries(fetchToken))assert.equal(field(k).value,v);
        assert.match(panel.textContent,/Out you come/);
    } finally {
        stop();
        unregisterWorkspaceModule('spellbook');
        globalThis.document=previous;
    }
});

test('hints require an available try, and a familiar single is named before a pair',()=>{
    const f=fresh(),wish={wishTarget:'board',wish:'In the air'};
    const tired=fresh();
    tired.plan.vitals.player.stamina=0;
    assert.ok(!view(tired,wish).hint);
    assert.throws(()=>join(tired,fetchToken),/stamina/);
    assert.ok(!pageOf(tired));
    assert.match(view(f,wish).hint,/Lift the practice board/);
    join(f,{source:lift,target:'board'});
    end(f,'board');
    assert.match(view(f,wish).ideas[0].label,/Wingardium Leviosa/);
    f.plan.state.simulation.people['book.hp.lead.ron'].location='book.hp.lead.dormitory';
    assert.ok(!view(f,{wishTarget:'ron'}).hint);
});

test('a joined cast at someone who has left is refused before it costs anything',()=>{
    const f=fresh();
    f.plan.state.simulation.people['book.hp.lead.ron'].location='book.hp.lead.dormitory';
    const away={source:'levitation',target:'token',second:'levitation',other:'ron'},before=stamina(f);
    assert.match(view(f,away).reason,/Ron is here/);
    assert.throws(()=>act(f,'try-charm',away),/Ron is here/);
    assert.equal(stamina(f),before);
});

test('a charm that carried its target off for good is not offered to keep',()=>{
    const f=fresh();
    cast(f,'summoning','board');
    assert.ok(view(f,{source:'summoning',target:'board'}).keep);
    cast(f,'summoning','weight');
    assert.equal(thing(f,'weight').taken,true);
    assert.equal(view(f,{source:'summoning',target:'weight'}).keep,null);
});

test('one redraw reads the native context once however many ideas it weighs',()=>{
    const f=fresh();
    f.plan.vitals.player.stamina=0;
    let reads=0;
    const ports={read:()=>({state:f.plan.state,record:f.record,place:at(f).facts.location,canWrite:true}),
        structuredContext:()=>{reads++;return at(f);},assertWriter:()=>{},lifeEnded:()=>false,registry,structuredPacks:definitions,persist(){}};
    nativeSpellbook(ports).read(true,{wishTarget:'token',wish:'In my hand'});
    assert.equal(reads,1);
});

test('the page says what each thing did, and a finished first motion points at the second',()=>{
    const scene=snapshot(fresh().plan.state),learned=benchSources;
    const by=(source,target)=>optionsFor(learned).find(s=>s.source===source&&s.target===target);
    const poured=attempt(scene,[by('levitation','water'),by('summoning','water')]);
    assert.match(poured.message,/The water flew toward you\. The water fell into the pan\. The full pan pulled the latch up\./);
    assert.match(attempt(poured.scene,[by('summoning','token')]).message,/The token flew to your hand/);
    const clear=attempt(scene,[by('levitation','board')]).scene,up=attempt(clear,[by('levitation','weight')]).scene;
    assert.equal(attempt(up,[by('levitation','weight'),by('summoning','weight')]).reason,
        'The brass weight is already in the air. Choose the second motion on its own.');
    assert.match(attempt(up,[by('summoning','weight')]).message,/flew to your hand and you pocketed it/);
});
