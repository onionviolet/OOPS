import test from 'node:test';
import assert from 'node:assert/strict';
import {createStructuredPackPanel} from '../src/structured_pack_ui.js';
import {readStory} from '../src/ui/stage/happenings.js';
import {withPanelDom} from './helpers/mini_dom.mjs';
import {collectReady} from '../src/ready_rows.js';
import {openRunningWork} from '../src/ui/status_line.js';

import {createStructuredBeginningChoices} from '../src/structured_beginning_choice.js';
import {onLine} from '../src/ui/stage/happenings.js';
import {publishJobRecords} from '../src/job_records.js';

// What the game publishes when a job settles: the panel reads its result from this, never from the counters.
const settled=(jobId,over={})=>publishJobRecords({settled:[{kind:'job',jobId,commandId:'work',label:'Work',status:'completed',completed:1,worked:null,note:'',said:[],spent:[],gained:[],held:false,...over}]});
const withDom=run=>withPanelDom(env=>run({...env,cleared:env.isCleared,
    find:function find(node,key,id){return node.dataset[key]===id?node:node.children.map(c=>find(c,key,id)).find(Boolean);}}));
const view=()=>({available:true,active:true,title:'A local beginning',place:'Workroom',description:'A modest room.',people:[{name:'Keeper',details:['You met today.']}],status:[{label:'Held',value:2}],actions:[{id:'work',label:'Prepare supplies',description:'Use your actual supplies.',eligible:true,reasons:[]}],jobs:[{id:'job.1',label:'Sorting',remaining:3,cancellable:true}],canWrite:true});

for(const [life,commandId,label] of [
    ['Fang','book.ri.lead.day.sell_meat','Cut and sell meat'],
    ['Harry','book.hp.lead.library_work.move_ladder','Move the library ladder'],
]){
    test(`running-work navigation focuses ${life}'s job status without cancelling`,()=>withDom(({document,host,find})=>{
        const v=view(), commands=[];
        const job={...v.jobs[0],commandId,label};
        v.jobs=[job];
        const panel=createStructuredPackPanel({read:()=>v,command:request=>commands.push(request)});
        const card=find(host,'structuredJob',job.id);
        const status=card.children.find(child=>child.tagName==='p');
        status.scrollIntoView=()=>{};
        const before=globalThis.requestAnimationFrame;
        globalThis.requestAnimationFrame=callback=>callback();
        try{
            openRunningWork();
            assert.equal(document.activeElement,status);
            assert.match(status.textContent,/3 played minutes remaining/);
            assert.deepEqual(commands,[]);
        }finally{
            globalThis.requestAnimationFrame=before;
            panel.destroy();
        }
    }));
}

test('unchanged projection retains focus and remounts the same controls',()=>withDom(({document,host,find,text,tick,cleared})=>{
    const v=view(),calls=[];const panel=createStructuredPackPanel({read:()=>v,command:r=>calls.push(r)});
    const element=host.children[0],action=find(element,'structuredAction','work');action.focus();tick();
    assert.equal(document.activeElement,action);assert.equal(find(element,'structuredAction','work'),action);
    host.replaceChildren();tick();assert.equal(host.children[0],element);assert.equal(find(element,'structuredAction','work'),action);
    action.click();assert.deepEqual(calls,[{type:'action',id:'work'}]);assert.match(text(element),/Started: Prepare supplies\.|Done: Prepare supplies\.|Chosen: Prepare supplies\./);
    find(element,'structuredCancel','job.1').click();assert.deepEqual(calls[1],{type:'cancel',jobId:'job.1'});
    v.canWrite=false;tick();assert.equal(find(element,'structuredAction','work').disabled,true);assert.equal(find(element,'structuredCancel','job.1').disabled,true);
    find(element,'structuredAction','work').click();assert.equal(calls.length,2);
    v.canWrite=true;v.actions[0].eligible=false;tick();assert.equal(find(element,'structuredAction','work').disabled,true);
    panel.destroy();assert.equal(host.children.length,0);assert.equal(cleared(),true);
}));

test('only projected rows render and raw extras do not change the controls',()=>withDom(({host,find,text,tick})=>{
    const v=view();v.secret='RAW_SECRET';v.people[0].truth='RAW_PERSON';v.actions[0].source='RAW_SOURCE';
    const panel=createStructuredPackPanel({read:()=>v,command:()=>{}}),element=host.children[0],action=find(element,'structuredAction','work');
    assert.match(text(element),/Keeper.*You met today.*Held: 2.*3 played minutes/s);assert.doesNotMatch(text(element),/RAW_/);
    v.secret='CHANGED_SECRET';v.actions[0].source='CHANGED_SOURCE';tick();assert.equal(find(element,'structuredAction','work'),action);
    panel.destroy();
}));

test('after cancel the selector and Begin both name the life that will start',()=>withDom(({host,find})=>{
    const fallback={id:'local',title:'Reedbank'}, school={id:'school',title:'School',contentHash:'v1',starts:[{}]};
    const choices=createStructuredBeginningChoices(new Map([[fallback.id,fallback],[school.id,school]]));
    choices.register({packId:school.id,label:school.title,arrival:'Arrive',means:'Supplies'});
    const state={}, context={worldId:'base.frontier',facts:{location:'Village'}};
    let begun;
    const panel=createStructuredPackPanel({
        read:()=>choices.preview({available:true,canWrite:true,title:choices.definition().title},state),
        command:r=>{if(!choices.handle(r,state,context)&&choices.require(r,state))begun=choices.definition();}
    });
    const select=()=>find(host,'structuredChoice','life'), button=()=>find(host,'structuredBegin','begin');
    try {
        select().value='school';select().onchange();
        assert.equal(button().textContent,'Confirm arrival');
        find(host,'structuredChoiceCancel','cancel').click();
        assert.equal(begun,undefined);
        assert.equal(select().children.find(o=>o.value===select().value).textContent,fallback.title);
        assert.equal(button().textContent,'Begin '+fallback.title);
        button().click();
        assert.equal(begun,fallback);
    } finally {panel.destroy();}
}));

test('inactive begin is neutral and rejection shows safe host error without success text',()=>withDom(({host,find,text,tick})=>{
    const v=view();v.active=false;const calls=[];
    const panel=createStructuredPackPanel({read:()=>v,command:r=>{calls.push(r);v.error='Supplies are no longer available.';throw Error('RAW_INTERNAL_SECRET');}});
    const element=host.children[0];assert.equal(find(element,'structuredAction','work'),undefined);assert.equal(find(element,'structuredCancel','job.1'),undefined);
    find(element,'structuredBegin','begin').click();assert.deepEqual(calls,[{type:'begin'}]);assert.match(text(element),/Supplies are no longer available\./);assert.doesNotMatch(text(element),/Saved\.|RAW_INTERNAL_SECRET/);
    v.canWrite=false;tick();assert.equal(find(element,'structuredBegin','begin').disabled,true);
    v.available=false;tick();assert.equal(element.hidden,true);assert.equal(find(element,'structuredBegin','begin'),undefined);
    panel.destroy();
}));


test('countdown preserves keyboard focus and host errors outrank old saved notice',()=>withDom(({document,host,find,text,tick})=>{
    const v=view(),panel=createStructuredPackPanel({read:()=>v,command:()=>{}}),element=host.children[0];
    find(element,'structuredAction','work').click();
    find(element,'structuredCancel','job.1').focus();
    v.jobs[0].remaining=2;tick();
    assert.equal(document.activeElement,find(element,'structuredCancel','job.1'));
    v.error='Saving is unavailable.';tick();
    assert.match(text(element),/Saving is unavailable/);assert.doesNotMatch(text(element),/Saved\./);panel.destroy();
}));

test('repeated work rechecks completion and eligibility, including host reentrant render',()=>withDom(({host,find,text,tick})=>{
    const v=view();v.jobs=[];Object.assign(v.actions[0],{duration:3,completed:0,repeatable:true,costs:['1 stamina']});
    let panel,calls=0;
    panel=createStructuredPackPanel({read:()=>v,command:r=>{assert.equal(r.type,'action');calls++;v.jobs=[{id:'job.'+calls,commandId:'work',label:'Work',remaining:3,duration:3,cancellable:true}];panel.render(true);}});
    const element=host.children[0];find(element,'structuredRepeat','work').click();assert.equal(calls,1);assert.match(text(element),/2 further repetitions/);
    settled('job.1');v.jobs=[];v.actions[0].completed=1;tick();assert.equal(calls,2);assert.match(text(element),/1 further repetitions/);
    settled('job.2');v.jobs=[];v.actions[0].completed=2;v.actions[0].eligible=false;v.actions[0].reasons=['No stock remains.'];tick();
    assert.equal(calls,2);assert.match(text(element),/Done: Prepare supplies\. Completed 2 times in 6 min\. Stopped after 2 of 3\. No stock remains/);panel.destroy();
}));

test('the final repair reports both completions and the pane on the panel and stage',()=>withDom(({host,find,text,tick})=>{
    const v=view(), action=v.actions[0];
    v.jobs=[];Object.assign(action,{label:'Repair one pane',duration:10,completed:4,repeatable:true,runs:2});
    let calls=0,line;
    const panel=createStructuredPackPanel({read:()=>v,command:()=>{
        v.jobs=[{id:'job.'+(++calls),commandId:action.id,label:action.label,remaining:10,duration:10,cancellable:true}];
        panel.render(true);
    }});
    onLine(value=>{line=value.text;});
    try {
        find(host,'structuredRepeat','work').click();
        const finish=()=>{settled('job.'+calls,{said:['You made a usable pane.']});v.jobs=[];action.completed++;action.runs--;action.eligible=action.runs>0;
            v.status=[{label:'Repair',value:'You made a usable pane.',note:true}];tick();};
        finish();
        assert.equal(calls,2);
        assert.doesNotMatch(line,/Done:/);
        finish();
        assert.match(line,/Done: Repair one pane.*2.*You made a usable pane\./);
        assert.ok(text(host).includes(line));
        tick();assert.equal(calls,2);
    } finally {onLine(()=>{});panel.destroy();}
}));

test('cancelling the last repeat keeps the stop notice and does not claim two results',()=>withDom(({host,find,text,tick})=>{
    const v=view(), action=v.actions[0];
    v.jobs=[];Object.assign(action,{duration:3,completed:0,repeatable:true,runs:2});
    const panel=createStructuredPackPanel({read:()=>v,command:r=>{
        v.jobs=r.type==='cancel'?[]:[{id:'job.'+action.completed,commandId:action.id,label:action.label,remaining:3,cancellable:true}];
    }});
    find(host,'structuredRepeat','work').click();
    settled('job.0');v.jobs=[];action.completed++;tick();
    settled('job.1',{status:'cancelled'});find(host,'structuredCancel','job.1').click();tick();
    assert.match(text(host),/Done: Prepare supplies\. Stopped after 1 of 2\./);
    assert.doesNotMatch(text(host),/Completed 2 times/);
    panel.destroy();
}));

test('stopping repeats leaves current job intact; cancelled jobs never trigger another order',()=>withDom(({host,find,text,tick})=>{
    const v=view();v.jobs=[];Object.assign(v.actions[0],{duration:3,completed:0,repeatable:true});let calls=0;
    const panel=createStructuredPackPanel({read:()=>v,command:()=>{calls++;v.jobs=[{id:'job.1',commandId:'work',label:'Work',remaining:3,cancellable:true}];}}),element=host.children[0];
    find(element,'structuredRepeat','work').click();find(element,'structuredRepeat','stop').click();
    assert.equal(v.jobs.length,1);v.jobs=[];v.actions[0].completed=1;tick();assert.equal(calls,1);
    find(element,'structuredRepeat','work').click();v.jobs=[];tick();assert.equal(calls,2);assert.match(text(element),/Repeated work stopped/);panel.destroy();
}));


test('loss of write ownership stops a plan while current job is still pending',()=>withDom(({host,find,text,tick})=>{
    const v=view();v.jobs=[];Object.assign(v.actions[0],{duration:3,completed:0,repeatable:true});let calls=0;
    const panel=createStructuredPackPanel({read:()=>v,command:()=>{calls++;v.jobs=[{id:'job.1',commandId:'work',label:'Work',remaining:3,cancellable:true}];}}),element=host.children[0];
    find(element,'structuredRepeat','work').click();v.canWrite=false;tick();assert.equal(find(element,'structuredRepeat','stop'),undefined);
    assert.equal(v.jobs.length,1);v.canWrite=true;v.jobs=[];v.actions[0].completed=1;tick();assert.equal(calls,1);panel.destroy();
}));

test('renewal preview shows current and after-renewal mastery and reserve',()=>withDom(({host,text})=>{
    const v=view();v.renewal={visible:true,eligible:true,label:'Renewal',description:'Start over wiser.',lost:[],retain:[],reward:'A legacy.',reasons:[],mastery:4,reserve:7,masteryThreshold:3,next:{mastery:1,reserve:0},raw:'RAW_RENEWAL'};
    const panel=createStructuredPackPanel({read:()=>v,command:()=>{}});
    assert.match(text(host.children[0]),/Method mastery: 4 now \(needs 3\), 1 after renewal.*Training reserve: 7 now, 0 after renewal/s);assert.doesNotMatch(text(host.children[0]),/RAW_RENEWAL/);
    panel.destroy();
}));

// G10 (Fang Yuan's first screen): a life whose only move is the next story step opens with that step first, above the account of how it began.
test('an active life with only an open next step leads with that step',()=>withDom(({host,find,text,tick})=>{
    const v=view();v.actions=[];v.jobs=[];v.extensions=[{id:'ext.hearing',label:'Fang Yuan at the clan hearing',description:'Answer the elder’s summons.',eligible:true,reasons:[],revision:1,contentHash:'h'}];
    const panel=createStructuredPackPanel({read:()=>v,command:()=>{}}),element=host.children[0];
    const body=element.children[1],step=find(element,'structuredExtension','ext.hearing');
    assert.ok(step);assert.equal(step.disabled,false);
    const stepAt=text(body).indexOf('Choose Fang Yuan'),historyAt=text(body).indexOf('Keeper');
    assert.ok(stepAt>=0&&historyAt>=0&&stepAt<historyAt,'the step comes before the opening account');
    panel.destroy();
}));

test('open actions still come before the next step',()=>withDom(({host,text})=>{
    const v=view();v.extensions=[{id:'ext.hearing',label:'Fang Yuan at the clan hearing',description:'Answer the summons.',eligible:true,reasons:[],revision:1,contentHash:'h'}];
    const panel=createStructuredPackPanel({read:()=>v,command:()=>{}}),body=host.children[0].children[1];
    assert.ok(text(body).indexOf('Prepare supplies')<text(body).indexOf('Choose Fang Yuan'));panel.destroy();
}));

test('a next step that is still shut is not lifted above the opening account',()=>withDom(({host,text})=>{
    const v=view();v.actions=[];v.jobs=[];v.extensions=[{id:'ext.hearing',label:'Fang Yuan at the clan hearing',description:'Answer the summons.',eligible:false,reasons:['Not yet.'],revision:1,contentHash:'h'}];
    const panel=createStructuredPackPanel({read:()=>v,command:()=>{}}),body=host.children[0].children[1];
    assert.ok(text(body).indexOf('Keeper')<text(body).indexOf('Choose Fang Yuan'));panel.destroy();
}));

// PS304 (proposal): acts that cannot run yet fold into one "Not yet (n)" line with each reason; ready acts lead. The fold is the
// Display > Look "Not yet acts" dial (folded default, open, hidden); only story steps are capped at three.
test('acts that cannot run yet fold into one Not yet line with their reasons, behind a dial', () => withDom(({host, find, text, tick}) => {
    const v = view(), base = v.actions[0];
    v.actions = [{...base, id: 'ready', label: 'Do it now', eligible: true, reasons: []},
        ...['s1', 's2', 's3', 's4'].map(id => ({...base, id, label: `Story ${id}`, eligible: false, repeatable: false, completed: 0, reasons: ['Later.']})),
        {...base, id: 'patrol', label: 'Patrol', eligible: false, repeatable: true, completed: 1, reasons: ['Your Moonglow Gu is hungry and will not cut. Feed it first.']}];
    const panel = createStructuredPackPanel({read: () => v, command: () => {}}); tick();
    const inFold = id => { const card = find(host.children[0], 'structuredAction', id).parentElement; for(let n = card; n && n !== host; n = n.parentElement) if(n.className === 'action-legibility__not-yet') return n; return null; };
    assert.equal(inFold('ready'), null, 'a ready act leads, outside the fold');
    const fold = inFold('patrol'); assert.ok(fold, 'a blocked repeatable act folds');
    assert.match(text(fold), /hungry and will not cut/, 'its reason is kept');
    assert.match(text(fold.children[0]), /^Not yet \(\d\)$/);
    assert.equal(fold.open, false, 'folded by default');
    assert.equal(find(host.children[0], 'structuredAction', 's4').parentElement.hidden, true, 'story steps past the next three stay shut');
    panel.destroy();
}));

test('a resolved choice shows its reply after its buttons disappear', () => withDom(({host, find, text}) => {
    const v=view();
    v.jobs=[];
    const panel=createStructuredPackPanel({read:()=>v,command:()=>{
        v.actions=[];
        v.status=[{label:'Breakfast',value:'Fang Zheng closes his hand around the pouch.',note:true}];
    }});
    find(host.children[0],'structuredAction','work').click();
    assert.match(text(host.children[0]),/Done: Prepare supplies\. Fang Zheng closes his hand around the pouch\./);
    panel.destroy();
}));

test('an instant act shows the outcome note it wrote, not only "Done"', () => withDom(({host, find, text}) => {
    const v = view(); v.jobs = []; v.actions = [{...v.actions[0], id: 'report', label: 'Report the watch', duration: 0, completed: 0, eligible: true, reasons: []}];
    v.status = [{label: 'Held', value: 2}, {label: 'Last watch', value: 'Quiet night.', note: true}];
    const panel = createStructuredPackPanel({read: () => v, command: () => {
        v.actions[0] = {...v.actions[0], completed: 1};
        v.status = [{label: 'Held', value: 3}, {label: 'Last watch', value: 'A pack came at the wall; 100 merit on the board.', note: true}];
    }});
    find(host.children[0], 'structuredAction', 'report').click();
    assert.match(text(host.children[0]), /Done: Report the watch\. A pack came at the wall; 100 merit on the board\./);
    assert.doesNotMatch(text(host.children[0]), /Done: Report the watch\. 3/, 'a changed count is not an outcome');
    panel.destroy();
}));

test('a timed act says what came of it when the work settles, not only "to go"', () => withDom(({host, find, text, tick}) => {
    const v = view(); v.jobs = []; v.actions = [{...v.actions[0], id: 'refine', label: 'Refine the wild Gu', duration: 60, completed: 0, repeatable: true, runs: 1}];
    v.status = [{label: 'Refining', value: 'Not yet.', note: true}];
    const panel = createStructuredPackPanel({read: () => v, command: () => { v.jobs = [{id: 'job.r', commandId: 'refine', label: 'Refine', remaining: 60, duration: 60}]; }});
    const element = host.children[0];
    assert.equal(find(element, 'structuredRepeat', 'refine').hidden, true, 'one wild Gu in hand: nothing to repeat');
    find(element, 'structuredAction', 'refine').click(); assert.match(text(element), /Started: Refine the wild Gu\. 1 h to go\./);
    settled('job.r', {commandId: 'refine', said: ['It came out a Moonlight Gu.']}); v.jobs = []; v.actions[0] = {...v.actions[0], completed: 1}; v.status = [{label: 'Refining', value: 'It came out a Moonlight Gu.', note: true}]; tick();
    assert.match(text(element), /Done: Refine the wild Gu\. It came out a Moonlight Gu\./); assert.doesNotMatch(text(element), /to go/);
    v.actions[0] = {...v.actions[0], runs: 2}; tick(); const repeat = find(element, 'structuredRepeat', 'refine');
    assert.equal(repeat.hidden, false); assert.equal(text(repeat).trim(), 'Repeat ×2'); assert.equal(repeat.title, 'Repeat Refine the wild Gu 2 times');
    panel.destroy();
}));

test('PS57/PS55: a life\'s day acts are hub rows that run like the button, and the result line names what uses its gain', () => withDom(({host, find, text}) => {
    const v = view(); v.jobs = [];
    v.actions = [{id: 'buy', label: 'Buy a bag of Moon Orchid petals', duration: 0, completed: 0, eligible: true, reasons: [], costs: ['1 × Primeval stone'], repeatable: false},
        {id: 'feed', label: 'Feed the Moonglow Gu', duration: 5, completed: 1, eligible: false, reasons: ['Needs 2 Moon Orchid petals; you have 0.'], costs: ['2 × Moon Orchid petals'], repeatable: true}];
    const calls = [];
    const panel = createStructuredPackPanel({read: () => v, command: r => { calls.push(r); settled('buy.1', {commandId: 'buy'}); v.actions[0] = {...v.actions[0], completed: 1}; v.actions[1] = {...v.actions[1], eligible: true, reasons: []}; }});
    try {
        const mine = () => collectReady().filter(r => r.source === 'life-day');
        assert.deepEqual(mine().map(r => [r.label, r.state]), [['Buy a bag of Moon Orchid petals', 'ready'], ['Feed the Moonglow Gu', 'near']]);
        assert.equal(mine()[1].gap, 'Needs 2 Moon Orchid petals; you have 0.'); assert.deepEqual(mine()[1].uses, ['Moon Orchid petals']);
        assert.deepEqual(mine().map(r => r.verb), ['trade', 'feed'], 'PS120: each row names the verb it belongs to');
        mine()[0].act(); assert.deepEqual(calls, [{type: 'action', id: 'buy'}]);
        assert.match(text(host.children[0]), /Done: Buy a bag of Moon Orchid petals\.\s+Next:\s+Feed the Moonglow Gu/);
    } finally { panel.destroy(); }
    assert.equal(collectReady().some(r => r.source === 'life-day'), false, 'destroy unregisters the source');
}));

test('UIC278: the story block is one marked node that stays where another owner puts it', () => withDom(({host, find, text, tick}) => {
    const v = view(); v.actions = []; v.jobs = []; v.extensions = [{id: 'ext.hearing', label: 'Fang Yuan at the clan hearing', description: 'Answer the summons.', eligible: true, reasons: [], revision: 1, contentHash: 'h'}];
    const panel = createStructuredPackPanel({read: () => v, command: () => {}}), body = host.children[0].children[1];
    const story = body.children.find(n => n.dataset.hereStory !== undefined);
    assert.ok(story, 'marked data-here-story'); assert.match(text(story), /Choose Fang Yuan at the clan hearing/);
    const elsewhere = host; elsewhere.append(story); v.extensions[0] = {...v.extensions[0], label: 'Fang Yuan before the elder'}; panel.render(true); tick();
    assert.equal(story.parentElement, elsewhere, 'the panel does not pull it back'); assert.match(text(story), /Fang Yuan before the elder/, 'and still renders into it');
    panel.destroy();
}));

// PS304: stored act names can be shared (the two brewing methods are in the school extension's content hash), so the row tells them apart at render time.
test('two acts with one stored name are told apart on their rows by what each does', () => withDom(({host, find, text, tick}) => {
    const v = view(), base = v.actions[0];
    v.actions = [{...base, id: 'a', label: 'Simmer it', description: 'Follow the written steps.', eligible: true, reasons: []},
        {...base, id: 'b', label: 'Simmer it', description: 'Drop the quills in early.', eligible: true, reasons: []},
        {...base, id: 'c', label: 'Rest', description: 'Sit down.', eligible: true, reasons: []}];
    const panel = createStructuredPackPanel({read: () => v, command: () => {}}); tick();
    const quote = id => text(find(host.children[0], 'structuredAction', id).parentElement.children.find(c => c.className === 'action-legibility__quote'));
    assert.match(quote('a'), /Follow the written steps\./); assert.match(quote('b'), /Drop the quills in early\./);
    assert.doesNotMatch(quote('c'), /Sit down/, 'a name used once stays plain');
    panel.destroy();
}));

test('active structured place keeps visible and accessible return labels current while panel remains open', () => withDom(({document, tick}) => {
    const back = document.createElement('button');back.id = 'center_mode_back';document.root.append(back);
    const v = view();
    const panel = createStructuredPackPanel({read: () => v, command: () => {}});
    assert.equal(back.textContent, '← Back to Workroom');
    assert.equal(back.getAttribute('aria-label'), back.textContent);
    back.focus();
    v.place = 'School corridor';tick();
    assert.equal(back.textContent, '← Back to School corridor');
    assert.equal(back.getAttribute('aria-label'), back.textContent);
    assert.equal(document.activeElement, back, 'place synchronization does not redraw navigation or steal focus');
    panel.destroy();
}));

test('immediate queue opt-out hides repeat and guards stale dispatch without making the act once-ever',()=>withDom(({host,find,tick})=>{
 const v=view(),calls=[];v.jobs=[];v.actions[0].repeatable=true;v.actions[0].queueRepeatable=false;v.actions[0].completed=0;v.actions[0].duration=1;
 const panel=createStructuredPackPanel({read:()=>v,command:request=>{calls.push(request);v.jobs=[{id:'job.queue',commandId:'work',label:'Climb',remaining:1,duration:1,cancellable:true}];}});
 const root=host.children[0],repeat=find(root,'structuredRepeat','work');assert.equal(repeat.hidden,true);
 // An older retained button or another caller still passes through the same run boundary.
 repeat.click();assert.deepEqual(calls,[{type:'action',id:'work'}]);
 v.jobs=[];v.actions[0].completed=1;tick();assert.equal(calls.length,1,'no second command is queued');
 find(root,'structuredAction','work').click();assert.equal(calls.length,2,'ordinary later reuse remains available');
 panel.destroy();
}));

test('an unlocked action drops the reason it used to be unavailable',()=>withDom(({host,find,tick})=>{
    const v=view(), item=v.actions[0];
    item.eligible=false;item.reasons=['Wait for the light.'];
    const panel=createStructuredPackPanel({read:()=>v,command:()=>{}});
    try{
        const card=find(host,'structuredRow','work');
        assert.equal(card.title,'Wait for the light.');
        item.eligible=true;item.reasons=[];tick();
        assert.equal(card.title,'');
    }finally{panel.destroy();}
}));

test('the keeper sees the right visitor and only an available next action',async()=>{
    const {mothPrompt}=await import('../src/ui/gu_house_view.js');
    const visit={withSteward:true,fed:true,response:{actor:'book.ri.keeper.steward',result:'quiet'}};
    const rows=(...ops)=>ops.map(op=>({id:'book.ri.keeper.insight_moth.'+op,eligible:true}));
    assert.match(mothPrompt(visit,rows('ask')).text,/stayed dark for the steward/);
    assert.equal(mothPrompt(visit,[]),null);
    visit.future={remaining:9,status:'pending'};
    assert.match(mothPrompt(visit,rows('study','ask')).text,/future moth.*9 min/);
    visit.future={remaining:0,status:'kept'};
    assert.match(mothPrompt(visit,rows('steward_asks','ask')).text,/learned the steward/);
    visit.fed=false;visit.response.result='lit';visit.lightRemaining=30;
    assert.match(mothPrompt(visit,rows('study')).text,/glows for the steward/);
    visit.response.actor='player';
    assert.match(mothPrompt(visit,rows('study')).text,/glows for you/);
    assert.equal(mothPrompt(visit,[{...rows('gather')[0],eligible:false}]),null);
    assert.match(mothPrompt(visit,rows('gather')).text,/path behind the spring/);
});

test('one line each folds buying into Shopping, and full rows put it back where it was',async()=>{
    await import('../src/ui/feel_finish.js');const {setDisplaySettings}=await import('../src/display_settings.js');
    withDom(({document,host,find,text,tick})=>{
        document.documentElement={dataset:{},style:{setProperty(){},removeProperty(){}},classList:{toggle(){}}};
        const v=view();v.jobs=[];v.actions=[{...v.actions[0],id:'buy',label:'Buy lamp oil'},v.actions[0]];
        const panel=createStructuredPackPanel({read:()=>v,command:()=>{}}),element=host.children[0],row=()=>find(element,'structuredRow','buy');
        try{
            assert.doesNotMatch(text(element),/Shopping/);const plain=row().parentElement;
            setDisplaySettings({'panel.feel.story':'short'});v.place='Yard';tick();
            assert.match(text(element),/Shopping \(1\)/);assert.notEqual(row().parentElement,plain);assert.equal(find(element,'structuredRow','work').parentElement,plain);
            v.actions[0]={...v.actions[0],eligible:false,reasons:['No coins.']};tick();assert.doesNotMatch(text(element),/Shopping/);
            v.actions[0]={...v.actions[0],eligible:true,reasons:[]};setDisplaySettings({'panel.feel.story':'full'});v.place='Workroom';tick();
            assert.equal(row().parentElement,plain);assert.doesNotMatch(text(element),/Shopping/);assert.ok(plain.children.indexOf(row())<plain.children.indexOf(find(element,'structuredRow','work')),'back in its old order');
        }finally{setDisplaySettings({'panel.feel.story':'full'});panel.destroy();}
    });
});

test('a drawn outcome is said every time, also when it repeats the last one',()=>withDom(({host,find,text})=>{
    const v=view();v.jobs=[];const rose='The feather rose off the desk.';
    const panel=createStructuredPackPanel({read:()=>v,command:()=>{settled('act',{note:rose,said:[rose]});v.actions[0]={...v.actions[0],completed:(v.actions[0].completed||0)+1};}}),element=host.children[0];
    for(let i=0;i<2;i++){find(element,'structuredAction','work').click();assert.match(text(element),/Done: Prepare supplies\. The feather rose off the desk\./);}
    panel.destroy();
}));

test('the picture gets the same line as the list, so an error replaces an older success',async()=>{
    const {onLine}=await import('../src/ui/stage/happenings.js');let line=null;onLine(l=>{line=l;});
    withDom(({host,find})=>{
        const v=view();v.jobs=[];let fail=false;const panel=createStructuredPackPanel({read:()=>v,command:()=>{if(fail)throw Error('RAW');settled('act');v.actions[0]={...v.actions[0],completed:(v.actions[0].completed||0)+1};}}),element=host.children[0];
        find(element,'structuredAction','work').click();assert.match(line.text,/^Done: Prepare supplies/);assert.equal(line.error,false);
        fail=true;find(element,'structuredAction','work').click();assert.equal(line.text,'The action could not be saved.');assert.equal(line.error,true);
        panel.destroy();assert.equal(line.text,'');
    });onLine(()=>{});
});

test('the panel tells the picture who is really here', () => withDom(() => {
    const v = view(); v.present = [{id: 'x.moore', name: 'Moore'}]; const panel = createStructuredPackPanel({read: () => v, command: () => {}});
    assert.deepEqual(readStory().people, v.present); panel.destroy();
}));

test('a repeat that stops after one says what that one came to, then why it stopped',()=>withDom(({host,find,text,tick})=>{
    const v=view(),a=v.actions[0];v.jobs=[];Object.assign(a,{label:'Attend a lesson',duration:3,completed:0,repeatable:true});
    const panel=createStructuredPackPanel({read:()=>v,command:()=>{v.jobs=[{id:'job.1',commandId:'work',label:a.label,remaining:3,duration:3,cancellable:true}];}}),element=host.children[0];
    find(element,'structuredRepeat','work').click();
    settled('job.1',{said:['You took notes.']});v.jobs=[];Object.assign(a,{completed:1,eligible:false,reasons:['The class is over.']});v.status=[{label:'Lesson',value:'You took notes.',note:true}];tick();
    assert.match(text(element),/Done: Attend a lesson\. You took notes\. Stopped after 1 of 3\. The class is over\./);panel.destroy();
}));
